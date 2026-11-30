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

/** The picture: a spanner and a screwdriver crossed (Heroicons' "wrench-screwdriver", heroicons.com, MIT licence) on a lime
 *  circle, over a strip of yellow and brown barrier tape. Colours come from the page, so it works in dark mode too. */
function MaintenanceArt() {
  return (
    <svg className="maint-art" viewBox="0 0 220 176" role="img" aria-label="A spanner and a screwdriver: start.ng is being repaired">
      <defs>
        <pattern id="maint-tape" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="9" height="18" className="maint-art-tape-y" />
          <rect x="9" width="9" height="18" className="maint-art-tape-k" />
        </pattern>
      </defs>
      <circle cx="110" cy="74" r="62" className="maint-art-disc" />
      <g className="maint-art-tool" transform="translate(64 28) scale(3.84)">
        <path d="M11.42 15.17 17.25 21A2.652 2.652 0 0 0 21 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 1 1-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 0 0 4.486-6.336l-3.276 3.277a3.004 3.004 0 0 1-2.25-2.25l3.276-3.276a4.5 4.5 0 0 0-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437 1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008Z" />
      </g>
      <g transform="rotate(-3 110 156)">
        <rect x="22" y="146" width="176" height="20" rx="3" fill="url(#maint-tape)" className="maint-art-tape" />
      </g>
    </svg>
  );
}
