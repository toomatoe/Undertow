import ReadingPage from "@/components/reading/ReadingPage";
import DraftNotice from "@/components/DraftNotice";

export const metadata = { title: "Privacy · Undertow" };

export default function PrivacyPage() {
  return (
    <ReadingPage
      title="Privacy"
      category="Legal"
      intro={
        <>
          <p>Last updated December 21, 2026</p>

          <p>
            Undertow runs on your own computer. Everything it stores stays in your local database and data folder; nobody else operates a
            server for it. Optional account profiles live on the local instance.
          </p>
        </>
      }
      notice={<DraftNotice />}
      sections={[
        {
          id: "what-is-stored-and-where",
          title: "What is stored, and where",
          content: (
            <>
              <ul>
                <li>
                  <strong>Local profiles.</strong> Your username, salted password hash, hashed session tokens and onboarding status are stored locally. The browser uses a local session cookie. Watchlists and research data remain shared within the local installation and are not isolated by profile. The separate developer sandbox uses separate volumes and session cookies.
                </li>
                <li>
                  <strong>Local logs:</strong> the API and web containers write standard request logs (address, time, page) on your machine only.
                </li>
                <li>
                  <strong>Alert delivery (optional, off by default):</strong> if you configure a Discord webhook, its URL is kept only in your local
                  environment configuration.
                </li>
                <li>
                  <strong>Email (optional, off by default):</strong> email delivery stays off unless you configure your own mail server. If you turn
                  it on, subscriber addresses are stored in your local database, only after double opt-in, and every email has an unsubscribe link.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "what-undertow-doesn-t-do",
          title: "What Undertow doesn't do",
          content: (
            <>
              <ul>
                <li>No selling or sharing of personal data.</li>
                <li>No advertising trackers or third-party analytics.</li>
                <li>No payments and no card numbers: Undertow is free.</li>
                <li>No access to brokerage accounts, positions or trades.</li>
              </ul>
            </>
          ),
        },
        {
          id: "deleting-your-data",
          title: "Deleting your data",
          content: (
            <>
              <p>
                All data lives in your local Docker volumes and data folder. Removing them (for example with <code>docker compose down -v</code>)
                deletes everything Undertow stored.
              </p>
            </>
          ),
        },
        {
          id: "outbound-requests",
          title: "Outbound requests",
          content: (
            <>
              <p>
                Your local Undertow fetches public data from SEC EDGAR, FINRA, Nasdaq Trader, news RSS feeds and, for research, Yahoo Finance.
                SEC requests carry the user agent you configure (SEC asks for a contact address); no other information about you is sent. Optional
                integrations you turn on (Alpaca, Anthropic, Discord, your mail server) receive only what they need to work.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
