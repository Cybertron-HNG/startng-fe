// Maintenance mode (startng-be app/maintenance.py). A super admin switches it on in Admin > Maintenance; while it's on the API
// answers 503 to everyone but admins, and every page of the website shows only the maintenance page instead (src/main.tsx asks
// before drawing anything). An admin sees the same page first, with a way through; past it, a banner says the site is closed.
import { GoogleLogin } from "@react-oauth/google";
import { useEffect, useState } from "react";
import { adminMe, call, googleLogin, me, send } from "./api";

export type Maintenance = { on: boolean; since: string | null; changed_by?: string | null; message: string };

const PASSED = "maintenancePassedSince"; // an admin went through, for this maintenance (its start time), in this tab

/** Whether the site is closed. Gives up after a moment: if the API can't say, the site opens as usual. */
export async function getMaintenance(): Promise<Maintenance | null> {
  const stop = new AbortController();
  const timer = window.setTimeout(() => stop.abort(), 2500);
  try {
    return await call<Maintenance>(null, "/maintenance", { signal: stop.signal });
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export const adminMaintenance = (t: string | null) => call<Maintenance>(t, "/admin/maintenance");
export const switchMaintenance = (t: string | null, on: boolean) => call<Maintenance>(t, "/admin/maintenance", send("PUT", { on }));

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

/** While an admin uses the closed site: send their sign-in with every call to the API, even the ones that normally go without
 *  (the games list, the tournament), so the API knows to let them through (it turns away everyone else's). */
export function sendSignInWithEveryCall(): void {
  const fetchBefore = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const token = localStorage.getItem("token");
    if (token && url.startsWith(API_URL)) {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      if (!headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
      return fetchBefore(input, { ...init, headers });
    }
    return fetchBefore(input, init);
  };
}

/** An admin already went past the maintenance page in this tab (for this round of maintenance). */
export function adminPassed(m: Maintenance): boolean {
  try { return sessionStorage.getItem(PASSED) === (m.since ?? ""); } catch { return false; }
}

type Who = "checking" | "visitor" | "player" | "admin";

/** The whole page while the site is closed: the picture, the words, and (small) a way in for admins. */
export function MaintenanceScreen({ m, onPass }: { m: Maintenance; onPass: () => void }) {
  const [who, setWho] = useState<Who>("checking");
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState("");

  async function check() {
    const token = localStorage.getItem("token");
    if (!token) return setWho("visitor");
    try {
      const user = await me(token);
      if (!user) return setWho("visitor");
      setWho((await adminMe(token)) ? "admin" : "player");
    } catch {
      setWho("visitor");
    }
  }
  useEffect(() => { void check(); }, []);

  function pass() {
    try { sessionStorage.setItem(PASSED, m.since ?? ""); } catch { /* storage blocked: it asks again next page */ }
    onPass();
  }

  return (
    <main className="maint" aria-labelledby="maint-title">
      <div className="maint-card">
        <a className="logo maint-logo" href="/" aria-label="start.ng"><b>start<span>.ng</span></b></a>
        <MaintenanceArt />
        <h1 id="maint-title">We're tuning start.ng up</h1>
        <p className="maint-lead">{m.message}</p>
        <p className="maint-small">Follow <a href="https://x.com/playonstartng" target="_blank" rel="noreferrer">@playonstartng</a> on X to hear when it's back.</p>

        {who === "admin" && (
          <div className="maint-admin" role="status">
            <p><b>You're an admin.</b> Everyone else sees only this page until maintenance mode is switched off.</p>
            <button type="button" className="btn" onClick={pass}>Continue to start.ng</button>
          </div>
        )}
        {who === "player" && <p className="maint-small">You're signed in. You'll be able to play as soon as it's back.</p>}
        {who === "visitor" && !signingIn && (
          <button type="button" className="link maint-signin" onClick={() => setSigningIn(true)}>Admin sign in</button>
        )}
        {who === "visitor" && signingIn && (
          <div className="maint-google">
            {error && <p className="error">{error}</p>}
            <GoogleLogin
              onSuccess={async (c) => {
                try {
                  const res = await googleLogin(c.credential ?? "", true);
                  localStorage.setItem("token", res.access_token);
                  setError("");
                  await check();
                } catch (err) { setError(err instanceof Error ? err.message : "Google sign-in failed"); }
              }}
              onError={() => setError("Google sign-in failed")}
            />
          </div>
        )}
      </div>
    </main>
  );
}

/** Over every page an admin opens while the site is closed, so nobody forgets to switch it off. */
export function MaintenanceBanner() {
  return (
    <div className="maint-banner" role="status">
      <span><b>Maintenance mode is on.</b> Only admins can see start.ng.</span>
      <a href="/admin#maintenance">Switch it off</a>
    </div>
  );
}

/** The picture: start.ng's mark, half built, with a spanner on it. Drawn in the page's colours, so it works in dark mode too. */
function MaintenanceArt() {
  return (
    <svg className="maint-art" viewBox="0 0 160 120" role="img" aria-label="start.ng's logo being worked on">
      <rect x="30" y="18" width="84" height="84" rx="20" className="maint-art-mark" />
      <path d="M62 44v32c0 2 2.2 3.2 3.9 2.2l25-16c1.6-1 1.6-3.4 0-4.4l-25-16c-1.7-1-3.9.2-3.9 2.2z" className="maint-art-play" />
      <rect x="30" y="18" width="84" height="84" rx="20" className="maint-art-dash" />
      <g className="maint-art-tool" transform="rotate(-38 118 76)">
        <rect x="112" y="60" width="12" height="52" rx="6" />
        <path d="M106 52a18 18 0 1 0 24 0v14h-8V52h-8v14h-8z" />
      </g>
    </svg>
  );
}
