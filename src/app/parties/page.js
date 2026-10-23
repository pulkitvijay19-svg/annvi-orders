"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { useRequireAuth } from "../../lib/useRequireAuth";
import MobileBottomNav from "../../components/MobileBottomNav";

const LIVE_STATUSES = new Set(["NEW", "IN_PROGRESS", "PENDING", "PROCESSING", "ON_HOLD"]);
const fmtGold = (value) => `${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} g`;
const fmtCash = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (value) => value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const str = (value) => String(value ?? "");

function Panel({ title, children, action }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 md:text-lg">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Metric({ label, value, hint }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 md:p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-2 break-words text-xl font-bold text-slate-900 md:text-2xl">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

export default function PartyMasterPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const [parties, setParties] = useState([]);
  const [orders, setOrders] = useState([]);
  const [sales, setSales] = useState([]);
  const [goldSummary, setGoldSummary] = useState([]);
  const [cashSummary, setCashSummary] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState("orders");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState([]);
  const [goldRows, setGoldRows] = useState([]);
  const [cashRows, setCashRows] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      const [p, o, s, g, c] = await Promise.all([
        supabase.from("parties").select("*").order("party_name", { ascending: true }).limit(1000),
        supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(1000),
        supabase.from("sales").select("*").order("created_at", { ascending: false }).limit(1000),
        supabase.from("party_gold_account_summary").select("*").limit(1000),
        supabase.from("party_cash_account_summary").select("*").limit(1000),
      ]);
      if (!active) return;
      if (p.error) setError(`Party list: ${p.error.message}`);
      setParties(p.data || []);
      setOrders(o.data || []);
      setSales(s.data || []);
      setGoldSummary(g.data || []);
      setCashSummary(c.data || []);
      setWarnings([
        o.error && `Orders: ${o.error.message}`,
        s.error && `Dispatch history: ${s.error.message}`,
        g.error && `Gold balance: ${g.error.message}`,
        c.error && `Cash balance: ${c.error.message}`,
      ].filter(Boolean));
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [authLoading, user]);

  const selected = parties.find((p) => p.id === selectedId) || null;
  const filtered = useMemo(() => parties.filter((p) => `${str(p.party_name)} ${str(p.mobile)}`.toLowerCase().includes(search.trim().toLowerCase())), [parties, search]);
  const gold = goldSummary.find((x) => x.party_id === selectedId);
  const cash = cashSummary.find((x) => x.party_id === selectedId);
  const partyOrders = orders.filter((x) => x.party_id === selectedId);
  const partySales = sales.filter((x) => x.party_id === selectedId);
  const liveOrders = partyOrders.filter((x) => !["DELIVERED", "CANCELLED", "COMPLETED"].includes(str(x.status).toUpperCase()));
  const pastOrders = partyOrders.filter((x) => ["DELIVERED", "CANCELLED", "COMPLETED"].includes(str(x.status).toUpperCase()));

  useEffect(() => {
    if (!selectedId || !user) { setGoldRows([]); setCashRows([]); return; }
    let active = true;
    async function loadDetails() {
      setDetailLoading(true);
      setDetailError("");
      const [g, c] = await Promise.all([
        supabase.from("party_gold_ledger").select("*").eq("party_id", selectedId).order("transaction_date", { ascending: false }).limit(200),
        supabase.from("party_cash_ledger").select("*").eq("party_id", selectedId).order("transaction_date", { ascending: false }).limit(200),
      ]);
      if (!active) return;
      setGoldRows(g.data || []);
      setCashRows(c.data || []);
      setDetailError([g.error?.message, c.error?.message].filter(Boolean).join(" | "));
      setDetailLoading(false);
    }
    loadDetails();
    return () => { active = false; };
  }, [selectedId, user]);

  if (authLoading) return <main className="min-h-screen bg-slate-100 p-6 text-slate-700">Checking login...</main>;
  if (!user) return null;

  return (
    <main className="min-h-screen bg-slate-100 p-3 pb-24 text-slate-900 md:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Party Master</h1>
            <p className="mt-1 text-sm text-slate-600">Party directory, orders and account ledgers</p>
          </div>
          <span className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700">Read-only · Phase 1</span>
        </header>
        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {warnings.length > 0 && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Some sections could not load: {warnings.join(" | ")}. Check RLS permissions before enabling accounting actions.</div>}
        <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <Panel title={`Parties (${filtered.length})`}>
            <input aria-label="Search parties" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or mobile" className="mb-3 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-slate-800" />
            <div className="max-h-[65vh] space-y-2 overflow-auto pr-1">
              {loading && <p className="text-sm text-slate-500">Loading parties...</p>}
              {!loading && filtered.length === 0 && <p className="text-sm text-slate-500">No matching parties found.</p>}
              {filtered.map((p) => (
                <button key={p.id} type="button" onClick={() => { setSelectedId(p.id); setTab("orders"); }} className={`w-full rounded-xl border p-3 text-left transition ${selectedId === p.id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
                  <span className="block truncate text-sm font-semibold">{p.party_name || "Unnamed party"}</span>
                  <span className={`mt-1 block text-xs ${selectedId === p.id ? "text-slate-200" : "text-slate-500"}`}>{p.mobile || "No mobile"}</span>
                </button>
              ))}
            </div>
          </Panel>
          <div className="min-w-0 space-y-5">
            {!selected ? (
              <Panel title="Party Profile"><p className="py-10 text-center text-sm text-slate-500">Select a party from the directory to view orders and ledgers.</p></Panel>
            ) : (
              <>
                <Panel title={selected.party_name || "Party Profile"} action={<span className="text-sm text-slate-500">{selected.mobile || "Mobile not available"}</span>}>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Metric label="Live orders" value={liveOrders.length} />
                    <Metric label="Past orders" value={pastOrders.length} />
                    <Metric label="Gold balance (995)" value={gold ? fmtGold(gold.gold_balance_995) : "—"} hint="Positive = party owes gold" />
                    <Metric label="Cash deposit balance" value={cash ? fmtCash(cash.cash_balance) : "—"} hint="Unconverted cash only" />
                  </div>
                  <p className="mt-3 text-xs text-slate-500">Gold and cash are separate accounts. Balance values come from existing database summary views, not browser calculations.</p>
                </Panel>
                <Panel title="Party Activity">
                  <div className="mb-4 flex flex-wrap gap-2">
                    {[["orders", "Live Orders"], ["history", "Order History"], ["dispatch", "Dispatch History"], ["gold", "Gold Ledger"], ["cash", "Cash Ledger"]].map(([key, label]) => (
                      <button key={key} type="button" onClick={() => setTab(key)} className={`rounded-lg px-3 py-2 text-xs font-semibold md:text-sm ${tab === key ? "bg-slate-900 text-white" : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"}`}>{label}</button>
                    ))}
                  </div>
                  {tab === "orders" && <OrderList rows={liveOrders} empty="No live orders for this party." />}
                  {tab === "history" && <OrderList rows={pastOrders} empty="No completed, delivered or cancelled orders found." />}
                  {tab === "dispatch" && <div className="space-y-2">{partySales.length === 0 ? <Empty text="No dispatch records found." /> : partySales.map((s) => <div key={s.id} className="rounded-xl border border-slate-200 p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{s.sale_no || "Sale"}</strong><span>{fmtDate(s.dispatched_at || s.created_at)}</span></div><div className="mt-1 text-xs text-slate-500">Status: {s.sale_status || "—"} · Fine gold: {fmtGold(s.total_995_gold)}</div></div>)}</div>}
                  {tab === "gold" && <Ledger rows={goldRows} loading={detailLoading} error={detailError} kind="gold" />}
                  {tab === "cash" && <Ledger rows={cashRows} loading={detailLoading} error={detailError} kind="cash" />}
                </Panel>
                <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
                  <strong className="text-slate-900">Cash → Gold Conversion:</strong> View-only phase. Deposits, conversions, refunds, reversals and dispatch posting are intentionally disabled until backend authorization and accounting checks are completed.
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <MobileBottomNav />
    </main>
  );
}

function Empty({ text }) { return <p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">{text}</p>; }

function OrderList({ rows, empty }) {
  if (!rows.length) return <Empty text={empty} />;
  return <div className="space-y-2">{rows.map((o) => (
    <div key={o.id} className="rounded-xl border border-slate-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">{o.order_no || "Order"}</strong><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium">{o.status || "—"}</span></div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span>Created: {fmtDate(o.created_at)}</span><span>Delivery: {fmtDate(o.delivery_date)}</span><span>Priority: {o.priority || "—"}</span></div>
    </div>
  ))}</div>;
}

function Ledger({ rows, loading, error, kind }) {
  if (loading) return <Empty text="Loading ledger..." />;
  if (error) return <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>;
  if (!rows.length) return <Empty text="No ledger entries found." />;
  return <div className="overflow-x-auto"><table className="w-full min-w-[560px] border-collapse text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-3 pr-3">Date</th><th className="py-3 pr-3">Entry</th><th className="py-3 pr-3">Reference</th><th className="py-3 text-right">{kind === "gold" ? "995 Gold" : "Amount"}</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className="border-b border-slate-100"><td className="py-3 pr-3">{fmtDate(r.transaction_date || r.created_at)}</td><td className="py-3 pr-3">{r.entry_type || "—"}</td><td className="py-3 pr-3">{r.reference_no || "—"}</td><td className="py-3 text-right font-medium">{kind === "gold" ? fmtGold(r.gold_995) : fmtCash(r.amount)}</td></tr>)}</tbody></table><p className="mt-2 text-xs text-slate-500">Showing up to 200 most recent entries. Amounts shown as recorded; refer to account summary for net balance.</p></div>;
}
