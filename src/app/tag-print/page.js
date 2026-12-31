"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {supabase} from "../../lib/supabaseClient";
import {useRequireAuth} from "../../lib/useRequireAuth";
import {KARATS,TABLE,COLS,STATUS,fmtG,fmtR,msg,newTagId,newDraft,validate,scaleReading,printerStatus,resultOf,dateLowerBound,historyDate,safeSearch,executeDirectPrint} from "./directTagModel.mjs";
import "./directTagPrint.css";

const SCALE="http://localhost:5056/weight", PRINT="http://localhost:5055", PAGE_SIZE=12;
const blank={brand:"Annvi Gold",karat:"18KT",gross:"",less:"0.000",stone:"0",tagId:"",source:"MANUAL"};
const ensure=r=>{if(r.error)throw r.error;return r.data};
async function fetchJson(url,options={},timeout=1800){
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),timeout);
 try{
  const r=await fetch(url,{...options,signal:controller.signal,cache:"no-store"});
  const data=await r.json();
  return {httpStatus:r.status,data};
 } finally{clearTimeout(timer)}
}
async function readScale(){
 const started=Date.now();
 const {httpStatus,data}=await fetchJson(SCALE,{},1500);
 return httpStatus===200?scaleReading(data,started,Date.now()):null;
}
async function readPrinter(){
 const {httpStatus,data}=await fetchJson(PRINT+"/health",{},1500);
 return httpStatus===200?printerStatus(data):null;
}
function Badge({children,tone=""}){return <span className={"dt-badge "+tone}>{children}</span>}
function Field({label,id,children,wide=false}){return <div className={"dt-field"+(wide?" dt-wide":"")}><label htmlFor={id}>{label}</label>{children}</div>}
function Unit({unit,children}){return <div className="dt-unit">{children}<span>{unit}</span></div>}
function LabelPreview({draft,calc}){
 const gw=calc.gw===null?"0.000":fmtG(calc.gw/1000), lw=calc.lw===null?"—":fmtG(calc.lw/1000), sc=calc.sc===null?"—":fmtR(calc.sc/100), nw=calc.nw===null?"—":fmtG(calc.nw/1000);
 return <section className="dt-card">
  <div className="dt-panel-head"><h2>Label preview</h2><span className="dt-muted">100 × 13 mm roll</span></div>
  <div className="dt-panel-body">
   <div className="dt-preview-area">
    <div className="dt-preview-title"><span><b>50 × 13 mm</b> printed face</span><span>Enlarged preview</span></div>
    <div className="dt-label-face">
     <div className="dt-label-left"><div className="dt-qr"><b>QR</b><small>Preview</small></div><div className="dt-label-brand">{draft.brand||"—"}<strong>{draft.karat}</strong></div></div>
     <div className="dt-label-right"><b className="dt-label-id">{draft.tagId||"—"}</b><div className="dt-label-data"><span>GW {gw}</span><span>LW {lw}</span><span>SC ₹{sc}</span><span>NW {nw}</span></div></div>
    </div>
    <div className="dt-roll"><span>50 mm print area</span><span>50 mm tail</span></div>
    <div className="dt-summary">{[["Gross weight",gw+" g"],["Less weight",lw+" g"],["Stone charges","₹ "+sc],["Net weight",nw+" g"]].map(([k,v])=><div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>
   </div><p className="dt-muted dt-note">Illustrative preview. Actual QR and coordinates come from the existing print bridge.</p>
  </div>
 </section>;
}
function History({userId,refreshKey,onReady,historyRef,busy}){
 const [query,setQuery]=useState(""),[period,setPeriod]=useState("all"),[status,setStatus]=useState("all"),[karat,setKarat]=useState("all"),[page,setPage]=useState(1),[refresh,setRefresh]=useState(0);
 const [rows,setRows]=useState([]),[count,setCount]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{setPage(1)},[refreshKey]);
 useEffect(()=>{
  let live=true;
  setLoading(true);setError("");
  const timer=setTimeout(async()=>{
   try{
    let q=supabase.from(TABLE).select(COLS,{count:"exact"}).order("created_at",{ascending:false}).order("id",{ascending:false});
    const s=safeSearch(query);if(s)q=q.ilike("tag_id","%"+s+"%");
    const lower=dateLowerBound(period);if(lower)q=q.gte("created_at",lower);
    if(status!=="all")q=q.eq("status",status);
    if(karat!=="all")q=q.eq("karat",karat);
    const {data,count:total,error:err}=await q.range((page-1)*PAGE_SIZE,page*PAGE_SIZE-1);
    if(err)throw err;
    if(!live)return;
    setRows(data||[]);setCount(total||0);onReady(true);
    if(page>1&&data?.length===0)setPage(Math.max(1,Math.ceil((total||0)/PAGE_SIZE)));
   }catch(e){if(live){setError(msg(e));setRows([]);setCount(0);onReady(false)}}
   finally{if(live)setLoading(false)}
  },180);
  return()=>{live=false;clearTimeout(timer)};
 },[userId,query,period,status,karat,page,refresh,refreshKey,onReady]);
 const change=setter=>e=>{setter(e.target.value);setPage(1)};
 const pages=Math.max(1,Math.ceil(count/PAGE_SIZE));
 return <section className="dt-card dt-history" ref={historyRef}>
  <div className="dt-panel-head"><div><h2>Print history</h2><div className="dt-muted">Direct labels · all active ERP operators</div></div><button type="button" onClick={()=>{setPage(1);setRefresh(v=>v+1)}} disabled={loading||busy}>Refresh</button></div>
  <div className="dt-history-filters">
   <Field label="Find tag ID" id="dt-search"><input id="dt-search" value={query} onChange={change(setQuery)} placeholder="Search tag ID" maxLength={16}/></Field>
   <Field label="Date" id="dt-period"><select id="dt-period" value={period} onChange={change(setPeriod)}><option value="all">All dates</option><option value="today">Today</option><option value="7">Last 7 days</option></select></Field>
   <Field label="Karat" id="dt-filter-karat"><select id="dt-filter-karat" value={karat} onChange={change(setKarat)}><option value="all">All karats</option>{KARATS.map(k=><option key={k}>{k}</option>)}</select></Field>
   <Field label="Status" id="dt-status"><select id="dt-status" value={status} onChange={change(setStatus)}><option value="all">All statuses</option>{Object.entries(STATUS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>
  </div>
  {error?<div className="dt-error dt-history-msg" role="alert">History unavailable: {error}. Printing is disabled until history is available.</div>:null}
  <div className="dt-table-wrap" aria-busy={loading}>
   <table><thead><tr>{["Date / time (IST)","Tag ID / brand","Karat","GW (g)","LW (g)","NW (g)","SC (₹)","Operator / source","Print status"].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{loading?<tr><td colSpan={9} className="dt-empty">Loading print history…</td></tr>:rows.length?rows.map(r=><tr key={r.id}>
     <td>{historyDate(r.created_at)}</td><td><strong>{r.tag_id}</strong><small>{r.brand}</small></td><td>{r.karat}</td>
     <td className="dt-number">{fmtG(r.gross_weight)}</td><td className="dt-number">{fmtG(r.less_weight)}</td><td className="dt-number"><strong>{fmtG(r.net_weight)}</strong></td><td className="dt-number">{fmtR(r.stone_charges)}</td>
     <td>{r.operator_name}<small>{r.weight_source==="SCALE"?"Scale":"Manual"}</small></td>
     <td><Badge tone={r.status==="SENT"?"":r.status==="NOT_SENT"?"off":"warn"}>{STATUS[r.status]||r.status}</Badge>{r.status!=="SENT"?<small className="dt-result-note">{r.result_note||"No outcome recorded. Verify physical printer."}</small>:null}</td>
    </tr>):<tr><td colSpan={9} className="dt-empty">{error?"Unable to load history.":"No matching direct-print records."}</td></tr>}</tbody>
   </table>
  </div>
  <div className="dt-history-foot"><span>{count?((page-1)*PAGE_SIZE+1)+"–"+Math.min(page*PAGE_SIZE,count)+" of "+count+" records":"0 records"}</span><div><button type="button" disabled={page<=1||loading} onClick={()=>setPage(v=>v-1)}>Previous</button><button type="button" disabled={page>=pages||loading} onClick={()=>setPage(v=>v+1)}>Next</button></div></div>
 </section>;
}
export default function DirectTagPrintPage(){
 const {user,loading:authLoading}=useRequireAuth();
 const [draft,setDraft]=useState(blank),[scale,setScale]=useState(null),[printer,setPrinter]=useState(null),[hardwareLoading,setHardwareLoading]=useState(true),[now,setNow]=useState(0);
 const [printing,setPrinting]=useState(false),[capturing,setCapturing]=useState(false),[historyReady,setHistoryReady]=useState(false),[refreshKey,setRefreshKey]=useState(0);
 const [notice,setNotice]=useState(null),[fieldError,setFieldError]=useState(""),[attemptLocked,setAttemptLocked]=useState(false),[pendingSave,setPendingSave]=useState(null);
 const printLock=useRef(false),captureLock=useRef(false),historyRef=useRef(null);
 const calc=useMemo(()=>validate(draft),[draft]);
 useEffect(()=>{if(user?.id)setDraft(old=>old.tagId?old:{...old,tagId:newTagId()});},[user?.id]);
 useEffect(()=>{
  if(authLoading||!user?.id)return;
  let alive=true,st,pt;
  async function scalePoll(){
   try{const value=await readScale();if(alive)setScale(value)}catch{if(alive)setScale(null)}
   finally{if(alive)st=setTimeout(scalePoll,700)}
  }
  async function printerPoll(){
   try{const value=await readPrinter();if(alive)setPrinter(value)}catch{if(alive)setPrinter(null)}
   finally{if(alive){setHardwareLoading(false);pt=setTimeout(printerPoll,1700)}}
  }
  void scalePoll();void printerPoll();const freshness=setInterval(()=>setNow(Date.now()),250);setNow(Date.now());
  return()=>{alive=false;clearTimeout(st);clearTimeout(pt);clearInterval(freshness)};
 },[authLoading,user?.id]);
 const live=scale&&scale.validUntil>now?scale:null;
 const blocked=printing||capturing||attemptLocked;
 const set=(key,value)=>{setDraft(d=>({...d,[key]:value,...(key==="gross"?{source:"MANUAL"}:{})}));setFieldError("")};
 function reset(){
  if(printLock.current||captureLock.current)return;
  if(attemptLocked&&!window.confirm("Previous print outcome needs checking. Confirm you have checked the physical printer and queue before starting a new tag."))return;
  setDraft(newDraft());setAttemptLocked(false);setPendingSave(null);setFieldError("");setNotice(null);
 }
 async function capture(){
  if(printLock.current||captureLock.current||attemptLocked)return;
  captureLock.current=true;setCapturing(true);setFieldError("");
  try{
   const fresh=await readScale();
   if(!fresh||fresh.validUntil<=Date.now()||Number(fresh.weight)<=0)throw Error("No fresh positive scale reading. Check connection or enter gross weight manually.");
   setScale(fresh);setDraft(old=>({...old,gross:fresh.weight,source:"SCALE"}));setNow(Date.now());
  }catch(e){setScale(null);setFieldError(msg(e))}
  finally{captureLock.current=false;setCapturing(false)}
 }
 async function print(e){
  e.preventDefault();if(printLock.current||captureLock.current||attemptLocked)return;
  setFieldError("");setNotice(null);
  if(!calc.record){setFieldError(calc.errors[0]);return}
  if(!historyReady||!printer?.ready){setFieldError("Print bridge and history must both be ready.");return}
  printLock.current=true;setPrinting(true);
  try{
   const result=await executeDirectPrint({
    record:calc.record,
    checkPrinter:async()=>{const current=await readPrinter();setPrinter(current);return current?.ready===true},
    reserve:async record=>ensure(await supabase.from(TABLE).insert(record).select(COLS).single()),
    send:async payload=>{const {httpStatus,data}=await fetchJson(PRINT+"/print",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)},30000);return resultOf(httpStatus,data)},
    finish:async(id,outcome)=>ensure(await supabase.from(TABLE).update(outcome).eq("id",id).eq("status","REQUESTED").select(COLS).single())
   });
   const id=result.row.tag_id;
   if(!result.saved)setPendingSave({row:result.row,outcome:result.outcome});
   if(result.saved&&result.outcome.status==="SENT"){
    setNotice({tone:"success",text:"Tag "+id+" sent to printer and saved to history."});setDraft(newDraft());
   }else if(result.saved&&result.outcome.status==="NOT_SENT"){
    setNotice({tone:"warn",text:"Tag "+id+" was not sent because the bridge was busy. The attempt is in history. Reset for a new Tag ID."});setAttemptLocked(true);
   }else{
    setNotice({tone:"warn",text:result.saved?"Tag "+id+": print outcome unconfirmed. Check physical printer and queue before starting another tag.":"Tag "+id+": "+(result.outcome.status==="SENT"?"bridge accepted the label, but ":"")+"history outcome could not be saved. The original request remains in history. Check printer before starting another tag."});setAttemptLocked(true);
   }
  }catch(e){setFieldError(msg(e))}
  finally{printLock.current=false;setPrinting(false);setRefreshKey(k=>k+1)}
 }
 async function retryHistoryOnly(){
  if(!pendingSave||printLock.current||captureLock.current)return;
  printLock.current=true;setPrinting(true);
  try{
   const {row,outcome}=pendingSave;
   const existing=ensure(await supabase.from(TABLE).select(COLS).eq("id",row.id).single());
   const updated=existing.status==="REQUESTED"?ensure(await supabase.from(TABLE).update(outcome).eq("id",row.id).eq("status","REQUESTED").select(COLS).single()):existing;
   if(updated.status!==outcome.status)throw Error("History has a different recorded outcome; review that record.");
   setPendingSave(null);
   if(updated.status==="SENT"){setNotice({tone:"success",text:"Tag "+row.tag_id+" history outcome saved. No second print was sent."});setAttemptLocked(false);setDraft(newDraft())}
   else{setNotice({tone:"warn",text:"Tag "+row.tag_id+" result saved. No second print was sent. Check the printer before resetting."});}
  }catch(e){setNotice({tone:"warn",text:"History result could not be saved: "+msg(e)+". No second print was sent."})}
  finally{printLock.current=false;setPrinting(false);setRefreshKey(k=>k+1)}
 }
 if(authLoading||!user?.id)return <main className="dt-main"><p>Checking ERP access…</p></main>;
 const input=(key,props={})=><input id={"dt-"+key} value={draft[key]} onChange={e=>set(key,e.target.value)} disabled={blocked} {...props}/>;
 return <main className="dt-main">
  <header className="dt-heading"><div><h1>Direct Tag Print</h1><p>Print a standalone jewellery label without a production order.</p></div><div className="dt-actions"><button type="button" onClick={()=>historyRef.current?.scrollIntoView({behavior:"smooth",block:"start"})}>View history</button><button type="button" onClick={reset} disabled={printing||capturing}>Reset</button></div></header>
  <div className="dt-alert"><strong>Label only.</strong> Direct print records history without creating an inventory item or updating an order.</div>
  {notice?<div className={"dt-notice "+notice.tone} role="status">{notice.text}{pendingSave?<div className="dt-retry"><button type="button" onClick={retryHistoryOnly} disabled={printing}>Save history result only</button></div>:null}</div>:null}
  <section className="dt-card dt-statusbar">
   <div className="dt-scale"><div><div className="dt-scale-title">Live scale <Badge tone={live?"":"off"}>{live?"● Live":scale?"Stale":"No fresh reading"}</Badge></div><div className={"dt-reading"+(live?"":" off")}>{live?live.weight:"—"} <small>g</small></div><span className="dt-muted">{live?(live.port||"Connected")+" · fresh reading":"Manual gross weight available"}</span></div><button type="button" className="dt-primary" onClick={capture} disabled={!live||Number(live.weight)<=0||blocked}>{capturing?"Reading…":"Use scale weight"}</button></div>
   <div className="dt-printer"><div><span className="dt-muted">Print bridge</span><strong>Godex G500</strong><span className="dt-muted">{printer?.share||"Local port 5055"} · Windows share</span></div><Badge tone={printer?.ready?"":printer?.busy?"warn":"off"}>{hardwareLoading?"Checking…":printer?.ready?"● Bridge ready":printer?.busy?"Busy":"Offline"}</Badge></div>
  </section>
  <div className="dt-grid">
   <section className="dt-card"><div className="dt-panel-head"><h2>Tag details</h2><span className="dt-muted">Grams · INR</span></div>
    <form onSubmit={print} noValidate>
     <div className="dt-panel-body"><div className="dt-fields">
      <Field label="Brand *" id="dt-brand">{input("brand",{maxLength:32})}</Field>
      <Field label="Karat *" id="dt-karat"><select id="dt-karat" value={draft.karat} disabled={blocked} onChange={e=>set("karat",e.target.value)}>{KARATS.map(k=><option key={k}>{k}</option>)}</select></Field>
      <Field label="Gross weight *" id="dt-gross"><Unit unit="g">{input("gross",{inputMode:"decimal",placeholder:"0.000",maxLength:12})}</Unit><small className="dt-muted">{draft.source==="SCALE"?"Captured from scale":"Manual entry"}</small></Field>
      <Field label="Less weight" id="dt-less"><Unit unit="g">{input("less",{inputMode:"decimal",maxLength:12})}</Unit></Field>
      <Field label="Stone charges" id="dt-stone"><Unit unit="₹">{input("stone",{inputMode:"decimal",maxLength:13})}</Unit></Field>
      <Field label="Net weight · auto" id="dt-net"><div id="dt-net" className={"dt-net"+(calc.nw===null&&draft.gross?" bad":"")}><strong>{calc.nw===null?(draft.gross?"—":"0.000"):fmtG(calc.nw/1000)} g</strong><span>Gross − Less</span></div></Field>
      <Field label="Tag ID *" id="dt-tagId" wide><div className="dt-idline">{input("tagId",{maxLength:16,autoComplete:"off"})}<button type="button" disabled={blocked} onClick={()=>set("tagId",newTagId())}>New ID</button></div></Field>
     </div>
     {fieldError?<div className="dt-error" role="alert">{fieldError}</div>:draft.gross&&calc.errors.length?<div className="dt-error">{calc.errors[0]}</div>:null}
     <p className="dt-muted dt-note">{!historyReady?"Waiting for print history connection.":attemptLocked?"Check the previous print before resetting.":"History is saved before sending the label. A bridge acknowledgement is not proof of physical printing."}</p>
     </div>
     <div className="dt-buttons"><button type="button" onClick={reset} disabled={printing||capturing}>Reset form</button><button type="submit" className="dt-primary" disabled={blocked||!printer?.ready||!historyReady||!calc.record}>{printing?"Sending tag…":"Print tag"}</button></div>
    </form>
   </section>
   <LabelPreview draft={draft} calc={calc}/>
  </div>
  <History userId={user.id} refreshKey={refreshKey} onReady={setHistoryReady} historyRef={historyRef} busy={printing}/>
 </main>;
}
