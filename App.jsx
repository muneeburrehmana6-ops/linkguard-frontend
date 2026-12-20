import { useState, useEffect } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

/* ------------------------------------------------------------------
   Member 2 - Frontend
   Backend contract (agree this with Member 3):
     POST {API_BASE}/api/scan    body {url}  ->  {score, level, reasons[], advice[]}
     POST {API_BASE}/api/report  body {url, note} -> {ok:true}
     GET  {API_BASE}/api/history -> [{url, score, level, time}]   (optional)
   Set USE_MOCK = false once the FastAPI backend is running.
------------------------------------------------------------------- */
const API_BASE = "http://localhost:8000";
const USE_MOCK = true;

const LEVELS = {
  Low: { color: "#1F7A4D", bg: "#E4F4EA", label: "Low risk" },
  Medium: { color: "#9A6200", bg: "#FFF1D6", label: "Medium risk" },
  High: { color: "#B42318", bg: "#FDE7E4", label: "High risk" },
};

// Simple stand-in for the ML engine so the UI works before the backend exists.
function mockAnalyze(raw) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : "http://" + raw); }
  catch { return null; }
  const host = u.hostname;
  const reasons = [];
  let score = 5;
  const add = (pts, text) => { score += pts; reasons.push(text); };

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) add(30, "Uses an IP address instead of a domain name.");
  if (raw.length > 75) add(12, "The URL is unusually long.");
  if ((host.match(/\./g) || []).length >= 3) add(15, "Has many subdomains, which can hide the real site.");
  if (raw.includes("@")) add(20, "Contains an @ symbol that can disguise the destination.");
  if (host.includes("-")) add(8, "The domain contains hyphens, common in fake brand domains.");
  if (/login|verify|secure|account|update|bank|paypal|password/i.test(raw)) add(18, "Contains words often used on fake login pages.");
  if (/\.(zip|xyz|top|tk|click|gq|ml)$/i.test(host)) add(14, "Uses a domain ending often seen in scam sites.");
  if (u.protocol === "http:") add(10, "Does not use HTTPS. (Note: HTTPS alone does not prove a site is safe.)");

  score = Math.min(score, 98);
  const level = score >= 60 ? "High" : score >= 30 ? "Medium" : "Low";
  if (reasons.length === 0) reasons.push("No suspicious patterns were found in the URL itself.");
  const advice = level === "High"
    ? ["Do not open this link.", "Never enter passwords or one-time codes.", "Report it using the Report tab."]
    : level === "Medium"
    ? ["Be careful. Check the sender before opening.", "Type the official website address yourself instead."]
    : ["No strong warning signs, but a score is not a guarantee.", "Stay alert if the page asks for personal details."];
  return { score, level, reasons, advice };
}

async function scanUrl(url) {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 600));
    const r = mockAnalyze(url);
    if (!r) throw new Error("That does not look like a valid URL. Example: https://example.com/page");
    return r;
  }
  const res = await fetch(`${API_BASE}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) throw new Error("The scan service did not respond. Please try again.");
  return res.json();
}

function RiskMeter({ score, level }) {
  const c = LEVELS[level];
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <span className="text-5xl font-bold" style={{ color: c.color }}>{score}<span className="text-xl font-medium text-slate-500"> / 100</span></span>
        <span className="rounded px-3 py-1 text-sm font-semibold" style={{ background: c.bg, color: c.color }}>{c.label}</span>
      </div>
      <div className="relative h-3 rounded-full overflow-hidden flex" aria-hidden="true">
        <div className="w-[30%] bg-[#7CC39A]" /><div className="w-[30%] bg-[#F0C26B]" /><div className="w-[40%] bg-[#E58A80]" />
        <div className="absolute top-0 h-3 w-1 bg-slate-900" style={{ left: `${score}%` }} />
      </div>
    </div>
  );
}

function Scanner({ onResult }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const run = async () => {
    const value = url.trim();
    if (!value) { setError("Paste a link to check."); return; }
    setError(""); setResult(null); setLoading(true);
    try {
      const r = await scanUrl(value);
      setResult(r);
      onResult({ url: value, score: r.score, level: r.level, time: new Date().toLocaleString() });
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  return (
    <section>
      <h1 className="text-3xl md:text-4xl font-bold text-slate-900">Check a link before you click it</h1>
      <p className="mt-2 text-slate-600 max-w-xl">Paste a link from a message, email or social post. We look for signs of phishing and malware, and explain what we find. We never open the link for you.</p>

      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        <label htmlFor="url" className="sr-only">URL to check</label>
        <input id="url" value={url} onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && run()}
          placeholder="https://example.com/login"
          className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-[#0B5D5E]" />
        <button onClick={run} disabled={loading}
          className="rounded-lg bg-[#0B5D5E] px-6 py-3 font-semibold text-white hover:bg-[#094a4b] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0B5D5E]">
          {loading ? "Scanning..." : "Scan link"}
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-[#B42318]">{error}</p>}

      {result && (
        <div className="mt-8 grid md:grid-cols-5 gap-6 rounded-xl border border-slate-200 bg-white p-6">
          <div className="md:col-span-2"><RiskMeter {...result} /><p className="mt-4 text-xs text-slate-500 break-all">{url}</p></div>
          <div className="md:col-span-3 space-y-5">
            <div>
              <h2 className="font-semibold text-slate-900">Why we gave this score</h2>
              <ul className="mt-2 space-y-1 text-sm text-slate-700 list-disc pl-5">{result.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">What you should do</h2>
              <ul className="mt-2 space-y-1 text-sm text-slate-700 list-disc pl-5">{result.advice.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
            <p className="text-xs text-slate-500 border-t pt-3">A risk score is an assessment, not a guarantee. Mistakes in both directions are possible.</p>
          </div>
        </div>
      )}
    </section>
  );
}

function History({ items, onClear }) {
  const counts = ["Low", "Medium", "High"].map((l) => ({ level: l, count: items.filter((i) => i.level === l).length }));
  if (items.length === 0)
    return <section><h1 className="text-3xl font-bold">Scan history</h1><p className="mt-3 text-slate-600">No scans yet. Scan a link and it will appear here.</p></section>;
  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Scan history</h1>
        <button onClick={onClear} className="text-sm text-slate-600 underline">Clear history</button>
      </div>
      <div className="mt-6 h-48 rounded-xl border border-slate-200 bg-white p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={counts}>
            <XAxis dataKey="level" /><YAxis allowDecimals={false} /><Tooltip />
            <Bar dataKey="count" name="Scans">{counts.map((c) => <Cell key={c.level} fill={LEVELS[c.level].color} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Link</th><th className="p-3">Score</th><th className="p-3">Result</th><th className="p-3">Time</th></tr></thead>
          <tbody>
            {items.map((i, k) => (
              <tr key={k} className="border-t border-slate-100">
                <td className="p-3 max-w-xs truncate">{i.url}</td>
                <td className="p-3">{i.score}</td>
                <td className="p-3 font-semibold" style={{ color: LEVELS[i.level].color }}>{LEVELS[i.level].label}</td>
                <td className="p-3 text-slate-500 whitespace-nowrap">{i.time}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Report() {
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (!url.trim()) return;
    if (!USE_MOCK) {
      await fetch(`${API_BASE}/api/report`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, note }) });
    }
    setDone(true); setUrl(""); setNote("");
  };

  return (
    <section className="max-w-xl">
      <h1 className="text-3xl font-bold">Report a suspicious link</h1>
      <p className="mt-2 text-slate-600">Reports are reviewed by our team and help protect other users.</p>
      <div className="mt-6 space-y-4">
        <div><label htmlFor="ru" className="block text-sm font-medium mb-1">Link</label>
          <input id="ru" value={url} onChange={(e) => { setUrl(e.target.value); setDone(false); }} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3" placeholder="https://" /></div>
        <div><label htmlFor="rn" className="block text-sm font-medium mb-1">Where did you get it? (optional)</label>
          <textarea id="rn" value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3" placeholder="WhatsApp message, email, SMS..." /></div>
        <button onClick={submit} className="rounded-lg bg-[#0B5D5E] px-6 py-3 font-semibold text-white hover:bg-[#094a4b]">Send report</button>
        {done && <p role="status" className="text-sm text-[#1F7A4D]">Report sent. Thank you for helping keep others safe.</p>}
      </div>
    </section>
  );
}

export default function App() {
  const [tab, setTab] = useState("scan");
  const [history, setHistory] = useState([]);

  useEffect(() => { try { setHistory(JSON.parse(localStorage.getItem("scans") || "[]")); } catch {} }, []);
  const save = (h) => { setHistory(h); try { localStorage.setItem("scans", JSON.stringify(h)); } catch {} };

  const tabs = [["scan", "Scanner"], ["history", "History"], ["report", "Report a link"]];
  return (
    <div className="min-h-screen bg-[#F3F6F8] text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-lg font-bold text-[#0B5D5E]">LinkGuard</span>
          <nav className="flex gap-1" aria-label="Main">
            {tabs.map(([id, name]) => (
              <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${tab === id ? "bg-[#0B5D5E] text-white" : "text-slate-600 hover:bg-slate-100"}`}>{name}</button>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-10">
        {tab === "scan" && <Scanner onResult={(r) => save([r, ...history].slice(0, 50))} />}
        {tab === "history" && <History items={history} onClear={() => save([])} />}
        {tab === "report" && <Report />}
      </main>
      <footer className="mx-auto max-w-4xl px-4 pb-8 text-xs text-slate-500">HTTPS does not mean a site is safe. When in doubt, do not click.</footer>
    </div>
  );
}
