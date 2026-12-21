"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { IS_SANDBOX } from "@/components/SandboxEmptyState";
import { accounts, type AccountSession } from "@/lib/accounts";
import styles from "../onboarding/flow.module.css";

export default function AccountPage() {
  const [session, setSession] = useState<AccountSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    accounts.session().then(s => { if (active) setSession(s); }).catch(e => {
      if (active) setError(e instanceof Error ? e.message : "Account service unavailable.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function authenticate(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      setSession(await (register ? accounts.register(username, password) : accounts.login(username, password)));
      setPassword("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not sign in."); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true); setError("");
    try { setSession(await accounts.logout()); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not sign out."); }
    finally { setBusy(false); }
  }
  const sandbox = session ? session.mode === "sandbox" : IS_SANDBOX;
  return <main className={styles.page}>
    <span className={styles.eyebrow}>{sandbox ? "Developer sandbox" : "Local profile"}</span>
    <h1>{sandbox ? "Developer account" : "Your Undertow account"}</h1>
    <p className={styles.lead}>{sandbox ? "This account exists only inside the developer sandbox. Use fictional data and test credentials." : "Save your onboarding progress with a password-protected profile on this computer."}</p>
    <p className={styles.disclaimer}>This local profile does not isolate research data or authorize trades. Public multi-user hosting is not supported.</p>
    {loading && <p role="status">Checking local account service…</p>}
    {session?.account ? <section className={styles.card}>
      <h2>Signed in as {session.account.username}</h2>
      <p>Account type: <strong>{session.account.role === "developer" ? "Developer" : "Local user"}</strong></p>
      <p>Onboarding: {session.account.onboarding_complete ? "Complete" : "Not complete"}</p>
      <Link href="/onboarding" className={styles.button}>{session.account.onboarding_complete ? "Revisit onboarding" : "Start onboarding"}</Link>
      <button type="button" onClick={logout} disabled={busy}>Sign out</button>
    </section> : session && <form onSubmit={authenticate} className={styles.card}>
      <h2>{register ? "Create local account" : "Sign in"}</h2>
      <label>Username<input required minLength={3} maxLength={32} pattern="[A-Za-z0-9_\\-]+" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} disabled={busy} /></label>
      <label>Password<input required minLength={12} maxLength={128} type="password" autoComplete={register ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></label>
      <p className={styles.disclaimer}>At least 12 characters. Never reuse your brokerage or banking password.</p>
      <button className={styles.button} type="submit" disabled={busy}>{busy ? "Working…" : register ? "Create account" : "Sign in"}</button>
      <button type="button" disabled={busy} onClick={() => { setRegister(!register); setError(""); setPassword(""); }}>{register ? "Already have an account? Sign in" : "New here? Create a local account"}</button>
    </form>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <Link href="/onboarding">Continue without an account</Link>
  </main>;
}
