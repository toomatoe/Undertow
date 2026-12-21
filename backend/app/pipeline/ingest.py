"""One ingestion cycle: fetch every source -> dedupe -> tag tickers -> store -> enrich -> broadcast."""

import logging
import threading
from collections.abc import Callable
import time
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings
from app.db import SessionLocal
from app.models import Article, ArticleTicker, IngestRun
from app.pipeline.dedupe import title_hash, url_hash
from app.pipeline.enrich import Enricher, EnrichmentFailed
from app.pipeline.events import broadcaster
from app.pipeline.prospectus import PROSPECTUS_FORMS
from app.pipeline.signals import LIVE_PROSPECTUS_SIGNALS, live_signals_for_filing, signal_def
from app.pipeline.tickers import TickerUniverse, tag_tickers
from app.sources.alpaca import AlpacaNewsSource
from app.sources.base import RawArticle, Source
from app.sources.edgar import EdgarSource, fetch_filing_text, parse_items
from app.sources.rss import RssSource

log = logging.getLogger(__name__)

TITLE_DEDUPE_WINDOW = timedelta(days=2)
_lock = threading.Lock()  # one cycle at a time (scheduler + manual trigger)
_edgar_lock = threading.Lock()  # one EDGAR poll at a time
# When one symbol arrives with several tagging methods, keep the most reliable (lower wins)
METHOD_PRIORITY = {"vendor": 0, "edgar": 1, "exchange": 2, "cashtag": 3, "llm": 4}


# Called with each newly stored article id, after commit, from the ingest thread.
# Hooks must be quick and must not raise (exceptions are logged and swallowed).
NEW_ARTICLE_HOOKS: list[Callable[[int], None]] = []


def build_sources(settings: Settings, universe: TickerUniverse, include_edgar: bool = True) -> list[Source]:
    sources: list[Source] = []
    if settings.alpaca_enabled:
        sources.append(AlpacaNewsSource(settings.alpaca_api_key_id, settings.alpaca_api_secret_key))
    if settings.edgar_enabled and include_edgar:
        sources.append(EdgarSource(settings.sec_user_agent, universe))
    for name, url in settings.rss_feeds.items():
        sources.append(RssSource(name, url, settings.sec_user_agent))
    return sources


def is_duplicate(session: Session, raw: RawArticle, uhash: str, thash: str) -> bool:
    if session.scalar(select(Article.id).where(Article.url_hash == uhash)):
        return True
    if raw.source == "edgar" and raw.form in PROSPECTUS_FORMS:
        return False
    window_start = raw.published_at - TITLE_DEDUPE_WINDOW
    return bool(
        session.scalar(
            select(Article.id).where(Article.title_hash == thash, Article.published_at >= window_start).limit(1)
        )
    )


def store(session: Session, raw: RawArticle, universe: TickerUniverse) -> Article | None:
    uhash, thash = url_hash(raw.url), title_hash(raw.title)
    if is_duplicate(session, raw, uhash, thash):
        return None
    tagged = tag_tickers(f"{raw.title} {raw.snippet or ''}", universe)
    tickers: dict[str, str] = {}  # symbol -> method, best method wins
    for sym, method in sorted({*raw.tickers, *tagged}, key=lambda t: (METHOD_PRIORITY.get(t[1], 99), t[0])):
        tickers.setdefault(sym, method)
    article = Article(
        url=raw.url,
        url_hash=uhash,
        title_hash=thash,
        title=raw.title,
        snippet=raw.snippet,
        source=raw.source,
        source_name=raw.source_name,
        author=(raw.author or None) and raw.author[:256],
        published_at=raw.published_at,
        event_type=raw.event_type,
        form=raw.form,
        cik=raw.cik,
        signals=raw.signals or None,
        severity=max((d.severity for c in raw.signals if (d := signal_def(c)) is not None), default=None),
        tickers=[ArticleTicker(symbol=s, method=m) for s, m in tickers.items()],
    )
    session.add(article)
    session.flush()
    return article


def backfill_signals(session: Session) -> int:
    """Derive form/signals for filings stored before signals existed."""
    rows = session.scalars(select(Article).where(Article.source == "edgar", Article.form.is_(None))).all()
    for article in rows:
        form = article.title.split(":", 1)[0].strip()
        items = parse_items(article.snippet) if form == "8-K" else []
        sigs = live_signals_for_filing(form, items)
        article.form = form
        article.signals = [s.code for s in sigs] or None
        article.severity = max((s.severity for s in sigs), default=None)
    session.commit()
    return len(rows)


def fetch_bodies(session: Session, user_agent: str, limit: int) -> int:
    """Download the key document of new filings that carry a signal, most severe first."""
    pending = session.scalars(
        select(Article)
        .where(Article.source == "edgar", Article.body.is_(None), Article.severity.is_not(None))
        .order_by(Article.severity.desc(), Article.published_at.desc())
        .limit(limit)
    ).all()
    done = 0
    for article in pending:
        try:
            if article.form in PROSPECTUS_FORMS and any(code in LIVE_PROSPECTUS_SIGNALS for code in article.signals or []):
                article.body = fetch_filing_text(article.url, user_agent, form=article.form) or ""
                sigs = live_signals_for_filing(article.form, [], article.body)
                article.signals = [s.code for s in sigs]
                article.severity = max(s.severity for s in sigs)
            else:
                article.body = fetch_filing_text(article.url, user_agent) or ""
            done += 1
        except Exception as exc:
            log.info("Filing text unavailable for %s: %s", article.url, exc)
            article.body = ""  # don't retry forever
        session.commit()
        broadcaster.publish("article_updated", {"id": article.id})
        time.sleep(0.25)  # two requests per filing; stay under SEC's 10 req/s
    return done


def enrich_pending(session: Session, enricher: Enricher, universe: TickerUniverse, limit: int) -> int:
    # Signal-bearing filings first (most severe), then everything else newest first
    pending = session.scalars(
        select(Article)
        .where(Article.enriched_at.is_(None))
        .order_by(Article.severity.desc().nulls_last(), Article.published_at.desc())
        .limit(limit)
    ).all()
    done = 0
    for article in pending:
        try:
            result = enricher.enrich(article.title, article.snippet, article.source_name, body=article.body)
        except EnrichmentFailed as exc:
            # Permanent: mark as attempted so it doesn't take budget every cycle; summary stays null
            article.enrich_model = f"{enricher.model} (failed: {exc.reason})"
            article.enriched_at = datetime.now(timezone.utc)
            session.commit()
            continue
        if result is None:
            continue  # transient: stays pending for the next cycle
        article.ai_summary = result.summary
        article.sentiment = result.sentiment
        article.sentiment_label = result.sentiment_label
        article.relevance = result.relevance
        article.ai_flags = result.flags or None
        # EDGAR item mapping is authoritative; otherwise take the model's category
        article.event_type = article.event_type or result.event_type
        article.enrich_model = enricher.model
        article.enriched_at = datetime.now(timezone.utc)
        existing = {t.symbol for t in article.tickers}
        for sym in result.tickers:
            if sym not in existing and (len(universe) == 0 or sym in universe):
                article.tickers.append(ArticleTicker(symbol=sym, method="llm"))
                existing.add(sym)
        session.commit()
        broadcaster.publish("article_updated", {"id": article.id})
        done += 1
    return done


def _store_source(source: Source, universe: TickerUniverse) -> IngestRun:
    run = IngestRun(source_name=source.name, fetched=0, inserted=0)
    with SessionLocal() as session:
        try:
            raws = source.fetch()
            run.fetched = len(raws)
            new_ids = []
            for raw in sorted(raws, key=lambda r: r.published_at):
                article = store(session, raw, universe)
                if article:
                    run.inserted += 1
                    session.commit()
                    new_ids.append(article.id)
                    broadcaster.publish("article", {"id": article.id})
        except Exception as exc:
            session.rollback()
            run.error = f"{type(exc).__name__}: {exc}"[:1000]
            log.warning("Source %s failed: %s", source.name, run.error)
            new_ids = []
        session.add(run)
        session.commit()
    run_new_article_hooks(new_ids)
    return run


def run_new_article_hooks(new_ids: list[int]) -> None:
    for article_id in new_ids:
        for hook in NEW_ARTICLE_HOOKS:
            try:
                hook(article_id)
            except Exception:
                log.exception("New-article hook failed for %s", article_id)


def store_and_publish(raws: list[RawArticle], universe: TickerUniverse, *, body: str | None = None) -> list[int]:
    """Store raws outside a Source (e.g. the live Form 4 forward test): same store() path, broadcast after each
    commit, then NEW_ARTICLE_HOOKS. body="" marks the rows as having no filing text to fetch. Returns new ids."""
    new_ids: list[int] = []
    with SessionLocal() as session:
        for raw in sorted(raws, key=lambda r: r.published_at):
            article = store(session, raw, universe)
            if article is None:
                continue
            if body is not None:
                article.body = body
            session.commit()
            new_ids.append(article.id)
            broadcaster.publish("article", {"id": article.id})
    run_new_article_hooks(new_ids)
    return new_ids


def _poll_form4(settings: Settings, universe: TickerUniverse) -> dict:
    """Live Form 4 forward test (app.insiders.live). Isolated: a failure here never breaks the 8-K poll."""
    try:
        from app.insiders.live import poll_form4

        return poll_form4(settings, universe, SessionLocal)
    except Exception as exc:
        log.warning("Form 4 forward-test poll failed: %s", exc)
        return {"error": f"{type(exc).__name__}: {exc}"[:300]}


def poll_edgar(settings: Settings, universe: TickerUniverse) -> dict:
    """Fast path: EDGAR feeds only, no filing text or enrichment, so alerts go out within seconds."""
    if not settings.edgar_enabled or not _edgar_lock.acquire(blocking=False):
        return {"status": "skipped"}
    try:
        run = _store_source(EdgarSource(settings.sec_user_agent, universe), universe)
        form4 = _poll_form4(settings, universe)
        return {"fetched": run.fetched, "inserted": run.inserted, "error": run.error, "form4": form4}
    finally:
        _edgar_lock.release()


def run_ingest(settings: Settings, universe: TickerUniverse, enricher: Enricher | None) -> dict:
    if not _lock.acquire(blocking=False):
        return {"status": "already_running"}
    try:
        stats = {"sources": {}, "inserted": 0, "enriched": 0}
        # With fast polling on, EDGAR has its own loop (poll_edgar) and is left out here
        for source in build_sources(settings, universe, include_edgar=settings.edgar_poll_seconds <= 0):
            run = _store_source(source, universe)
            stats["sources"][source.name] = {"fetched": run.fetched, "inserted": run.inserted, "error": run.error}
            stats["inserted"] += run.inserted
        if settings.edgar_enabled and settings.edgar_poll_seconds <= 0:  # no fast poller: Form 4 joins this cycle
            stats["form4"] = _poll_form4(settings, universe)

        if settings.edgar_enabled:
            with SessionLocal() as session:
                stats["filing_texts"] = fetch_bodies(session, settings.sec_user_agent, settings.filing_text_max_per_cycle)

        if enricher:
            with SessionLocal() as session:
                stats["enriched"] = enrich_pending(session, enricher, universe, settings.enrich_max_per_cycle)
        log.info("Ingest cycle done: %s new, %s enriched", stats["inserted"], stats["enriched"])
        return stats
    finally:
        _lock.release()
