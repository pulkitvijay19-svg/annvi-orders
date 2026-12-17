"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabaseClient";
import { useRequireAuth } from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";

const KARATS = ["9KT", "14KT", "18KT", "20KT", "22KT", "24KT", "999"];

const TRANSACTION_TYPES = ["Stock In", "Stock Out"];

const PURPOSES = [
  "Opening Stock",
  "Casting",
  "Repairing",
  "Manual Adjustment",
  "Finding Issue",
  "Other",
];

const EMPTY_FILTERS = { type: "", item: "", batch: "", party: "", kt: "", transaction: "", purpose: "", from: "", to: "" };
const UNLINKED = "__unlinked__";
const selectClass = "w-full rounded-xl border border-gray-300 bg-white p-3 text-gray-900";
const unique = (values) => [...new Set(values.filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b)));
const indiaDate = (value) => value ? new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Kolkata", year:"numeric", month:"2-digit", day:"2-digit"}).formatToParts(new Date(value)).filter(p => p.type !== "literal").reduce((a,p) => ({...a,[p.type]:p.value}), {}) : null;
function dateKey(value) { const d = indiaDate(value); return d ? `${d.year}-${d.month}-${d.day}` : ""; }
function Filter({label, value, onChange, options, all="All"}) {
  return <label className="block text-xs font-semibold text-gray-600">{label}<select className={selectClass} value={value} onChange={e=>onChange(e.target.value)}><option value="">{all}</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
}
const opts = values => unique(values).map(v=>({value:v,label:v}));
async function readAll(makeQuery) {
  const rows = []; const seen = new Set();
  for (let offset=0;;) {
    const {data,error} = await makeQuery().range(offset,offset+499);
    if(error) throw error;
    if(!data?.length) break;
    for(const row of data) { if(seen.has(row.id)) throw new Error("Inventory changed during loading. Please refresh."); seen.add(row.id); rows.push(row); }
    offset += data.length;
  }
  return rows;
}

export default function InventoryPage() {
  const { user, loading: authLoading } = useRequireAuth();

  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [inventoryItemId, setInventoryItemId] = useState("");
  const [kt, setKt] = useState("18KT");
  const [transactionType, setTransactionType] = useState("Stock In");
  const [purpose, setPurpose] = useState("Opening Stock");
  const [weight, setWeight] = useState("");
  const [quantity, setQuantity] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  const [filters,setFilters] = useState(EMPTY_FILTERS);
  const [stockType,setStockType] = useState("");
  const [stockItem,setStockItem] = useState("");
  const [sort,setSort] = useState("oldest");
  const [page,setPage] = useState(1);
  const [loadError,setLoadError] = useState("");
  const submitLock = useRef(false);
  const fetchData = useCallback(async () => {
    setLoading(true); setLoadError("");
    try {
      const [itemData,txData] = await Promise.all([
        readAll(()=>supabase.from("inventory_items").select("*").eq("is_active",true).order("id")),
        readAll(()=>supabase.rpc("get_inventory_history").order("created_at",{ascending:true,nullsFirst:false}).order("id"))
      ]);
      itemData.sort((a,b)=>String(a.item_type).localeCompare(String(b.item_type)) || String(a.item_name).localeCompare(String(b.item_name)));
      setItems(itemData);
      setTransactions(txData.map(tx=>({...tx, inventory_items: tx.item_name == null ? null : {id:tx.inventory_item_id,item_type:tx.item_type,item_name:tx.item_name}})));
      setInventoryItemId(old=>itemData.some(i=>i.id===old)?old:(itemData[0]?.id||""));
    } catch(error) { setLoadError(error.message || "Inventory load failed"); }
    finally { setLoading(false); }
  }, []);
  useEffect(()=>{if(!authLoading && user?.id) fetchData();},[authLoading,user?.id,fetchData]);
  const allItems = useMemo(()=>Array.from(new Map([...items,...transactions.map(t=>t.inventory_items).filter(Boolean)].map(i=>[i.id,i])).values()),[items,transactions]);
  const types = opts(allItems.map(i=>i.item_type));
  const itemOptions = type => allItems.filter(i=>!type||i.item_type===type).map(i=>({value:i.id,label:`${i.item_type} - ${i.item_name}`})).sort((a,b)=>a.label.localeCompare(b.label));
  const linkedOptions = (id,name,label) => [{value:UNLINKED,label},...Array.from(new Map(transactions.filter(t=>t[id]).map(t=>[t[id],{value:t[id],label:t[name]||t[id]}])).values()).sort((a,b)=>a.label.localeCompare(b.label))];
  const changeFilter = (key,value)=>{setFilters(old=>({...old,[key]:value,...(key==="type"?{item:""}:{})}));setPage(1);};
  const filtered = useMemo(()=>{
    const f=filters;
    const match=(value,filter)=>!filter || (filter===UNLINKED?!value:value===filter);
    const rows=transactions.filter(t=>{
      const day=dateKey(t.created_at);
      return match(t.item_type,f.type)&&match(t.inventory_item_id,f.item)&&match(t.casting_batch_id,f.batch)&&match(t.party_id,f.party)&&match(t.kt,f.kt)&&match(t.transaction_type,f.transaction)&&match(t.purpose,f.purpose)&&(!f.from||(day&&day>=f.from))&&(!f.to||(day&&day<=f.to));
    });
    return sort==="newest"?rows.reverse():rows;
  },[transactions,filters,sort]);
  const pageCount=Math.max(1,Math.ceil(filtered.length/50));
  const currentPage=Math.min(page,pageCount);
  const visibleTransactions=filtered.slice((currentPage-1)*50,currentPage*50);

  const balances = useMemo(() => {
    const map = {};

    transactions.forEach((tx) => {
      const item = tx.inventory_items;
      if (!item) return;

      const key = `${tx.inventory_item_id}_${tx.kt || "NA"}`;

      if (!map[key]) {
        map[key] = {
          item,
          kt: tx.kt || "-",
          weight: 0,
          quantity: 0,
        };
      }

      const sign = tx.transaction_type === "Stock Out" ? -1 : 1;

      map[key].weight += sign * Number(tx.weight || 0);
      map[key].quantity += sign * Number(tx.quantity || 0);
    });

    return Object.values(map).sort((a, b) => {
      const typeCompare = String(a.item.item_type).localeCompare(
        String(b.item.item_type)
      );
      if (typeCompare !== 0) return typeCompare;

      const nameCompare = String(a.item.item_name).localeCompare(
        String(b.item.item_name)
      );
      if (nameCompare !== 0) return nameCompare;

      return String(a.kt).localeCompare(String(b.kt));
    });
  }, [transactions]);

  const visibleBalances = balances.filter(b=>(!stockType||b.item.item_type===stockType)&&(!stockItem||b.item.id===stockItem));

  async function handleSubmit(e) {
    e.preventDefault();

    if (!inventoryItemId) {
      alert("Select inventory item");
      return;
    }

    if (!kt) {
      alert("Select KT");
      return;
    }

    if (!weight && !quantity) {
      alert("Enter weight or quantity");
      return;
    }

    if (submitLock.current) return;
    submitLock.current = true;
    setSaving(true);
    try {

    const { error } = await supabase.from("inventory_transactions").insert([
      {
        inventory_item_id: inventoryItemId,
        kt,
        transaction_type: transactionType,
        purpose,
        reference_no: referenceNo.trim() || null,
        weight: weight ? Number(weight) : 0,
        quantity: quantity ? Number(quantity) : 0,
        weight_source: "manual",
        remarks: remarks.trim() || null,
        created_by: user?.id || null,
      },
    ]);

    if (error) {
      console.error(error);
      alert(error.message || "Stock entry failed");
    } else {
      alert("Stock entry saved");
      setWeight("");
      setQuantity("");
      setReferenceNo("");
      setRemarks("");
      await fetchData();
    }

    } catch(error) { alert(error.message || "Stock entry failed; verify history before retrying."); }
    finally { submitLock.current = false; setSaving(false); }
  }

  if (authLoading || !user || loading) {
    return (
      <main className="min-h-screen bg-slate-100 p-6">
        <p className="text-gray-700">Loading inventory...</p>
      </main>
    );
  }

  if(loadError) return <main className="p-6"><p role="alert" className="text-red-700">{loadError}</p><p>Inventory totals unavailable until all records load.</p><button className="rounded-xl bg-black text-white p-3" onClick={fetchData}>Retry</button></main>;
  return (
    <main className="min-h-screen overscroll-y-contain bg-slate-100 p-3 pb-24 md:p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Factory Inventory
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Stock in / stock out for gold, alloy, findings, stones and metals.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard"
              className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-gray-900 shadow-sm"
            >
              Dashboard
            </Link>

            <Link
              href="/orders"
              className="rounded-xl bg-black px-5 py-3 text-sm font-semibold text-white"
            >
              Orders
            </Link>
          </div>
        </div>

        <section className="rounded-2xl bg-white p-4 shadow-sm md:p-5">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Stock Entry
          </h2>

          <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-3">
            <select
              className="rounded-xl border border-gray-300 bg-white p-3 text-gray-900"
              value={inventoryItemId}
              onChange={(e) => setInventoryItemId(e.target.value)}
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.item_type} - {item.item_name}
                </option>
              ))}
            </select>

            <select
              className="rounded-xl border border-gray-300 bg-white p-3 text-gray-900"
              value={kt}
              onChange={(e) => setKt(e.target.value)}
            >
              {KARATS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>

            <select
              className="rounded-xl border border-gray-300 bg-white p-3 text-gray-900"
              value={transactionType}
              onChange={(e) => setTransactionType(e.target.value)}
            >
              {TRANSACTION_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>

            <select
              className="rounded-xl border border-gray-300 bg-white p-3 text-gray-900"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
            >
              {PURPOSES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>

            <input
              type="number"
              step="0.001"
              className="rounded-xl border border-gray-300 bg-white p-3 text-gray-900"
              placeholder="Weight"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />

            <input
              type="number"
              step="1"
              className="rounded-xl border border-gray-300 bg-white p-3 text-gray-900"
              placeholder="Quantity"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />

            <input
              className="rounded-xl border border-gray-300 bg-white p-3 text-gray-900"
              placeholder="Reference No"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
            />

            <input
              className="rounded-xl border border-gray-300 bg-white p-3 text-gray-900 md:col-span-2"
              placeholder="Remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />

            <button
              disabled={saving}
              className="rounded-xl bg-black p-3 font-semibold text-white disabled:bg-gray-400"
            >
              {saving ? "Saving..." : "Save Stock Entry"}
            </button>
          </form>
        </section>

        <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm md:p-5">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Current Stock Balance
          </h2>

          <div className="mb-4 grid gap-3 md:grid-cols-2">
            <Filter label="Item type" value={stockType} options={types} onChange={v=>{setStockType(v);setStockItem("");}} />
            <Filter label="Item name" value={stockItem} options={itemOptions(stockType)} onChange={setStockItem}/>
          </div>
          {visibleBalances.length === 0 ? (
            <p className="text-gray-600">No stock balance yet.</p>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {visibleBalances.map(({ item, kt, weight, quantity }) => (
                  <div
                    key={`${item.id}_${kt}`}
                    className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
                  >
                    <p className="font-bold text-gray-900">
                      {item.item_name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {item.item_type} · {kt}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs font-semibold text-gray-500">
                          Weight
                        </p>
                        <p className="font-semibold text-gray-900">
                          {weight.toFixed(3)} g
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs font-semibold text-gray-500">
                          Qty
                        </p>
                        <p className="font-semibold text-gray-900">
                          {quantity}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[800px] border-collapse">
                  <thead>
                    <tr className="border-b text-left text-sm text-gray-500">
                      <th className="p-3">Type</th>
                      <th className="p-3">Item</th>
                      <th className="p-3">KT</th>
                      <th className="p-3">Weight Balance</th>
                      <th className="p-3">Qty Balance</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleBalances.map(({ item, kt, weight, quantity }) => (
                      <tr key={`${item.id}_${kt}`} className="border-b text-sm">
                        <td className="p-3 text-gray-700">
                          {item.item_type}
                        </td>

                        <td className="p-3 font-semibold text-gray-900">
                          {item.item_name}
                        </td>

                        <td className="p-3 text-gray-700">{kt}</td>

                        <td className="p-3 text-gray-700">
                          {weight.toFixed(3)} g
                        </td>

                        <td className="p-3 text-gray-700">{quantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm md:p-5">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Complete Transaction History
          </h2>

          <div className="mb-4 grid gap-3 md:grid-cols-3">
            <Filter label="Item type" value={filters.type} options={types} onChange={v=>changeFilter("type",v)}/>
            <Filter label="Item name" value={filters.item} options={itemOptions(filters.type)} onChange={v=>changeFilter("item",v)}/>
            <Filter label="Casting batch" value={filters.batch} options={linkedOptions("casting_batch_id","batch_no","Without Batch")} onChange={v=>changeFilter("batch",v)}/>
            <Filter label="Party name" value={filters.party} options={linkedOptions("party_id","party_name","Without Party")} onChange={v=>changeFilter("party",v)}/>
            <Filter label="KT" value={filters.kt} options={opts(transactions.map(t=>t.kt))} onChange={v=>changeFilter("kt",v)}/>
            <Filter label="Transaction type" value={filters.transaction} options={opts(transactions.map(t=>t.transaction_type))} onChange={v=>changeFilter("transaction",v)}/>
            <Filter label="Purpose" value={filters.purpose} options={opts(transactions.map(t=>t.purpose))} onChange={v=>changeFilter("purpose",v)}/>
            {[["from","From date"],["to","To date"]].map(([key,label])=><label key={key} className="text-xs font-semibold text-gray-600">{label}<input type="date" className={selectClass} value={filters[key]} onChange={e=>changeFilter(key,e.target.value)}/></label>)}
            <label className="text-xs font-semibold text-gray-600">Sort<select className={selectClass} value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option value="oldest">Oldest first</option><option value="newest">Newest first</option></select></label>
            <button
  className="rounded-xl bg-slate-600 p-3 font-semibold text-white hover:bg-slate-700"
  onClick={()=>{setFilters(EMPTY_FILTERS);setSort("oldest");setPage(1);}}
>
  Reset filters
</button>

<button
  className="rounded-xl bg-black p-3 font-semibold text-white hover:bg-gray-800"
  onClick={fetchData}
>
  Refresh inventory
</button>
          </div>
          <p className="mb-3 text-sm text-gray-600">{filtered.length} matching entries / {transactions.length} total · Dates in IST</p>
          {filtered.length === 0 ? (
            <p className="text-gray-600">No matching transactions.</p>
          ) : (
            <div className="space-y-3">
              {visibleTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="rounded-xl border border-gray-200 p-3 text-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-gray-900">
                        {tx.inventory_items?.item_name || "-"}{" "}
                        {tx.kt ? `(${tx.kt})` : ""}
                      </p>
                      <p className="text-xs text-gray-500">
                        {tx.inventory_items?.item_type || "-"} ·{" "}
                        {tx.purpose || "-"} · {tx.reference_no || "-"}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        tx.transaction_type === "Stock In"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {tx.transaction_type}
                    </span>
                  </div>

                  <p className="mt-2 text-gray-700">
                    Weight: {Number(tx.weight || 0).toFixed(3)} g · Qty:{" "}
                    {tx.quantity || 0}
                  </p>

                  <p className="mt-1 text-xs text-gray-600">Date: {tx.created_at ? new Date(tx.created_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}) : "-"}</p>
                  <p className="mt-1 text-xs text-gray-600">Batch: {tx.batch_no || "-"} · Party: {tx.party_name || "-"} · Order: {tx.order_no || "-"}</p>
                  {tx.remarks && (
                    <p className="mt-1 text-xs text-gray-500">{tx.remarks}</p>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <button disabled={currentPage<=1} className="rounded-xl border p-3 disabled:opacity-40" onClick={()=>setPage(currentPage-1)}>Previous</button>
            <span>Page {currentPage} of {pageCount}</span>
            <button disabled={currentPage>=pageCount} className="rounded-xl border p-3 disabled:opacity-40" onClick={()=>setPage(currentPage+1)}>Next</button>
          </div>
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}