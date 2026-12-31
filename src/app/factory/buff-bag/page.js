"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabaseClient";
import { useRequireAuth } from "../../../lib/useRequireAuth";
import { grams,pct,bagState,bagTotals,checkRecovery,sourceOf,matches,fmtDate } from "./buffBagModel.mjs";
import "./buffBag.css";

const PAGE=12, LINE_PAGE=20;
const emptyDraft={actual:"",date:"",remarks:"",confirmed:false};
const msg=e=>e?.message||String(e||"Unknown error");
const cols="id,buff_bag_id,party_name,batch_no,kt,loss_weight,expected_fine_gold,recovery_status,remarks,created_at,pre_polish_result_id";

function Badge({state}){return <span className={"bb-badge "+({"Pending":"warn","Review":"warn","Legacy":"warn","Recovered":"good","Active":"good"}[state]||"")}>{state==="Pending"?"Awaiting recovery":state==="Legacy"?"Legacy – verify":state}</span>}
function Metric({label,value,sub}){return <div className="bb-metric"><span>{label}</span><strong>{value}</strong>{sub&&<small>{sub}</small>}</div>}
function Section({title,sub,action,children}){return <section className="bb-card"><div className="bb-section-head"><div><h2>{title}</h2>{sub&&<small>{sub}</small>}</div>{action}</div>{children}</section>}
function Field({label,children}){return <label className="bb-field"><span>{label}</span>{children}</label>}

function LossRecords({bag,refreshKey}) {
 const [rows,setRows]=useState([]),[page,setPage]=useState(1),[count,setCount]=useState(0),[busy,setBusy]=useState(true),[error,setError]=useState("");
 useEffect(()=>{setPage(1)},[bag?.id]);
 useEffect(()=>{
  if(!bag?.id){setRows([]);setCount(0);setBusy(false);setError("");return;}
  let live=true; setBusy(true);setError("");setRows([]);
  (async()=>{try{
   const {data,count:c,error:e}=await supabase.from("buff_loss_records").select(cols,{count:"exact"}).eq("buff_bag_id",bag.id)
    .order("created_at",{ascending:false}).order("id",{ascending:false}).range((page-1)*LINE_PAGE,page*LINE_PAGE-1);
   if(e)throw e;if(live){setRows(data||[]);setCount(c||0);}
  }catch(e){if(live)setError(msg(e));}finally{if(live)setBusy(false);}})();
  return()=>{live=false};
 },[bag?.id,page,refreshKey]);
 return <Section title="Party & batch tracking" sub={bag?bag.bag_no+" · "+(bag.record_count||0)+" linked loss entries":"Select a bag to view the linked records"}
  action={bag&&<span className="bb-inline-total">Expected fine: <b>{grams(bag.expected_fine_gold)} g</b></span>}>
  {error&&<div className="bb-alert error" role="alert">{error}</div>}
  <div className="bb-table-wrap"><table><thead><tr>{["Party / batch","Process","Karat","Buff loss (g)","Expected fine (g)","Status","Remarks"].map(x=><th key={x}>{x}</th>)}</tr></thead>
  <tbody>{!bag||busy||error||!rows.length?<tr><td colSpan={7} className="bb-empty">{!bag?"No bag selected":busy?"Loading linked records…":error?"Unable to load records.": "No buff loss records linked to this bag."}</td></tr>:rows.map(r=><tr key={r.id}><td><b>{r.party_name||"—"}</b><small>{r.batch_no||"—"}</small></td><td>{sourceOf(r)}</td><td>{r.kt||"—"}</td><td className="bb-num">{grams(r.loss_weight)}</td><td className="bb-num"><b>{grams(r.expected_fine_gold)}</b></td><td>{r.recovery_status==="Recovered"?"Recovered (bag)":r.recovery_status||"—"}</td><td className="bb-remarks">{r.remarks||"—"}</td></tr>)}</tbody></table></div>
  <div className="bb-foot"><span>{count?((page-1)*LINE_PAGE+1)+"–"+Math.min(page*LINE_PAGE,count)+" of "+count:"0 records"}</span><div><button disabled={busy||page<=1} onClick={()=>setPage(p=>p-1)}>Previous</button><button disabled={busy||page*LINE_PAGE>=count} onClick={()=>setPage(p=>p+1)}>Next</button></div></div>
  <p className="bb-note">Fine gold returned is measured at bag level. No individual party recovery is estimated.</p>
 </Section>;
}

export default function BuffBagPage(){
 const {user,loading:authLoading}=useRequireAuth();
 const [snapshot,setSnapshot]=useState(null),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(""),[notice,setNotice]=useState(null);
 const [refreshKey,setRefreshKey]=useState(0),[bagNo,setBagNo]=useState(""),[selected,setSelected]=useState(null),[recoveryId,setRecoveryId]=useState(null),[draft,setDraft]=useState(emptyDraft);
 const [filter,setFilter]=useState("All"),[query,setQuery]=useState(""),[page,setPage]=useState(1);
 const [busy,setBusy]=useState(false),[pending,setPending]=useState(null);
 const requestLock=useRef(false),loadSequence=useRef(0),formRef=useRef(null),detailsRef=useRef(null);
 const bags=snapshot?.bags||[];
 const totals=useMemo(()=>bagTotals(bags),[snapshot]);
 const active=totals.active.length===1?totals.active[0]:null;
 const bag=bags.find(b=>b.id===selected)||active||null;
 const target=bags.find(b=>b.id===recoveryId)||null;
 const ready=!!snapshot&&!loading&&!loadError&&totals.active.length<=1&&!busy&&!pending;
 const error=checkRecovery(target,draft,snapshot?.today);
 const filtered=useMemo(()=>bags.filter(b=>b.status!=="Active"&&matches(b,query,filter)),[snapshot,query,filter]);
 const pages=Math.max(1,Math.ceil(filtered.length/PAGE)), currentPage=Math.min(page,pages);
 async function refresh(){
  const seq=++loadSequence.current;setLoading(true);setLoadError("");
  try{
   const {data,error:e}=await supabase.rpc("annvi_buff_bag_snapshot_v1");
   if(e)throw e;if(!data||!Array.isArray(data.bags)||!data.today)throw new Error("Unexpected bag service response.");
   if(seq!==loadSequence.current)return false;
   setSnapshot(data);setRefreshKey(k=>k+1);return true;
  }catch(e){if(seq===loadSequence.current)setLoadError(msg(e));return false;}
  finally{if(seq===loadSequence.current)setLoading(false);}
 }
 useEffect(()=>{if(!authLoading&&user?.id)refresh();return()=>{loadSequence.current++}},[authLoading,user?.id]);
 function startRecovery(b){
  setRecoveryId(b.id);setSelected(b.id);setDraft({...emptyDraft,date:snapshot.today});
  setTimeout(()=>formRef.current?.scrollIntoView({behavior:"smooth",block:"start"}),50);
 }
 function showBag(b){setSelected(b.id);setTimeout(()=>detailsRef.current?.scrollIntoView({behavior:"smooth",block:"start"}),50);}
 function update(key,value){setDraft(d=>({...d,[key]:value}));}
 async function submit(req){
  if(requestLock.current)return;
  requestLock.current=true;setBusy(true);setPending(req);setNotice(null);
  try{
   const {data,error:e}=await supabase.rpc("annvi_post_buff_bag_v1",{p_request_id:req.id,p_action:req.action,p_payload:req.payload});
   if(e)throw e;
   if(data?.success!==true)throw new Error("No confirmed response; refresh or retry this request.");
   setPending(null);setSelected(data.bag_id);
   if(req.action==="INSTALL")setBagNo("");
   if(req.action==="RECOVER"){setRecoveryId(null);setDraft(emptyDraft);}
   setNotice({kind:"ok",text:req.action==="RECOVER"?data.bag_no+" finalized. "+(Number(data.recovered_fine_gold)>0?grams(data.recovered_fine_gold)+" g credited to 24KT Gold Fine.":"Zero recovery recorded; no stock credit.") : req.action==="INSTALL"?data.bag_no+" installed."+(data.replaced_bag_id?" Previous bag removed and awaiting recovery.":""):data.bag_no+" removed. Ready for final recovery later."});
   await refresh();
  }catch(e){setNotice({kind:"error",text:msg(e)+" · No confirmed result. Refresh or retry the same request."});}
  finally{requestLock.current=false;setBusy(false);}
 }
 function action(kind,payload){if(!ready||requestLock.current)return;submit({id:crypto.randomUUID(),action:kind,payload});}
 function install(e){
  e.preventDefault();const n=bagNo.trim();if(!n||n.length>64||!ready)return;
  if(active&&!window.confirm("Remove "+active.bag_no+" and install "+n+"? Existing losses stay linked to the old bag."))return;
  action("INSTALL",{bag_no:n,active_bag_id:active?.id||null});
 }
 function remove(){if(active&&ready&&window.confirm("Remove "+active.bag_no+"? Install a new bag before recording further buff losses."))action("REMOVE",{active_bag_id:active.id});}
 function recover(e){
  e.preventDefault();if(!ready||error||!target)return;
  if(!window.confirm("Finalize "+target.bag_no+" and credit "+grams(draft.actual)+" g to Gold Fine (24KT)? This cannot be posted a second time."))return;
  action("RECOVER",{bag_id:target.id,expected_fine_gold:target.expected_fine_gold,recovered_fine_gold:draft.actual,recovery_date:draft.date,remarks:draft.remarks.trim(),confirmed:true});
 }
 if(authLoading||!user?.id)return <main className="bb-page">Checking login…</main>;
 const diff=target&&draft.actual!==""&&Number.isFinite(Number(draft.actual))?Number(draft.actual)-Number(target.expected_fine_gold):null;
 return <main className="bb-page">
  <header className="bb-header"><div><h1>Buff Bag Recovery</h1><p>Track buff loss, replace bags and receive recovered fine gold into inventory.</p></div><div className="bb-actions"><button disabled={loading||busy} onClick={refresh}>Refresh</button><Link className="bb-button" href="/factory">Manufacturing</Link></div></header>
  {loadError&&<div className="bb-alert error" role="alert">Bag service unavailable: {loadError}. Posting is disabled.</div>}
  {notice&&<div className={"bb-alert "+notice.kind} role={notice.kind==="error"?"alert":"status"}>{notice.text}</div>}
  {pending&&<div className="bb-alert warn"><div><b>Pending result</b><p>Verify the latest records or retry the same request. Retrying uses the original request ID.</p></div><div className="bb-actions"><button disabled={busy} onClick={()=>submit(pending)}>Retry same request</button><button disabled={busy||loading} onClick={async()=>{if(await refresh()){setPending(null);setNotice({kind:"ok",text:"Refreshed. Review the latest bag status before another action."});}}}>Refresh &amp; review</button></div></div>}
  {snapshot?.unlinked_pending>0&&<div className="bb-alert warn">{snapshot.unlinked_pending} pending loss records are not linked to any bag. Review separately; they are not included in recovery.</div>}
  {totals.active.length>1&&<div className="bb-alert error">Multiple active bags found. All actions are disabled pending supervisor review.</div>}
  <div className="bb-stats bb-card">
   <Metric label="Current bag" value={loading&&!snapshot?"…":active?.bag_no||"None"} sub={active?"Installed "+fmtDate(active.installed_date):"Ready to install"}/>
   <Metric label="Active expected fine" value={active?grams(active.expected_fine_gold)+" g":snapshot?"0.000 g":"—"}/>
   <Metric label="Pending recovery" value={snapshot?totals.pending.length+" bags":"—"} sub={snapshot?grams(totals.expected)+" g expected":null}/>
   <Metric label="Recovered fine (posted)" value={snapshot?grams(totals.actual)+" g":"—"} sub={snapshot?totals.recovered.length+" finalized bags":null}/>
   <Metric label="24KT Gold Fine stock" value={snapshot?grams(snapshot.fine_stock)+" g":"—"}/>
  </div>
  <div className="bb-grid">
   <Section title="Active buff bag" action={<Badge state={active?"Active":"Not installed"}/>}>
    <div className="bb-section-body">
     {active?<><div className="bb-active"><div><small>Bag number</small><h3>{active.bag_no}</h3><p>Installed {fmtDate(active.installed_date)}</p></div><div><small>Expected fine</small><strong>{grams(active.expected_fine_gold)} g</strong><p>{active.record_count||0} linked records</p></div></div><div className="bb-actions"><button onClick={()=>showBag(active)}>View linked records</button><button className="danger" disabled={!ready} onClick={remove}>Remove current bag</button></div></>:<div className="bb-alert warn">No active bag installed. Install a bag before production records buff loss.</div>}
     <form className="bb-install" onSubmit={install}><Field label={active?"Replacement bag number":"New bag number"}><input placeholder="e.g. BAG-001" value={bagNo} onChange={e=>setBagNo(e.target.value)} maxLength={64} disabled={!ready}/></Field><button className="primary" disabled={!ready||!bagNo.trim()} type="submit">{active?"Replace bag":"+ Install new bag"}</button></form>
     <p className="bb-note">Replacement removes the old bag and installs the new bag together. Removed bags retain their linked losses.</p>
    </div>
   </Section>
   <div ref={formRef} className="bb-anchor"><Section title="Final recovery entry" sub="Only after recovered fine gold is physically received">
    <div className="bb-section-body">
     <Field label="Removed bag"><select value={target?.id||""} disabled={!ready} onChange={e=>{const b=bags.find(x=>x.id===e.target.value);if(b)startRecovery(b);else{setRecoveryId(null);setDraft(emptyDraft)}}}><option value="">Select awaiting recovery</option>{totals.pending.map(b=><option key={b.id} value={b.id}>{b.bag_no} · {grams(b.expected_fine_gold)} g expected</option>)}</select></Field>
     {!target?<div className="bb-empty-box">{totals.pending.length?"Choose a bag to enter its final recovery.":"No removed bags awaiting recovery."}</div>:<>
      <div className="bb-recovery-stats"><Metric label="Expected fine" value={grams(target.expected_fine_gold)+" g"}/><Metric label="Recovery %" value={draft.actual!==""&&Number.isFinite(Number(draft.actual))?pct(draft.actual,target.expected_fine_gold):"—"}/><Metric label="Variance (actual − expected)" value={diff===null?"—":(diff>=0?"+":"")+grams(diff)+" g"}/></div>
      <form onSubmit={recover} className="bb-recover-form">
       <div className="bb-fields"><Field label="Actual recovered fine gold (g)"><input inputMode="decimal" value={draft.actual} onChange={e=>update("actual",e.target.value)} placeholder="0.000" disabled={!ready}/></Field><Field label="Received date"><input type="date" value={draft.date} min={target.removed_date} max={snapshot.today} onChange={e=>update("date",e.target.value)} disabled={!ready}/></Field></div>
       <Field label="Remarks"><textarea rows={2} maxLength={500} value={draft.remarks} onChange={e=>update("remarks",e.target.value)} placeholder="Refiner reference / reason for variance" disabled={!ready}/></Field>
       <label className="bb-check"><input type="checkbox" checked={draft.confirmed} onChange={e=>update("confirmed",e.target.checked)} disabled={!ready}/><span>Confirmed physical receipt. Post actual fine gold to Gold Fine (24KT) stock and finalize this bag once.</span></label>
       {error&&<p className="bb-note" aria-live="polite">{error}</p>}
       <button className="primary bb-wide-button" disabled={!ready||!!error} type="submit">Save final recovery &amp; credit stock</button>
      </form></>}
    </div>
   </Section></div>
  </div>
  <div ref={detailsRef} className="bb-anchor"><LossRecords key={bag?.id||"none"} bag={bag} refreshKey={refreshKey}/></div>
  <Section title="Removed bag history" sub="Pending, completed and legacy bags" action={<span className="bb-inline-total">{filtered.length} bags</span>}>
   <div className="bb-filters"><Field label="Find bag"><input value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} placeholder="Bag number"/></Field><Field label="Status"><select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}>{["All","Pending","Recovered","Legacy","Review"].map(x=><option key={x}>{x}</option>)}</select></Field></div>
   <div className="bb-table-wrap"><table><thead><tr>{["Bag / status","Installed","Removed","Expected (g)","Recovered (g)","Recovery %","Received date / operator","Stock posting","Action"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
    {!filtered.length?<tr><td className="bb-empty" colSpan={9}>{loading?"Loading…":"No matching removed bags."}</td></tr>:filtered.slice((currentPage-1)*PAGE,currentPage*PAGE).map(b=>{
     const state=bagState(b);return <tr key={b.id}><td><b>{b.bag_no}</b><small><Badge state={state}/></small></td><td>{fmtDate(b.installed_date)}</td><td>{fmtDate(b.removed_date)}</td><td className="bb-num">{grams(b.expected_fine_gold)}</td><td className="bb-num">{["Recovered","Legacy"].includes(state)?grams(b.recovered_fine_gold):"—"}</td><td>{["Recovered","Legacy"].includes(state)?pct(b.recovered_fine_gold,b.expected_fine_gold):"—"}</td><td>{fmtDate(b.recovery_date)}<small>{b.operator_name||""}</small>{b.remarks&&<small className="bb-remarks">{b.remarks}</small>}</td><td>{b.inventory_transaction_id?<span title={b.inventory_transaction_id} className="bb-stock-ok">24KT credited</span>:state==="Recovered"?"Zero · no credit":state==="Legacy"?"Not verified":"—"}</td><td><div className="bb-actions"><button onClick={()=>showBag(b)}>View</button>{state==="Pending"&&<button className="primary" onClick={()=>startRecovery(b)} disabled={!ready}>Recover</button>}</div></td></tr>
    })}
   </tbody></table></div>
   <div className="bb-foot"><span>{filtered.length?((currentPage-1)*PAGE+1)+"–"+Math.min(currentPage*PAGE,filtered.length)+" of "+filtered.length:"0 bags"}</span><div><button disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}>Previous</button><button disabled={currentPage>=pages} onClick={()=>setPage(currentPage+1)}>Next</button></div></div>
  </Section>
 </main>;
}
