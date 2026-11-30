import { useEffect, useState } from "react";
import { reloadFeatures } from "../flags";
import type { AdminTabProps } from "../registry";
import { listFeatures, switchFeature, type FeatureRow } from "./api";
import { GROUPS, summary, title } from "./copy";
import "./feature_toggle.css";

// start.ng/admin#features: switch a feature on or off without asking for a redeploy. A switch here wins over the server's
// FEATURES setting; "Reset" removes it. Super admins only. Laid out as a grid of small boxes in groups (copy.ts), so it stays
// easy to scan as features are added: each box is the name, one plain line and the switch.

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "");
type Show = "all" | "on" | "off" | "set";
const SHOWS: { key: Show; label: string }[] = [
  { key: "all", label: "All" }, { key: "on", label: "On" }, { key: "off", label: "Off" }, { key: "set", label: "Set here" },
];

export default function FeaturesTab({ ask }: AdminTabProps) {
  const [rows, setRows] = useState<FeatureRow[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<Show>("all");

  useEffect(() => { listFeatures().then(setRows).catch((e) => setError(e.message)); }, []);

  async function change(row: FeatureRow, enabled: boolean | null) {
    if (enabled === true && row.caution) {
      const ok = await ask({ title: `Switch on ${title(row.name).toLowerCase()}?`, body: row.caution, confirm: "Switch on", danger: true });
      if (ok === null) return;
    }
    setBusy(row.name);
    setError("");
    try {
      setRows(await switchFeature(row.name, enabled));
      await reloadFeatures(); // the admin menu, pages and parts follow straight away, without a refresh
    } catch (e) { setError(e instanceof Error ? e.message : "That did not work"); } finally { setBusy(""); }
  }

  const all = rows ?? [];
  const q = query.trim().toLowerCase();
  const matches = (r: FeatureRow) =>
    (show === "all" || (show === "on" && r.enabled) || (show === "off" && !r.enabled) || (show === "set" && r.source === "admin")) &&
    (!q || title(r.name).toLowerCase().includes(q) || summary(r.name, r.description).toLowerCase().includes(q));
  const listed = new Set(GROUPS.flatMap((g) => g.features));
  const groups = [...GROUPS, { title: "Other", features: all.map((r) => r.name).filter((n) => !listed.has(n)) }]
    .map((g) => ({ title: g.title, rows: g.features.map((n) => all.find((r) => r.name === n)).filter((r): r is FeatureRow => !!r) }))
    .map((g) => ({ ...g, on: g.rows.filter((r) => r.enabled).length, shown: g.rows.filter(matches) }))
    .filter((g) => g.shown.length > 0);
  const on = all.filter((r) => r.enabled).length;
  const counts: Record<Show, number> = { all: all.length, on, off: all.length - on, set: all.filter((r) => r.source === "admin").length };

  return (
    <section className="ft">
      <h2>Features</h2>
      <p className="note ft-intro">Turn parts of start.ng on or off. Changes reach every server within 10 seconds.</p>
      <div className="ft-tools">
        <div className="ft-show" role="group" aria-label="Show">
          {SHOWS.map((s) => (
            <button key={s.key} type="button" aria-pressed={show === s.key} onClick={() => setShow(s.key)}>
              {s.label} <span>{rows ? counts[s.key] : ""}</span>
            </button>
          ))}
        </div>
        <input className="ft-search" type="search" placeholder="Find a feature" aria-label="Find a feature" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows && !error && <p className="board-sub">Loading…</p>}
      {groups.map((g) => (
        <section key={g.title} className="ft-group" aria-label={g.title}>
          <h3>{g.title} <span>{g.on} of {g.rows.length} on</span></h3>
          <ul className="ft-grid">
            {g.shown.map((r) => (
              <li key={r.name} className={r.enabled ? "ft-box on" : "ft-box"}>
                <div className="ft-box-head">
                  <b id={`ft-${r.name}`} title={r.description}>{title(r.name)}</b>
                  <button type="button" role="switch" aria-checked={r.enabled} aria-labelledby={`ft-${r.name}`}
                    className="ft-switch" disabled={busy === r.name} onClick={() => change(r, !r.enabled)}><span /></button>
                </div>
                <p>{summary(r.name, r.description)}</p>
                {r.source === "admin" && (
                  <p className="ft-set">
                    Set {r.enabled ? "on" : "off"} here{r.changed_by ? ` by ${r.changed_by.split("@")[0]}` : ""}{r.changed_at ? `, ${when(r.changed_at)}` : ""}.{" "}
                    <button type="button" className="link" disabled={busy === r.name} onClick={() => change(r, null)}
                      title={`Go back to the server setting (${r.server_on ? "on" : "off"})`}>Reset</button>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {rows && groups.length === 0 && <p className="note">No feature matches.</p>}
    </section>
  );
}
