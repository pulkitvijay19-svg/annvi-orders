"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabaseClient";
import { useRequireAuth } from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";

const TARGETS = ["9KT", "14KT", "18KT", "20KT", "22KT"];
const KARATS = ["24KT", "22KT", "20KT", "18KT", "14KT", "9KT"];
const SHARED_ALLOY = "14KT / 18KT / 20KT";
const ALLOYS = ["9KT", SHARED_ALLOY, "22KT"];
const MATERIALS = ["Gold", "Cadmium", "Alloy", "Stones"];
const DIRECTIONS = ["Stock In", "Stock Out"];
const PURPOSES = ["Opening Stock", "Manual Adjustment", "Finding Issue", "Finding Return", "Other", "Purchase", "Repairing", "Stock Transfer"];
const FINE_PURITY = 0.995;
const UNLINKED = "__unlinked__";
const PAGE_SIZE = 50;
const EMPTY_FILTERS = { material:"", item:"", pool:"", direction:"", purpose:"", batch:"", party:"", source:"", query:"", from:"", to:"" };
const initialStock = () => ({ material:"Gold", karat:"24KT", direction:"Stock In", weight:"", purpose:"Opening Stock", finding:"", reference:"", party:"", remarks:"" });
const initialConversion = () => ({ material:"Gold", karat:"18KT", fine:"", alloy:"", actual:"" });
const card = "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm";
const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-200 disabled:bg-slate-100 disabled:text-slate-500";
const primary = "rounded-lg bg-emerald-800 px-4 py-3 font-bold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600";
const secondary = "rounded-lg border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const danger = "rounded-lg border border-red-300 bg-white px-3 py-2 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50";
const format = (v) => Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v).toLocaleString("en-IN", { minimumFractionDigits:3, maximumFractionDigits:3 }) : "—";
const decimal = (v) => { const s=String(v??"").trim(); const n=Number(s); return s && /^\d+(\.\d{1,3})?$/.test(s) && Number.isFinite(n) ? n : NaN; };
const round3 = (v) => Math.round((v + Number.EPSILON) * 1000) / 1000;
const poolFor = (kt) => kt === "9KT" ? "9KT" : kt === "22KT" ? "22KT" : SHARED_ALLOY;
const poolsFor = (m) => m === "Gold" ? KARATS : m === "Cadmium" ? KARATS.filter(k=>k!=="24KT") : m === "Alloy" ? ALLOYS : ["Common"];
const stockKey = (m,k) => m + "|" + k;
const unique = (xs) => [...new Set(xs.filter(x=>x!==null && x!==undefined && x!==""))].sort((a,b)=>String(a).localeCompare(String(b)));
const selectOptions = (xs) => xs.map(x=>({ value:x, label:x }));
const dateKey = (v) => {
  if (!v) return "";
  const d = new Date(v);
  if (!Number.isFinite(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone:"Asia/Kolkata", year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts(d);
  const p=Object.fromEntries(parts.filter(x=>x.type!=="literal").map(x=>[x.type,x.value]));
  return p.year+"-"+p.month+"-"+p.day;
};
const fmtDate = (v) => v ? new Date(v).toLocaleString("en-IN", {timeZone:"Asia/Kolkata",day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}) : "—";
const manualParty = (remarks) => String(remarks??"").match(/(?:^|\n)Party: ([^\n]+)/)?.[1]?.trim() || "";
const errorMessage = (e) => e?.message || String(e || "Unexpected error");

function Label({label,children,hint}) {
  return <label className="block min-w-0"><span className="mb-1.5 block text-sm font-bold text-slate-800">{label}</span>{children}{hint && <span className="mt-1.5 block text-xs leading-relaxed text-slate-600">{hint}</span>}</label>;
}
function Select({label,value,onChange,options,hint,disabled=false,all}) {
  return <Label label={label} hint={hint}><select className={field} value={value} onChange={e=>onChange(e.target.value)} disabled={disabled}>{all!==undefined && <option value="">{all}</option>}{options.map(o=><option key={String(o.value)} value={o.value}>{o.label}</option>)}</select></Label>;
}
function Input({label,value,onChange,hint,type="text",placeholder="",disabled=false}) {
  return <Label label={label} hint={hint}><input className={field} type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} disabled={disabled} inputMode={type==="number"?"decimal":undefined} min={type==="number"?0:undefined} step={type==="number"?"0.001":undefined}/></Label>;
}
function SectionHead({title,action}) {
  return <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-4 md:px-5"><h2 className="text-lg font-extrabold text-slate-900">{title}</h2>{action}</div>;
}
function SideHead({children,received=false}) {
  return <div className={"border-b border-slate-200 px-4 py-3 text-base font-extrabold text-slate-900 md:px-5 "+(received?"bg-emerald-50":"bg-slate-50")}>{children}</div>;
}
function Readout({label,value,hint}) {
  return <div><div className="mb-1.5 text-sm font-bold text-slate-800">{label}</div><div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-2xl font-extrabold tabular-nums text-emerald-900">{format(value)} <span className="text-sm font-medium">g</span></div>{hint&&<p className="mt-1.5 text-xs text-slate-600">{hint}</p>}</div>;
}
function Line({label,value,emphasis=false}) {
  return <div className={"flex flex-wrap items-center justify-between gap-2 py-2 "+(emphasis?"text-emerald-900":"text-slate-700")}><span className="text-sm font-semibold">{label}</span><b className="tabular-nums">{value}</b></div>;
}
function Empty({children}) {
  return <p className="p-6 text-center text-sm text-slate-600">{children}</p>;
}
async function readAll(makeQuery) {
  const rows=[], seen=new Set();
  for(let offset=0;;) {
    const {data,error}=await makeQuery().range(offset,offset+499);
    if(error) throw error;
    if(!data?.length) break;
    for(const r of data) {
      if(!r.id || seen.has(r.id)) throw new Error("Inventory changed during loading. Refresh and retry.");
      seen.add(r.id); rows.push(r);
    }
    offset+=data.length;
  }
  return rows;
}
function check(result) { if(result.error) throw result.error; return result.data; }

// Verify both source lists and the RLS-aware aggregate agree. Never show
// plausible zero balances if an authenticated user cannot read full ledger.
function reconcile(history, ledger, stocks) {
  if(!Array.isArray(stocks)||stocks.length!==15||new Set(stocks.map(r=>stockKey(r.material,r.karat))).size!==15) throw new Error("Inventory stock view did not return all 15 expected pools.");
  const map=new Map(ledger.map(r=>[r.id,r]));
  if(history.length!==ledger.length||history.some(r=>!map.has(r.id))) throw new Error("History and stock ledger are out of sync. Refresh; if mismatch persists check database read permissions.");
  const totals=new Map();
  for(const r of ledger) {
    if(r.material==="Unmapped"||r.signed_weight===null||r.signed_weight===undefined||!Number.isFinite(Number(r.signed_weight))) throw new Error("Unmapped or invalid inventory entry found. Reconcile before recording stock.");
    const k=stockKey(r.material,r.karat), cur=totals.get(k)||{count:0,sum:0};
    cur.count++; cur.sum+=Number(r.signed_weight); totals.set(k,cur);
  }
  for(const r of stocks) {
    const cur=totals.get(stockKey(r.material,r.karat))||{count:0,sum:0};
    if(Number(r.total_entries)!==cur.count||Math.abs(Number(r.balance_grams)-cur.sum)>0.000001) throw new Error("Inventory changed or stock totals are incomplete. Refresh and retry.");
    totals.delete(stockKey(r.material,r.karat));
  }
  if(totals.size) throw new Error("Unexpected inventory pool.");
  return map;
}
function optionsBy(rows,id,name,emptyLabel) {
  const m=new Map();
  for(const r of rows) if(r[id]) m.set(String(r[id]),String(r[name]||r[id]));
  return [...(emptyLabel?[{value:UNLINKED,label:emptyLabel}]:[]),...Array.from(m,([value,label])=>({value,label})).sort((a,b)=>a.label.localeCompare(b.label))];
}
function pendingStorageKey(userId) { return "annvi-inventory-v2-pending:"+userId; }

export default function InventoryPage() {
  const {user,loading:authLoading}=useRequireAuth();
  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState("");
  const [message,setMessage]=useState("");
  const [postingError,setPostingError]=useState("");
  const [tab,setTab]=useState("conversion");
  const [conversion,setConversion]=useState(initialConversion);
  const [stock,setStock]=useState(initialStock);
  const [filters,setFilters]=useState(EMPTY_FILTERS);
  const [sort,setSort]=useState("oldest");
  const [page,setPage]=useState(1);
  const [edit,setEdit]=useState(null);
  const [confirm,setConfirm]=useState(null);
  const [busy,setBusy]=useState(false);
  const [pending,setPending]=useState(null);
  const submitLock=useRef(false);
  const loadLock=useRef(false);
  const currentUser=useRef(null);
  currentUser.current=user?.id||null;

  const load=useCallback(async()=>{
    if(!user?.id||loadLock.current) return;
    const id=user.id;
    loadLock.current=true; setLoading(true); setLoadError("");
    try {
      const [history,ledger,manual,items,stockResult,formulaResult,statusResult]=await Promise.all([
        readAll(()=>supabase.rpc("get_inventory_history").order("created_at",{ascending:true,nullsFirst:false}).order("id")),
        readAll(()=>supabase.from("annvi_inventory_pool_ledger_v2").select("*").order("id")),
        readAll(()=>supabase.rpc("get_inventory_manual_entries_v2").order("id")),
        readAll(()=>supabase.from("inventory_items").select("*").eq("is_active",true).order("id")),
        supabase.from("annvi_inventory_stock_v2").select("*"),
        supabase.from("kt_formulas").select("kt,gold_percent,is_active").eq("is_active",true),
        supabase.rpc("get_inventory_v2_status")
      ]);
      const stocks=check(stockResult), formulas=check(formulaResult), status=check(statusResult);
      if(typeof status?.conversion_enabled!=="boolean"||typeof status?.manual_entry_enabled!=="boolean") throw new Error("Inventory V2 status unavailable.");
      const poolMap=reconcile(history,ledger,stocks);
      const formulaMap=new Map(formulas.map(r=>[r.kt,Number(r.gold_percent)/100]));
      if(TARGETS.some(k=>!(formulaMap.get(k)>0&&formulaMap.get(k)<FINE_PURITY))) throw new Error("One or more active karat formulas are invalid.");
      const manualMap=new Map(manual.map(r=>[r.id,r]));
      if(manual.some(r=>!poolMap.has(r.id)||r.entry_source!=="MANUAL")) throw new Error("Manual eligibility changed while loading. Refresh.");
      const rows=history.map(r=>{
        const p=poolMap.get(r.id);
        const manualRow=manualMap.get(r.id);
        const partyName=r.party_name||manualParty(r.remarks);
        return {...r,material:p.material,pool:p.karat,item_name:r.item_name||p.item_name||"Unknown item",partyLabel:partyName,partyFilter:r.party_id?String(r.party_id):partyName?"manual:"+partyName:"",source:manualRow?"MANUAL":r.entry_source||"PROTECTED",manual:!!manualRow};
      });
      if(currentUser.current===id) setData({rows,stocks,formulaMap,manualMap,items,status});
    } catch(e) { if(currentUser.current===id){setData(null);setLoadError(errorMessage(e));} }
    finally { loadLock.current=false;setLoading(false); }
  },[user?.id]);

  useEffect(()=>{
    if(authLoading||!user?.id) return;
    setPending(null);
    try {
      const saved=sessionStorage.getItem(pendingStorageKey(user.id));
      if(saved) {
        const job=JSON.parse(saved);
        if(job?.requestId&&["post_metal_conversion_v2","post_inventory_manual_v2"].includes(job.rpc)) setPending(job);
      }
    } catch {}
    load();
  },[authLoading,user?.id,load]);

  const available=useCallback((m,k)=>{
    const found=data?.stocks?.find(r=>r.material===m&&r.karat===k);
    return found?Number(found.balance_grams):null;
  },[data]);
  const activeItems=data?.items||[];
  const master=(type,name)=>{const matches=activeItems.filter(x=>x.item_name===name&&x.item_type===type);return matches.length===1?matches[0]:null;};
  const allItems=useMemo(()=>{
    const m=new Map((data?.items||[]).map(i=>[i.id,i]));
    for(const r of data?.rows||[]) if(r.inventory_item_id&&!m.has(r.inventory_item_id)) m.set(r.inventory_item_id,{id:r.inventory_item_id,item_name:r.item_name,item_type:r.item_type||r.material});
    return [...m.values()].sort((a,b)=>a.item_name.localeCompare(b.item_name));
  },[data]);
  const rows=data?.rows||[];
  const rate=data?.formulaMap.get(conversion.karat)||0;
  const fine=decimal(conversion.fine), alloy=decimal(conversion.alloy), actual=decimal(conversion.actual);
  const expected=fine>0&&rate>0?fine*FINE_PURITY/rate:null;
  const expectedAlloy=expected===null?null:Math.max(0,expected-fine);
  const alloyPool=poolFor(conversion.karat);
  const conversionValid=expected!==null&&fine>0&&Number.isFinite(alloy)&&alloy>=0&&actual>0&&actual<=fine+alloy+1e-9&&fine<=available("Gold","24KT")&&alloy<=available("Alloy",alloyPool);
  const isFinding=stock.purpose==="Finding Issue"||stock.purpose==="Finding Return";
  const findingOptions=activeItems.filter(i=>i.item_type==="Finding"&&((i.item_name==="Cadium for soldering"||i.item_name==="Cadmium")?stock.material==="Cadmium":stock.material==="Gold"));
  const manualEnabled=data?.status.manual_entry_enabled===true;
  const conversionEnabled=data?.status.conversion_enabled===true;

  function changeConversion(key,value) {
    setConversion(old=>{
      const next={...old,[key]:value};
      if(key==="fine"||key==="karat"||key==="material"){
        const n=decimal(next.fine),r=data?.formulaMap.get(next.karat);
        next.alloy=n>0&&r>0?round3(n*FINE_PURITY/r-n).toFixed(3):"";
      }
      return next;
    });
  }
  function changeStock(key,value){
    setStock(old=>{
      const next={...old,[key]:value};
      if(key==="material"){next.karat=poolsFor(value)[0];next.finding="";}
      if(key==="purpose"&&["Finding Issue","Finding Return"].includes(value)) next.direction=value==="Finding Issue"?"Stock Out":"Stock In";
      return next;
    });
  }
  function fail(msg){setPostingError(msg);setMessage("");}
  function queue(rpc,args,lines,title,successText){
    if(pending){fail("A previous request needs verification. Retry that same request before creating a new entry.");return;}
    setPostingError("");setMessage("");setConfirm({rpc,args,lines,title,successText});
  }
  function confirmConversion(){
    if(!conversionEnabled||busy||!data) return;
    if(!conversionValid) return fail("Enter valid issued Fine Gold, actual Alloy and actual produced weight. Check available stock and ensure output does not exceed input.");
    queue("post_metal_conversion_v2",{
      p_material:conversion.material,p_target_kt:conversion.karat,
      p_fine_issued:fine,p_alloy_issued:alloy,p_actual_output:actual
    },[
      ["995 Fine Gold out",format(fine)+" g"],
      ["Alloy "+alloyPool+" out",format(alloy)+" g"],
      [conversion.karat+" "+conversion.material+" in",format(actual)+" g"],
      ["Expected output",format(expected)+" g"],
      ["Actual minus expected",format(actual-expected)+" g"],
      ["Input minus output",format(fine+alloy-actual)+" g"]
    ],"Confirm metal conversion","Conversion saved");
  }
  function stockItem(){
    if(isFinding) return findingOptions.find(i=>i.id===stock.finding)||null;
    if(stock.material==="Gold") return stock.karat==="24KT"?master("Gold","Gold Fine"):master("Gold","Desired Karat Gold");
    if(stock.material==="Cadmium") return master("Metal","Cadmium");
    if(stock.material==="Alloy") return master("Metal","Alloy");
    return master("Stone","Stones");
  }
  function confirmStock(){
    if(!manualEnabled||busy||!data) return;
    const w=decimal(stock.weight),item=stockItem();
    if(!item||!(w>0)) return fail("Select a valid active material and enter a positive weight (up to three decimal places).");
    if(isFinding&&(stock.karat==="24KT"||!["Gold","Cadmium"].includes(stock.material))) return fail("Choose the desired karat for the selected finding.");
    if(isFinding&&((stock.purpose==="Finding Issue"&&stock.direction!=="Stock Out")||(stock.purpose==="Finding Return"&&stock.direction!=="Stock In"))) return fail("Finding issue must be Stock Out and return must be Stock In.");
    if(stock.direction==="Stock Out"&&w>available(stock.material,stock.karat)) return fail("Insufficient stock in the selected pool.");
    const kt=stock.material==="Stones"?"Stone":stock.material==="Alloy"&&stock.karat===SHARED_ALLOY?"14KT":stock.karat;
    const remarks=[stock.remarks.trim(),stock.party.trim()?"Party: "+stock.party.trim().replace(/\s+/g," "):""].filter(Boolean).join("\n");
    queue("post_inventory_manual_v2",{p_action:"CREATE",p_payload:{
      inventory_item_id:item.id,kt,transaction_type:stock.direction,purpose:stock.purpose,
      weight:w,quantity:0,reference_no:stock.reference.trim()||null,remarks:remarks||null
    }},[
      ["Material / Pool",stock.material+" · "+stock.karat],
      ["Item",item.item_name],
      [stock.direction,format(w)+" g"],
      ["Purpose",stock.purpose],
      ["Reference",stock.reference||"—"]
    ],"Confirm stock entry","Stock entry saved");
  }

  function startEdit(row){
    if(!manualEnabled||busy||pending) return;
    const raw=data?.manualMap.get(row.id);
    if(!raw) return fail("Only verified manual entries can be corrected.");
    setEdit({id:row.id,created:raw.created_at,updated:raw.updated_at??null,itemId:raw.inventory_item_id,kt:raw.kt??"",direction:raw.transaction_type,purpose:raw.purpose??"Other",weight:String(raw.weight??0),initialWeight:String(raw.weight??0),quantity:String(raw.quantity??0),reference:raw.reference_no??"",remarks:raw.remarks??"",reason:""});
    setPostingError("");
  }
  function confirmEdit(){
    if(!edit||!manualEnabled||!edit.reason.trim()) return fail("Enter a correction reason.");
    const w=edit.weight===edit.initialWeight?Number(edit.initialWeight):decimal(edit.weight);
    const q=Number(edit.quantity);
    if(!Number.isFinite(w)||w<0||!Number.isFinite(q)||q<0||(w===0&&q===0)||!edit.itemId||!edit.kt) return fail("Enter valid correction fields.");
    queue("post_inventory_manual_v2",{p_action:"UPDATE",p_payload:{
      transaction_id:edit.id,expected_updated_at:edit.updated,reason:edit.reason.trim(),
      inventory_item_id:edit.itemId,kt:edit.kt,transaction_type:edit.direction,
      purpose:edit.purpose,weight:w,quantity:q,reference_no:edit.reference.trim()||null,
      remarks:edit.remarks.trim()||null
    }},[["Entry",edit.id],["New direction / weight",edit.direction+" · "+format(w)+" g"],["Reason",edit.reason]],"Confirm manual correction","Manual entry updated");
  }
  function startDelete(row){
    if(!manualEnabled||busy||pending) return;
    const raw=data?.manualMap.get(row.id);
    if(!raw) return fail("Only manual entries can be deleted.");
    setEdit({id:row.id,updated:raw.updated_at??null,deleting:true,itemName:row.item_name,weight:String(raw.weight??0),direction:raw.transaction_type,reason:""});
    setPostingError("");
  }
  function confirmDelete(){
    if(!edit?.deleting||!manualEnabled||!edit.reason.trim()) return fail("Enter a deletion reason.");
    queue("post_inventory_manual_v2",{p_action:"DELETE",p_payload:{
      transaction_id:edit.id,expected_updated_at:edit.updated,reason:edit.reason.trim()
    }},[["Item",edit.itemName],["Entry",edit.direction+" · "+format(edit.weight)+" g"],["Reason",edit.reason],["Audit","Original row retained in the correction audit"]],"Confirm manual deletion","Manual entry deleted");
  }

  function remember(job){
    setPending(job);
    try{
      if(user?.id) {
        const key=pendingStorageKey(user.id);
        if(job)sessionStorage.setItem(key,JSON.stringify(job));else sessionStorage.removeItem(key);
      }
    }catch{}
  }
  async function send(job){
    if(submitLock.current||!user?.id||!job) return;
    submitLock.current=true;setBusy(true);setPostingError("");setMessage("");
    remember(job);
    try{
      const {data:result,error}=await supabase.rpc(job.rpc,{...job.args,p_request_id:job.requestId});
      if(error){
        // SQLSTATE proves the database rejected the transaction. Network /
        // gateway errors can be ambiguous; retain the identical request ID.
        const code=String(error.code||"");
        const rejected=/^[0-9A-Z]{5}$/.test(code)&&!code.startsWith("08")&&!code.startsWith("57")&&!code.startsWith("58");
        if(rejected) remember(null);
        throw error;
      }
      if(result?.success!==true) throw new Error("Posting outcome not confirmed. Retry the same pending request.");
      remember(null);setConfirm(null);setEdit(null);
      if(job.rpc==="post_metal_conversion_v2")setConversion(initialConversion());
      else if(job.args?.p_action==="CREATE")setStock(initialStock());
      setMessage((job.successText||"Entry saved")+(result.already_posted?" (already saved; no duplicate).":"."));
      await load();
    }catch(e){fail(errorMessage(e));setConfirm(null);}
    finally{submitLock.current=false;setBusy(false);}
  }
  function sendConfirm(){
    if(!confirm||busy||pending)return;
    try{
      if(!globalThis.crypto?.randomUUID)throw new Error("Secure browser context required for a unique posting request.");
      send({...confirm,requestId:globalThis.crypto.randomUUID()});
    }catch(e){fail(errorMessage(e));}
  }

  const filtered=useMemo(()=>{
    const f=filters;
    const match=(v,filter)=>!filter||(filter===UNLINKED?!v:String(v??"")===filter);
    const q=f.query.trim().toLowerCase();
    let out=rows.filter(r=>{
      const day=dateKey(r.created_at);
      return match(r.material,f.material)&&match(r.inventory_item_id,f.item)&&match(r.pool,f.pool)&&match(r.transaction_type,f.direction)&&match(r.purpose,f.purpose)&&match(r.casting_batch_id,f.batch)&&match(r.partyFilter,f.party)&&match(r.source,f.source)&&(!f.from||(day&&day>=f.from))&&(!f.to||(day&&day<=f.to))&&(!q||[r.item_name,r.material,r.pool,r.kt,r.purpose,r.reference_no,r.batch_no,r.partyLabel,r.order_no,r.remarks].join(" ").toLowerCase().includes(q));
    });
    if(sort==="newest")out=out.slice().reverse();
    return out;
  },[rows,filters,sort]);
  const pageCount=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));
  const currentPage=Math.min(page,pageCount), visibleRows=filtered.slice((currentPage-1)*PAGE_SIZE,currentPage*PAGE_SIZE);
  function changeFilter(k,v){setFilters(old=>({...old,[k]:v,...(k==="material"?{item:"",pool:""}:{})}));setPage(1);}
  function resetFilters(){setFilters(EMPTY_FILTERS);setSort("oldest");setPage(1);}
  const itemChoices=optionsBy(rows.filter(r=>!filters.material||r.material===filters.material),"inventory_item_id","item_name");
  const partyChoices=optionsBy(rows,"partyFilter","partyLabel","Unlinked party");
  const batchChoices=optionsBy(rows,"casting_batch_id","batch_no","Unlinked batch");
  const currentEnabled=tab==="conversion"?conversionEnabled:manualEnabled;

  if(authLoading||!user) return <main style={{colorScheme:"light"}} className="min-h-screen bg-slate-50 p-6 text-slate-900">Loading inventory...</main>;
  return <main style={{colorScheme:"light"}} className="min-h-screen bg-[#F4F7F6] pb-24 text-slate-900">
    <div className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-8">
      <div><p className="text-xs font-extrabold tracking-widest text-emerald-800">ANNVI GOLD · FACTORY</p><h1 className="mt-1 text-2xl font-extrabold leading-tight text-slate-900 md:text-3xl">Factory Inventory</h1><p className="mt-1 text-sm text-slate-600">Current stock, metal conversion and entries.</p></div>
      <div className="flex flex-wrap gap-2"><Link href="/factory" className={secondary}>← Factory</Link><button type="button" className={secondary} disabled={loading||busy} onClick={load}>{loading?"Refreshing…":"Refresh"}</button></div>
    </div></div>
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 md:px-8 md:py-7">
      {loading&&<div role="status" className="rounded-xl border border-emerald-200 bg-white px-4 py-3 font-semibold text-emerald-900">Loading live inventory…</div>}
      {loadError&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900"><b>Inventory could not be verified.</b><p className="mt-1 text-sm">{loadError}</p><button className={secondary+" mt-3"} onClick={load} disabled={loading}>Retry</button></div>}
      {message&&<div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 font-semibold text-emerald-900">{message}</div>}
      {postingError&&<div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 font-semibold text-red-900">{postingError}</div>}
      {pending&&<div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950"><p className="font-bold">Pending posting confirmation</p><p className="mt-1 text-sm">Retry the same request ID to confirm the result. Do not enter the same transaction again manually.</p><button className={secondary+" mt-3"} disabled={busy} onClick={()=>send(pending)}>{busy?"Checking…":"Retry same request"}</button></div>}
      {data&&<>
        {(!manualEnabled||!conversionEnabled)&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"><div><b>V2 rollout · Live stock, posting restricted</b><p className="mt-1">Review balances and calculations. Wait for activation before recording stock.</p></div></div>}
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <section className={card}><SectionHead title="Gold & Cadmium" action={<span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900">Weight in grams</span>}/>
            <table className="w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600"><tr><th className="px-4 py-3">Karat</th><th className="px-4 py-3 text-right">Gold (g)</th><th className="px-4 py-3 text-right">Cadmium (g)</th></tr></thead>
              <tbody className="divide-y divide-slate-200">{KARATS.map(k=><tr key={k}><td className="px-4 py-3"><span className="rounded-md bg-slate-100 px-2 py-1 font-bold text-slate-800">{k==="24KT"?"24KT · 995":k}</span></td><td className={"px-4 py-3 text-right text-lg font-bold tabular-nums "+(available("Gold",k)<0?"text-red-700":"text-emerald-900")}>{format(available("Gold",k))}</td><td className={"px-4 py-3 text-right font-bold tabular-nums "+(available("Cadmium",k)<0?"text-red-700":"text-slate-800")}>{k==="24KT"?"—":format(available("Cadmium",k))}</td></tr>)}</tbody></table>
          </section>
          <section className={card}><SectionHead title="Alloy & Stones"/><div className="space-y-3 p-4 md:p-5">{ALLOYS.map(k=><div key={k} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"><div><b className="text-slate-900">Alloy · {k}</b><p className="mt-1 text-xs text-slate-600">{k===SHARED_ALLOY?"Shared stock pool":"Dedicated stock pool"}</p></div><b className={"text-lg tabular-nums "+(available("Alloy",k)<0?"text-red-700":"text-emerald-900")}>{format(available("Alloy",k))} <span className="text-sm">g</span></b></div>)}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4"><div><b className="text-emerald-950">Stones</b><p className="mt-1 text-xs text-slate-600">Single common stock · recorded weight</p></div><b className="text-xl tabular-nums text-emerald-900">{format(available("Stones","Common"))} g</b></div>
          </div></section>
        </div>
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-extrabold text-slate-900">Create entry</h2><div className="flex rounded-xl border border-slate-200 bg-white p-1">{[["conversion","Metal Conversion"],["stock","Stock In / Out"]].map(([v,label])=><button key={v} type="button" onClick={()=>{setTab(v);setPostingError("");}} className={"rounded-lg px-3 py-2.5 text-sm font-bold "+(tab===v?"bg-emerald-800 text-white":"text-slate-700 hover:bg-slate-100")}>{label}</button>)}</div></div>
          {tab==="conversion"?<div className={card}>
            <div className="grid divide-y divide-slate-200 md:grid-cols-2 md:divide-x md:divide-y-0">
              <section><SideHead>↗ Issued</SideHead><div className="space-y-4 p-4 md:p-5">
                <Readout label="995 Fine Gold available" value={available("Gold","24KT")}/>
                <Input label="995 Fine Gold issued (g)" type="number" value={conversion.fine} onChange={v=>changeConversion("fine",v)} placeholder="0.000"/>
                <Select label="Make material" value={conversion.material} onChange={v=>changeConversion("material",v)} options={selectOptions(["Gold","Cadmium"])}/>
                <Select label="Desired karat" value={conversion.karat} onChange={v=>changeConversion("karat",v)} options={selectOptions(TARGETS)}/>
                <Input label="Actual Alloy used (g)" type="number" value={conversion.alloy} onChange={v=>changeConversion("alloy",v)} hint={"Pool: "+alloyPool+" · Available "+format(available("Alloy",alloyPool))+" g"}/>
              </div></section>
              <section><SideHead received>↙ Produced</SideHead><div className="space-y-4 p-4 md:p-5">
                <Readout label="Expected metal" value={expected} hint={(rate*100).toLocaleString("en-IN",{maximumFractionDigits:3})+"% target purity · 995 Fine Gold basis"}/>
                <Readout label="Expected Alloy" value={expectedAlloy}/>
                <button type="button" className={secondary+" w-full"} disabled={expected===null} onClick={()=>setConversion(o=>({...o,actual:round3(expected).toFixed(3),alloy:round3(expectedAlloy).toFixed(3)}))}>Use expected values</button>
                <Input label="Actual produced weight (g)" type="number" value={conversion.actual} onChange={v=>changeConversion("actual",v)} placeholder="0.000"/>
                <div className="divide-y divide-emerald-200 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <Line label="995 Fine Gold out" value={Number.isFinite(fine)?"−"+format(fine)+" g":"—"}/>
                  <Line label={"Alloy "+alloyPool+" out"} value={Number.isFinite(alloy)?"−"+format(alloy)+" g":"—"}/>
                  <Line label={conversion.karat+" "+conversion.material+" stock in"} value={Number.isFinite(actual)?"+"+format(actual)+" g":"—"} emphasis/>
                  <Line label="Actual vs expected" value={Number.isFinite(actual)&&expected!==null?format(actual-expected)+" g":"—"}/>
                  <Line label="Input minus output" value={[fine,alloy,actual].every(Number.isFinite)?format(fine+alloy-actual)+" g":"—"}/>
                </div>
              </div></section>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 p-4 md:px-5"><p className="text-sm text-slate-600">{conversionEnabled?"All linked stock movements save together.":"Preview only until conversion is enabled."}</p><button type="button" className={primary} disabled={!conversionEnabled||!conversionValid||loading||busy||!!pending} onClick={confirmConversion}>Save conversion</button></div>
          </div>:<div className={card}>
            <div className="grid divide-y divide-slate-200 md:grid-cols-2 md:divide-x md:divide-y-0">
              <section><SideHead>Stock entry</SideHead><div className="space-y-4 p-4 md:p-5">
                <Select label="Material" value={stock.material} onChange={v=>changeStock("material",v)} options={selectOptions(MATERIALS)}/>
                <Select label="Karat / Stock pool" value={stock.karat} onChange={v=>changeStock("karat",v)} options={selectOptions(poolsFor(stock.material))} hint={"Available "+format(available(stock.material,stock.karat))+" g"}/>
                <Select label="Transaction" value={stock.direction} onChange={v=>changeStock("direction",v)} options={selectOptions(DIRECTIONS)}/>
                <Input label="Weight (g)" value={stock.weight} onChange={v=>changeStock("weight",v)} type="number" placeholder="0.000"/>
              </div></section>
              <section><SideHead received>Entry details</SideHead><div className="space-y-4 p-4 md:p-5">
                <Select label="Purpose" value={stock.purpose} onChange={v=>changeStock("purpose",v)} options={selectOptions(PURPOSES)}/>
                {isFinding&&<Select label="Finding name" value={stock.finding} onChange={v=>changeStock("finding",v)} options={findingOptions.map(i=>({value:i.id,label:i.item_name}))} all="Select finding" hint="Name is retained; the respective Gold or Cadmium pool is used."/>}
                <Input label="Reference / Batch No." value={stock.reference} onChange={v=>changeStock("reference",v)} placeholder="Optional"/>
                <Input label="Party name" value={stock.party} onChange={v=>changeStock("party",v)} hint="Optional manual note; linked production parties are shown from the existing history."/>
                <Label label="Remarks"><textarea className={field} rows={2} value={stock.remarks} onChange={e=>changeStock("remarks",e.target.value)} placeholder="Optional"/></Label>
              </div></section>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 p-4 md:px-5"><p className="text-sm text-slate-600">{currentEnabled?"Stock is validated on the server.":"Preview only until manual posting is enabled."}</p><button type="button" className={primary} disabled={!manualEnabled||!(decimal(stock.weight)>0)||loading||busy||!!pending} onClick={confirmStock}>Save stock entry</button></div>
          </div>}
        </section>
        <section className={card}>
          <SectionHead title="Transaction History" action={<span className="text-sm font-semibold text-slate-600">{filtered.length} of {rows.length} entries</span>}/>
          <div className="space-y-3 border-b border-slate-200 p-4 md:p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Select label="Material" value={filters.material} onChange={v=>changeFilter("material",v)} options={selectOptions(MATERIALS)} all="All materials"/>
              <Select label="Item / Finding" value={filters.item} onChange={v=>changeFilter("item",v)} options={itemChoices} all="All items"/>
              <Select label="Karat / Pool" value={filters.pool} onChange={v=>changeFilter("pool",v)} options={selectOptions(unique(rows.filter(r=>!filters.material||r.material===filters.material).map(r=>r.pool)))} all="All pools"/>
              <Select label="Transaction" value={filters.direction} onChange={v=>changeFilter("direction",v)} options={selectOptions(DIRECTIONS)} all="All transactions"/>
              <Select label="Casting batch" value={filters.batch} onChange={v=>changeFilter("batch",v)} options={batchChoices} all="All batches"/>
              <Select label="Party" value={filters.party} onChange={v=>changeFilter("party",v)} options={partyChoices} all="All parties"/>
              <Select label="Purpose" value={filters.purpose} onChange={v=>changeFilter("purpose",v)} options={selectOptions(unique(rows.map(r=>r.purpose)))} all="All purposes"/>
              <Select label="Source" value={filters.source} onChange={v=>changeFilter("source",v)} options={selectOptions(unique(rows.map(r=>r.source)))} all="All sources"/>
              <Input label="From date" type="date" value={filters.from} onChange={v=>changeFilter("from",v)}/>
              <Input label="To date" type="date" value={filters.to} onChange={v=>changeFilter("to",v)}/>
              <Input label="Search" value={filters.query} onChange={v=>changeFilter("query",v)} placeholder="Item, batch, party…"/>
              <Select label="Sort" value={sort} onChange={v=>{setSort(v);setPage(1);}} options={[{value:"oldest",label:"Oldest first"},{value:"newest",label:"Newest first"}]}/>
            </div>
            <div className="flex flex-wrap items-center gap-2"><button type="button" className={secondary} onClick={resetFilters}>Reset filters</button><button type="button" className={secondary} disabled={loading||busy} onClick={load}>Refresh</button><span className="text-xs text-slate-600">All historical entries · India time</span></div>
          </div>
          {!visibleRows.length?<Empty>No matching transactions.</Empty>:<div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600"><tr>{["Date / Material","Transaction / Weight","Item / Purpose","Batch / Party","Remarks","Actions"].map(x=><th key={x} className="px-4 py-3">{x}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-200">{visibleRows.map(r=><tr key={r.id} className="align-top hover:bg-slate-50">
              <td className="px-4 py-3"><div className="text-xs text-slate-600">{fmtDate(r.created_at)}</div><b className="mt-1 block text-slate-900">{r.material} · {r.pool}</b>{r.kt&&r.kt!==r.pool&&<div className="text-xs text-slate-600">Original KT: {r.kt}</div>}</td>
              <td className="px-4 py-3"><b className={"block text-base tabular-nums "+(r.transaction_type==="Stock Out"?"text-red-700":"text-emerald-800")}>{r.transaction_type==="Stock Out"?"−":"+"}{format(r.weight)} g</b><span className="text-xs text-slate-600">{r.transaction_type}</span>{Number(r.quantity||0)!==0&&<div className="text-xs text-slate-600">Legacy qty: {r.quantity}</div>}</td>
              <td className="px-4 py-3"><b className="text-slate-900">{r.item_name}</b><p className="mt-1 text-xs text-slate-600">{r.purpose||"—"}</p></td>
              <td className="px-4 py-3"><b className="break-words text-slate-900">{r.batch_no||r.reference_no||"—"}</b><p className="mt-1 text-xs text-slate-600">{r.partyLabel||"—"}{r.order_no?" · "+r.order_no:""}</p></td>
              <td className="max-w-[240px] whitespace-pre-wrap break-words px-4 py-3 text-xs text-slate-600">{r.remarks||"—"}</td>
              <td className="px-4 py-3">{r.manual?<div className="flex flex-wrap gap-2"><button type="button" className="rounded-lg border border-emerald-700 px-3 py-2 font-semibold text-emerald-900 disabled:opacity-40" disabled={!manualEnabled||busy||loading||!!pending} onClick={()=>startEdit(r)}>Edit</button><button type="button" className={danger} disabled={!manualEnabled||busy||loading||!!pending} onClick={()=>startDelete(r)}>Delete</button></div>:<span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">Protected</span>}</td>
            </tr>)}</tbody></table></div>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4"><button className={secondary} disabled={currentPage<=1} onClick={()=>setPage(v=>Math.max(1,v-1))}>Previous</button><span className="text-sm font-medium text-slate-600">Page {currentPage} of {pageCount}</span><button className={secondary} disabled={currentPage>=pageCount} onClick={()=>setPage(v=>v+1)}>Next</button></div>
        </section>
      </>}
    </div>
    {edit&&!confirm&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-label={edit.deleting?"Delete manual entry":"Edit manual entry"}><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl text-slate-900">
      <SectionHead title={edit.deleting?"Delete manual entry":"Edit manual entry"}/><div className="space-y-3 p-4 md:p-5">
        {postingError&&<p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{postingError}</p>}
        {edit.deleting?<p className="text-sm text-slate-700">Delete {edit.itemName} · {edit.direction} · {format(edit.weight)} g? The original record will remain in the correction audit.</p>:<div className="grid gap-3 sm:grid-cols-2">
          <Select label="Item" value={edit.itemId} onChange={v=>setEdit(o=>({...o,itemId:v}))} options={allItems.map(i=>({value:i.id,label:i.item_name}))}/>
          <Select label="Karat (original entry)" value={edit.kt} onChange={v=>setEdit(o=>({...o,kt:v}))} options={selectOptions(unique([...KARATS,"Stone",edit.kt]))}/>
          <Select label="Transaction" value={edit.direction} onChange={v=>setEdit(o=>({...o,direction:v}))} options={selectOptions(DIRECTIONS)}/>
          <Select label="Purpose" value={edit.purpose} onChange={v=>setEdit(o=>({...o,purpose:v}))} options={selectOptions(unique([...PURPOSES,edit.purpose]))}/>
          <Input label="Weight (g)" type="number" value={edit.weight} onChange={v=>setEdit(o=>({...o,weight:v}))}/>
          <Input label="Legacy quantity" type="number" value={edit.quantity} onChange={v=>setEdit(o=>({...o,quantity:v}))}/>
          <Input label="Reference" value={edit.reference} onChange={v=>setEdit(o=>({...o,reference:v}))}/>
          <Input label="Remarks" value={edit.remarks} onChange={v=>setEdit(o=>({...o,remarks:v}))}/>
        </div>}
        <Label label="Correction reason (required)"><textarea className={field} rows={2} value={edit.reason} onChange={e=>setEdit(o=>({...o,reason:e.target.value}))}/></Label>
      </div><div className="flex justify-end gap-2 border-t border-slate-200 p-4"><button type="button" className={secondary} onClick={()=>{setEdit(null);setPostingError("");}} disabled={busy}>Cancel</button><button type="button" className={edit.deleting?danger:primary} disabled={!edit.reason.trim()||busy||!manualEnabled||!!pending} onClick={edit.deleting?confirmDelete:confirmEdit}>{edit.deleting?"Delete":"Save changes"}</button></div>
    </div></div>}
    {confirm&&<div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-label={confirm.title}><div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl"><SectionHead title={confirm.title}/><div className="divide-y divide-slate-200 p-4 md:p-5">{confirm.lines.map(([k,v])=><Line key={k} label={k} value={v}/>)}</div><div className="flex justify-end gap-2 border-t border-slate-200 p-4"><button type="button" className={secondary} disabled={busy} onClick={()=>setConfirm(null)}>Cancel</button><button type="button" className={primary} disabled={busy||!!pending} onClick={sendConfirm}>{busy?"Saving…":"Confirm"}</button></div></div></div>}
    <MobileBottomNav/>
  </main>;
}
