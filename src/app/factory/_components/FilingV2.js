"use client";
import {createElement as h,useState,useEffect,useCallback,useRef} from "react";
import Link from "next/link";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";

const KTS=["9KT","14KT","18KT","20KT","22KT"];
const ROOT="/factory/filing-v2/dashboard";
const ui={
 main:"min-h-screen bg-[#f1f5f3] px-3 pb-24 pt-5 text-[#172d2b] md:px-6 [color-scheme:light]",
 card:"overflow-hidden rounded-xl border border-[#d9e4df] bg-white text-[#172d2b] shadow-sm",
 body:"space-y-4 p-4 md:p-5",
 head:"flex items-center justify-between gap-2 border-b border-[#d9e4df] px-4 py-3.5 text-lg font-bold",
 input:"min-h-12 w-full min-w-0 rounded-lg border border-[#becdc6] bg-white px-3 py-2.5 text-base font-semibold text-[#172d2b] placeholder:text-[#64756d] focus:outline-none focus:ring-2 focus:ring-[#78ad97] disabled:bg-[#eef2ef] disabled:text-[#53645c]",
 primary:"inline-flex min-h-11 items-center justify-center rounded-lg bg-[#17634e] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#10503e] disabled:cursor-not-allowed disabled:bg-[#d4ddd8] disabled:text-[#53645c]",
 secondary:"inline-flex min-h-11 items-center justify-center rounded-lg border border-[#bdcec5] bg-white px-4 py-2.5 text-sm font-bold text-[#224c3b] hover:bg-[#edf5ef] disabled:opacity-50",
 danger:"inline-flex min-h-11 items-center justify-center rounded-lg border border-red-300 bg-white px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50",
 calc:"rounded-lg border border-[#d3e3d9] bg-[#eff6f0] p-3 text-[#184d3c]",
 subtle:"text-xs leading-relaxed text-[#506660]",
 error:"rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800",
 notice:"rounded-lg border border-[#e8d5a0] bg-[#fff8e5] px-4 py-3 text-sm text-[#6d511b]",
 badge:"rounded-md bg-[#e3f1e8] px-2.5 py-1 text-sm font-bold text-[#17634e]"
};
const e=(tag,c,...children)=>h(tag,{className:c},...children);
const box=(c,...children)=>e("div",c,...children);
const txt=(c,t)=>e("p",c,t);
const n=v=>Number(v??0);
const present=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v));
const fmt=v=>present(v)?Number(v).toFixed(3):"—";
const grams=v=>fmt(v)+" g";
const count=v=>present(v)?String(Number(v)):"—";
const unique=xs=>[...new Set(xs.filter(Boolean))];
const err=x=>x?.message||"Could not load Filing data. Refresh and try again.";
const button=(t,fn,style="secondary",disabled=false,extra={})=>h("button",{type:"button",className:ui[style],onClick:fn,disabled,...extra},t);
const link=(t,href,style="secondary")=>h(Link,{href,className:ui[style]},t);
const href=sample=>ROOT+(sample?"?sample=1":"");
const field=(label,control,hint)=>e("label","block min-w-0",e("span","mb-2 block text-sm font-bold",label),control,hint?txt("mt-1 "+ui.subtle,hint):null);
const input=(value,change,props={})=>h("input",{className:ui.input,value:value??"",onChange:x=>change(x.target.value),...props});
const select=(value,change,options,placeholder,disabled=false)=>h("select",{className:ui.input,value,onChange:x=>change(x.target.value),disabled},placeholder?h("option",{value:""},placeholder):null,...options.map(o=>h("option",{key:o.value,value:o.value},o.label)));
const opts=xs=>xs.map(x=>({value:x,label:x}));
const weight=(label,v,change,unit="g",hint="",disabled=false,placeholder)=>field(label,box("relative",input(v,change,{type:"number",min:0,step:unit==="pcs"?"1":".001",inputMode:unit==="pcs"?"numeric":"decimal",className:ui.input+" pr-14 tabular-nums",placeholder:placeholder??(unit==="pcs"?"0":"0.000"),disabled}),e("span","pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-[#526466]",unit)),hint);
const mini=(l,v)=>box("min-w-0 rounded-lg border border-[#e0e9e3] bg-[#f6f9f6] p-3",txt(ui.subtle,l),e("strong","mt-1 block break-words text-lg tabular-nums",v));
const readout=(l,v,unit="g",hint="")=>box("",box("mb-2 flex justify-between text-sm font-bold",e("span","",l),e("span",ui.subtle,"Auto")),box(ui.calc+" text-xl font-extrabold tabular-nums",v+" ",e("small","text-sm font-normal",unit)),hint?txt("mt-1 "+ui.subtle,hint):null);
const line=(l,v,bold=false)=>box("flex items-center justify-between gap-3 py-2 "+(bold?"border-t border-[#cbded1] font-extrabold":"text-sm"),e("span","",l),e("strong","shrink-0 text-right tabular-nums",v));
const detail=(title,...body)=>e("details",ui.card+" p-4",e("summary","cursor-pointer text-sm font-bold",title),box("mt-3 space-y-3",...body));
const table=(headers,rows)=>box("overflow-x-auto",e("table","w-full min-w-[440px] text-sm",e("thead","text-left text-xs text-[#506660]",e("tr","",...headers.map(t=>e("th","p-2",t)))),e("tbody","",...rows.map((r,i)=>h("tr",{key:i,className:"border-t border-[#e4ebe6]"},...r.map((v,j)=>h("td",{key:j,className:"p-2 align-middle"},v)))))));
function unwrap(r){if(r.error)throw r.error;return r.data}
async function all(make){const out=[];for(let start=0;;start+=200){const a=unwrap(await make().range(start,start+199))||[];out.push(...a);if(a.length<200)return out}}
const names=["Baby pech","Chaki post pech","Tar for pech and kadi","Gold daane","Gold patti","Tops pech","Pendant Loop","Miracle Plates","Chain and Brac locks","Cadium for soldering"];
const isQty=x=>present(x)&&/^\d+$/.test(String(x))&&Number.isSafeInteger(n(x))&&n(x)>=0;
const isWt=x=>present(x)&&/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(String(x))&&Number.isSafeInteger(Math.round(n(x)*1000))&&n(x)>=0;
const mg=x=>Math.round(n(x)*1000);
const blank=x=>x===null||x===undefined||x==="";
const numberText=x=>blank(x)?"":String(x);
const optionalQty=x=>blank(x)||isQty(x);
const optionalWt=x=>blank(x)||isWt(x);
const pool=name=>String(name).trim().toLowerCase()==="cadium for soldering"?"Cadmium":"Gold";
const customer=b=>unique((b.casting_batch_items||[]).map(i=>i.orders?.customer_name)).join(", ")||"—";
const orderNo=b=>unique((b.casting_batch_items||[]).map(i=>i.orders?.order_no)).join(", ")||"—";
const stockAt=(s,material,kt)=>{const v=s.find(x=>x.material===material&&x.karat===kt)?.balance_grams;return present(v)?n(v):null};
const newId=()=>globalThis.crypto.randomUUID();
const newRow=()=>({id:newId(),finding_item_id:"",issued_weight:"",received_weight:"",issued_qty:"",received_qty:"",remarks:"",postedIssue:0,postedReturn:0});
const blankForm=()=>({issued_by:"",karigar_name:"",received_pieces:"",received_weight:"",ghis_weight:"",broken_pieces:"0",rejected_weight:"0",repair_pieces:"0",remarks:"",findings:[]});
const fields=["issued_by","karigar_name","received_pieces","received_weight","ghis_weight","broken_pieces","rejected_weight","repair_pieces","remarks"];
const pendingMembers=c=>Array.isArray(c?.baseline?.members)?c.baseline.members:[];
const pendingFor=(clubs,b)=>clubs.find(c=>pendingMembers(c).some(m=>String(m.id)===String(b.id)));
const clubRef=c=>c?.baseline?.batch_no||"—";
const clubMeasures=c=>c?.measurement||{};
// Request IDs must survive a reload or an ambiguous network response.
// Filing and Club reconciliation share the same per-user pending request.
const pendingKey=id=>"annvi-filing-v2-pending:"+id;
const allowedRpc=new Set(["post_filing_v2","reconcile_magnet_club_v3"]);
function isDefinitive(error){
 const code=String(error?.code||"");
 return /^[0-9A-Z]{5}$/.test(code)&&!["08","57","58","XX"].some(x=>code.startsWith(x));
}
function validJob(job){
 return !!job&&allowedRpc.has(job.rpc)&&typeof job.args?.p_request_id==="string"&&
 /^[0-9a-f-]{36}$/i.test(job.args.p_request_id)&&(job.rpc==="post_filing_v2"
   ? ["DRAFT","FINDINGS","COMPLETE"].includes(job.args.p_action)&&!!job.args.p_batch_id&&!!job.args.p_payload
   : Array.isArray(job.args.p_members)&&job.args.p_members.length>0);
}
function readPending(id){
 const raw=window.localStorage.getItem(pendingKey(id));
 if(!raw)return null;
 const job=JSON.parse(raw);if(!validJob(job))throw Error("Pending request data is invalid. Contact supervisor before posting.");
 return job;
}
function usePosting(userId,sample){
 const [pending,setPending]=useState(null),[ready,setReady]=useState(false),
  [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[result,setResult]=useState(null);
 const lock=useRef(false);
 useEffect(()=>{
  if(sample){setReady(true);setPending(null);return}
  function sync(){try{setPending(readPending(userId));setReady(true)}catch(x){setReady(false);setError(err(x))}}
  sync();const listener=e=>{if(e.key===pendingKey(userId)||e.key===null)sync()};
  window.addEventListener("storage",listener);return()=>window.removeEventListener("storage",listener);
 },[userId,sample]);
 async function send(job,onSaved,isRetry){
  if(sample||lock.current||!ready||!validJob(job))return;
  lock.current=true;setBusy(true);setMessage("");setError("");setResult(null);
  let stored=false,confirmed=false;
  try{
   const existing=readPending(userId);
   if(existing&&(existing.rpc!==job.rpc||JSON.stringify(existing.args)!==JSON.stringify(job.args))){setPending(existing);throw Error("Resolve the previous pending request first.")}
   if(!existing&&isRetry)throw Error("Pending request already cleared. Refresh and check the saved result.");
   window.localStorage.setItem(pendingKey(userId),JSON.stringify(job));stored=true;setPending(job);
   const response=await supabase.rpc(job.rpc,job.args);
   if(response.error){
    if(isDefinitive(response.error)&&!/request ID already used|pending request belongs/i.test(response.error.message||"")){
     // SQL rejected the request. The transaction was rolled back.
     if(JSON.stringify(readPending(userId))===JSON.stringify(job))window.localStorage.removeItem(pendingKey(userId));
     setPending(null);stored=false;
    }
    throw response.error;
   }
   const data=response.data;
   if(data?.success!==true)throw Error("Posting outcome not confirmed. Retry the same request ID.");
   confirmed=true;
   if(JSON.stringify(readPending(userId))===JSON.stringify(job))window.localStorage.removeItem(pendingKey(userId));
   setPending(null);stored=false;setResult(data);
   setMessage((job.rpc==="reconcile_magnet_club_v3"?"Club reconciled · Individual batches ready for Filing":data.action==="COMPLETE"?"Filing complete · Ready for Pre Polish":data.action==="FINDINGS"?"Findings saved · Stock updated only for new weight":"Filing draft saved")+(data.already_posted||data.already_reconciled?" (already saved; no duplicate)":""));
   try{await onSaved?.(data)}catch(x){setError("Saved successfully. Refresh the page: "+err(x))}
  }catch(x){
   setError(confirmed?"Saved successfully; pending request could not be cleared. Retry the same request or contact supervisor.":stored?err(x)+" · Retry the same request to verify the outcome.":err(x));
  }finally{lock.current=false;setBusy(false)}
 }
 function submit(rpc,args,onSaved){
  if(sample||!ready||busy||pending||lock.current)return;
  try{
   // Club reconciliation uses the ORIGINAL Magnet run request ID, not a new UUID.
   const id=rpc==="reconcile_magnet_club_v3"?args.p_request_id:globalThis.crypto?.randomUUID?.();
   if(!id)throw Error("Secure browser context and valid request ID required.");
   return send({rpc,args:{...args,p_request_id:id}},onSaved,false)
  }catch(x){setError(err(x))}
 }
 function retry(onSaved){if(pending)return send(pending,onSaved,true)}
 return {pending,ready,busy,message,error,result,submit,retry};
}
function PostingStatus({post,onSaved}){
 return box("space-y-2",post.message?txt(ui.calc+" text-sm font-semibold",post.message):null,
 post.error?txt(ui.error,post.error):null,
 post.pending?box("rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950",
  e("strong","","Pending posting confirmation"),txt("mt-1","Do not enter the same transaction again. Retry the same request."),
  button(post.busy?"Checking…":"Retry same request",()=>post.retry(onSaved),"secondary",post.busy||!post.ready)):null);
}


const filingEnabled=gate=>gate?.filing_v2_enabled===true&&gate?.desired_gold_master_active===true;
const clubEnabled=gate=>filingEnabled(gate)&&gate?.magnet_v3_enabled===true&&gate?.magnet_filing_reconcile_enabled===true;
const postingLocked=post=>!post.ready||post.busy||!!post.pending;
function clubPayload(c,batches,measures){
 const check=clubCheck(c,batches,measures);if(check.error)throw Error(check.error);
 if(!c.request_id)throw Error("Missing Magnet run reference.");
 return {p_request_id:c.request_id,p_members:pendingMembers(c).map(r=>({casting_batch_id:r.id,pieces:n(measures[r.id].pieces),received_weight:n(measures[r.id].weight)}))};
}
function filingPayload(b,ctx,d,a,masters){
 if(!ctx||ctx.batch_id!==b.id||!ctx.handoff_key||!isQty(ctx.revision)||!["DRAFT","FINDINGS","COMPLETE"].includes(a))throw Error("Verified Filing handoff changed. Refresh.");
 const error=a==="DRAFT"?"":a==="COMPLETE"?filingCheck(ctx,d,masters):findingCheck(ctx,d,masters,false).error;
 if(error)throw Error(error);
 if(a==="FINDINGS"&&!d.findings.length)throw Error("No findings to save.");
 return {p_batch_id:b.id,p_action:a,p_payload:pack(ctx,d)};
}

function Shell({sample,refresh,busy,gate,post,children}){
 return e("main",ui.main,box("mx-auto max-w-7xl space-y-4",
  box("flex flex-wrap items-center justify-between gap-3",box("",txt("text-xs font-bold tracking-widest text-[#395c4c]","ANNVI GOLD · FACTORY"),e("h1","mt-1 text-2xl font-extrabold text-[#112725] md:text-3xl","Filing"),txt("mt-1 text-sm text-[#526466]","Filing, assembly and soldering")),
   box("flex flex-wrap gap-2",button("Refresh",refresh,"secondary",busy||post.busy),link("Factory","/factory"))),
  box("flex flex-wrap gap-2 rounded-lg border border-[#d5e2d9] bg-white p-2",link("Magnet V2","/factory/magnet-v2/dashboard"),link("Filing V2",href(sample),"primary")),
  box((sample||!filingEnabled(gate)?ui.notice:ui.calc)+" flex flex-wrap items-center justify-between gap-2",e("strong","",sample?"SAMPLE PREVIEW · Fictional data, local simulation only.":filingEnabled(gate)?"Filing · Live posting":"V2 rollout · Live data, posting restricted. Wait for coordinated activation."),h("a",{className:"font-bold underline",href:href(!sample)},sample?"Return to live data":"Try sample preview")),
  !sample?h(PostingStatus,{post,onSaved:refresh}):null,
  !sample&&post.result?.action==="COMPLETE"?box("flex justify-end",link("Open Pre Polish →","/factory/pre-polish-v2/dashboard?batch="+encodeURIComponent(post.result.casting_batch_id),"primary")):null,
  children),h(MobileBottomNav));
}
function Modal({review,close,onConfirm,sample,enabled,busy,disabled,children}){
 const ref=useRef(null);
 useEffect(()=>{if(review&&!ref.current?.open)ref.current?.showModal();if(!review&&ref.current?.open)ref.current.close()},[review]);
 return h("dialog",{ref,onCancel:x=>{if(busy)x.preventDefault();else close()},onClick:x=>{if(x.target===ref.current&&!busy)close()},className:"m-auto max-h-[85vh] w-[min(94vw,560px)] overflow-auto rounded-2xl border border-[#d2ded6] bg-white p-0 text-[#172d2b] shadow-2xl backdrop:bg-black/45 [color-scheme:light]"},
  review?box("",e("h2","border-b border-[#d9e4df] p-5 text-xl font-bold text-[#112725]",review.title),box("space-y-3 p-5",children,txt(ui.calc+" text-sm font-semibold",sample?"Sample only. Confirm simulates the action locally; no live data changes.":enabled?"Confirm after checking actual measurements.":"Posting disabled until coordinated rollout.")),
  box("flex flex-wrap justify-end gap-2 border-t border-[#d9e4df] bg-white p-4",button("Cancel",close,"secondary",busy),button(busy?"Saving…":review.confirm||"Confirm",onConfirm,"primary",busy||disabled||(!sample&&!enabled)))):null);
}
function sampleData(){
 const mk=(id,no,party,order,kt,pieces,weight,extra={})=>({id,batch_no:no,kt,status:"Filing",current_pieces:pieces,current_weight:weight,source:"Single Magnet",
  casting_batch_items:[{id:id+"-i",category:"Ring",sample_unique_id:"RG-DEMO",die_no:"D-DEMO",selected_quantity:pieces??6,orders:{customer_name:party,order_no:order}}],...extra});
 const a=mk("c1","CB-DEMO-01","Demo Jewels","ORD-DEMO-001","18KT",10,22.2);
 a.casting_batch_items=[{id:"c1-i1",category:"Ring",sample_unique_id:"RG-024",die_no:"D-12",selected_quantity:6,orders:{customer_name:"Demo Jewels",order_no:"ORD-DEMO-001"}},{id:"c1-i2",category:"Pendant",sample_unique_id:"PD-013",die_no:"D-32",selected_quantity:4,orders:{customer_name:"Demo Jewels",order_no:"ORD-DEMO-001"}}];
 a.saved={revision:1,findings:[],draft:{...blankForm(),handoff_key:"SAMPLE:c1",revision:0,received_pieces:"9",received_weight:"21.900",ghis_weight:"0.800",broken_pieces:"1",rejected_weight:"0.300",findings:[{id:"demo-row-1",finding_item_id:"demo-finding-0",issued_weight:"1.200",received_weight:"0.100",issued_qty:"",received_qty:"",remarks:""}]}};
 const c5=mk("c5","CB-DEMO-05","Demo Atelier","ORD-DEMO-005","18KT",null,null,{status:"Filing Reconciliation"}),c6=mk("c6","CB-DEMO-06","Demo Jewels","ORD-DEMO-006","18KT",null,null,{status:"Filing Reconciliation"});
 const batches=[a,c5,c6,mk("c3","CB-DEMO-03","Test Ornaments","ORD-DEMO-003","20KT",8,19.4),mk("c4","CB-DEMO-04","Sample Gold","ORD-DEMO-004","20KT",5,17.9,{source:"Rework",rework_from:"Pre Polish",rework_id:"demo-rework"})];
 const clubs=[{request_id:"demo-m1",magnet_batch_id:"demo-magnet",baseline:{batch_no:"MB-DEMO-01",kt:"18KT",members:[{id:"c5",batch_no:c5.batch_no,kt:"18KT",good:6,received:12,issued:16,prior_credit:3.8},{id:"c6",batch_no:c6.batch_no,kt:"18KT",good:8,received:17.1,issued:22,prior_credit:4.7}]},measurement:{pieces:12,received:25,bad:2,bad_weight:4.1}}];
 const stock=[...KTS.flatMap(kt=>[{material:"Gold",karat:kt,balance_grams:{"18KT":40,"20KT":30,"22KT":.002}[kt]||0},{material:"Cadmium",karat:kt,balance_grams:{"18KT":.587,"20KT":1.129,"22KT":1.656}[kt]||0}])];
 return {batches,clubs,findings:names.map((name,i)=>({id:"demo-finding-"+i,item_name:name,item_type:"Finding",is_active:true})),stock,gate:{filing_v2_enabled:false},handoff:null};
}
async function loadLive(){
 const [batches,clubs,findings,gate]=await Promise.all([
  all(()=>supabase.from("casting_batches").select("*,casting_batch_items(*,orders(order_no,customer_name))").in("status",["Filing","Filing Reconciliation"]).order("created_at",{ascending:false}).order("id")),
  supabase.rpc("get_pending_magnet_clubs_v3").then(unwrap),
  all(()=>supabase.from("inventory_items").select("id,item_name,item_type,is_active").eq("item_type","Finding").eq("is_active",true).order("item_name").order("id")),
  supabase.rpc("get_filing_v2_status").then(unwrap)
 ]);
 if(!Array.isArray(clubs)||!gate||!["filing_v2_enabled","magnet_v3_enabled","magnet_filing_reconcile_enabled","desired_gold_master_active"].every(k=>typeof gate[k]==="boolean"))throw new Error("Filing or Magnet reconciliation backend not installed.");
 return {batches,clubs,findings,gate,stock:[],handoff:null};
}
function sampleContext(b,data){
 const saved=b.saved||{};
 return {batch_id:b.id,batch_no:b.batch_no,kt:b.kt,source:b.source,handoff_key:"SAMPLE:"+b.id,revision:saved.revision||0,
  rework_id:b.rework_id||null,rework_from:b.rework_from||null,issued_pieces:b.current_pieces,issued_weight:b.current_weight,
  findings:saved.findings||[],draft:saved.draft||null,stock:data.stock.filter(s=>s.karat===b.kt)};
}
function checkContext(c,b){
 if(!c||String(c.batch_id)!==String(b.id)||c.kt!==b.kt||!isQty(c.issued_pieces)||!isWt(c.issued_weight)||((n(c.issued_pieces)===0)!==(n(c.issued_weight)===0))||
  !c.handoff_key||!isQty(c.revision)||!Array.isArray(c.findings)||!Array.isArray(c.stock))throw new Error("Verified Filing handoff is incomplete. Refresh and review.");
 if(c.findings.some(r=>!r.id||!r.finding_item_id||!isWt(r.stock_issued_done_weight)||!isWt(r.stock_received_done_weight)||n(r.stock_received_done_weight)>n(r.stock_issued_done_weight)||
  !present(r.issued_weight)||!present(r.received_weight)||n(r.issued_weight)!==n(r.stock_issued_done_weight)||n(r.received_weight)!==n(r.stock_received_done_weight)))throw new Error("Saved finding weights do not reconcile. Supervisor review required.");
 return c;
}
function initialForm(ctx){
 const out=blankForm();
 const d=ctx.draft;
 const matches=d&&d.handoff_key===ctx.handoff_key&&present(d.revision)&&n(d.revision)===n(ctx.revision)-1;
 if(matches)for(const k of fields)if(d[k]!==null&&d[k]!==undefined)out[k]=String(d[k]);
 const rd=matches&&Array.isArray(d.findings)?d.findings:[];
 const safeRow=r=>({id:String(r.id||""),finding_item_id:String(r.finding_item_id||""),issued_weight:numberText(r.issued_weight),received_weight:numberText(r.received_weight),issued_qty:numberText(r.issued_qty),received_qty:numberText(r.received_qty),remarks:numberText(r.remarks),postedIssue:0,postedReturn:0});
 const persisted=ctx.findings.map(r=>{
  const row=safeRow(r),dr=rd.find(x=>String(x.id)===String(r.id)&&String(x.finding_item_id)===String(r.finding_item_id));
  return {...row,...(dr?safeRow(dr):{}),id:row.id,finding_item_id:row.finding_item_id,postedIssue:n(r.stock_issued_done_weight),postedReturn:n(r.stock_received_done_weight),oldName:r.finding_name};
 });
 out.findings=[...persisted,...rd.filter(r=>!persisted.some(p=>String(p.id)===String(r.id))).map(safeRow)];
 return out;
}
function filingTotals(ctx,d){
 const fi=d.findings.reduce((s,r)=>s+mg(r.issued_weight),0),fr=d.findings.reduce((s,r)=>s+mg(r.received_weight),0);
 return {fi:fi/1000,fr:fr/1000,loss:(mg(ctx.issued_weight)+fi-mg(d.received_weight)-fr-mg(d.ghis_weight)-mg(d.rejected_weight))/1000};
}
function findingCheck(ctx,d,masters,complete){
 const issue={Gold:0,Cadmium:0},returned={Gold:0,Cadmium:0};
 if(new Set(d.findings.map(r=>r.id)).size!==d.findings.length)return {error:"Duplicate finding rows. Refresh before reviewing.",issue,returned};
 for(const r of d.findings){
  const m=masters.find(x=>String(x.id)===String(r.finding_item_id));
  if(!m||!r.id||!isWt(r.issued_weight)||n(r.issued_weight)<=0||!(complete?isWt(r.received_weight):optionalWt(r.received_weight))||
    mg(r.received_weight)>mg(r.issued_weight)||mg(r.issued_weight)<mg(r.postedIssue)||mg(r.received_weight)<mg(r.postedReturn)||
    !optionalQty(r.issued_qty)||!optionalQty(r.received_qty)||(!blank(r.issued_qty)&&n(r.received_qty)>n(r.issued_qty)))
    return {error:"Check finding name, issue/return weights and quantities. Posted weights cannot be reduced.",issue,returned};
  const material=pool(m.item_name);issue[material]+=mg(r.issued_weight)-mg(r.postedIssue);returned[material]+=mg(r.received_weight)-mg(r.postedReturn);
 }
 for(const material of ["Gold","Cadmium"]){
  const available=stockAt(ctx.stock,material,ctx.kt);
  if(issue[material]>0&&(available===null||issue[material]/1000>available+1e-9))
   return {error:"Insufficient "+ctx.kt+" "+material+". Required "+grams(issue[material]/1000)+"; available "+grams(available)+".",issue,returned};
 }
 return {error:"",issue,returned};
}
function filingCheck(ctx,d,masters){
 const check=findingCheck(ctx,d,masters,true);if(check.error)return check.error;
 if(!isQty(d.received_pieces)||!isWt(d.received_weight)||!isWt(d.ghis_weight)||!optionalQty(d.broken_pieces)||!optionalWt(d.rejected_weight)||!optionalQty(d.repair_pieces))
  return "Enter received pieces, weight and Ghis. Use 0 if none; weights to 0.001 g.";
 if(n(d.received_pieces)+n(d.broken_pieces)!==n(ctx.issued_pieces)||n(d.repair_pieces)>n(d.received_pieces))return "Received + rejected pieces must match issued pieces. Repair pieces are included in received.";
 if((n(d.received_pieces)===0)!==(n(d.received_weight)===0)||(n(d.broken_pieces)===0)!==(n(d.rejected_weight)===0))return "Received/rejected count and measured weight must agree.";
 if(filingTotals(ctx,d).loss<0)return "Received material exceeds issued weight. Recheck all measurements.";
 return "";
}
function clubCheck(c,batches,measures){
 const ms=pendingMembers(c),m=clubMeasures(c);let countSum=0,weightSum=0,badSum=0,capacity=0;
 if(!ms.length||new Set(ms.map(r=>String(r.id))).size!==ms.length||!isQty(m.pieces)||!isWt(m.received)||!isQty(m.bad)||!isWt(m.bad_weight))return {error:"Verified club measurements are incomplete.",countSum,weightSum};
 for(const r of ms){
  const b=batches.find(x=>String(x.id)===String(r.id)),v=measures[r.id]||{};
  if(!b||b.status!=="Filing Reconciliation"||b.kt!==c.baseline.kt||r.kt!==c.baseline.kt||!isQty(r.good)||!isWt(r.received)||!present(r.issued)||!present(r.prior_credit))return {error:"Club membership or starting quantities need review.",countSum,weightSum};
  if(!isQty(v.pieces)||!isWt(v.weight))return {error:"Measure every casting batch separately; enter whole pieces and actual weight.",countSum,weightSum};
  const p=n(v.pieces),w=n(v.weight),bad=n(r.good)-p;
  if(bad<0||w>n(r.received)+1e-9||((p===0)!==(w===0))||w+n(r.prior_credit)>n(r.issued)+.000500001)return {error:"Invalid actual measurement for "+r.batch_no+".",countSum,weightSum};
  countSum+=p;weightSum+=mg(w);badSum+=bad;
  capacity+=bad>0?Math.max(0,Math.min(n(r.received)-w,n(r.issued)-w-n(r.prior_credit))):0;
 }
 if(countSum!==n(m.pieces)||weightSum!==mg(m.received)||badSum!==n(m.bad))return {error:"Individual totals must match the combined Magnet count and weight.",countSum,weightSum};
 if(capacity+1e-8<n(m.bad_weight))return {error:"Individual weight reductions cannot explain the measured Magnet bad-piece weight. Recheck measurements.",countSum,weightSum};
 return {error:"",countSum,weightSum};
}
function pack(ctx,d){return {...Object.fromEntries(fields.map(k=>[k,d[k]])),handoff_key:ctx.handoff_key,revision:n(ctx.revision),findings:d.findings.map(r=>({id:r.id,finding_item_id:r.finding_item_id,issued_weight:r.issued_weight,received_weight:r.received_weight,issued_qty:r.issued_qty,received_qty:r.received_qty,remarks:r.remarks}))}}
function BatchHeader({b,pieces,source}){
 return box(ui.card+" grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-[#d9e4df]",
  ...[["Batch no.",b.batch_no],["Customer",customer(b)],["Karat",b.kt],["No. of pieces",count(pieces)+" pcs"]].map(([l,v],i)=>box("min-w-0 p-4",txt(ui.subtle,l),e("strong","block break-words text-lg",v),i===1?txt(ui.subtle,orderNo(b)):null,i===3&&source?txt(ui.subtle,source):null)));
}
function ClubForm({c,b,batches,sample,onSample,gate,post,refresh}){
 const [measures,setMeasures]=useState({}),[attempt,setAttempt]=useState(false),[review,setReview]=useState(null);
 const members=pendingMembers(c),m=clubMeasures(c);
 const check=clubCheck(c,batches,measures),allEntered=members.length>0&&members.every(r=>!blank(measures[r.id]?.pieces)&&!blank(measures[r.id]?.weight));
 const countSum=members.reduce((z,r)=>z+n(measures[r.id]?.pieces),0),weightSum=members.reduce((z,r)=>z+mg(measures[r.id]?.weight),0);
 function set(r,k,v){setMeasures(old=>({...old,[r.id]:{...old[r.id],[k]:v}}))}
 const locked=postingLocked(post),enabled=clubEnabled(gate);
 function openReview(){setAttempt(true);if(!locked&&!check.error)setReview({title:"Confirm individual club measurements?",confirm:"Confirm measurements",measures:structuredClone(measures)})}
 function confirm(){
  if(locked||!review||(!sample&&!enabled))return;
  const values=review.measures;
  if(clubCheck(c,batches,values).error)return;
  if(sample){setReview(null);onSample(c,values);return}
  setReview(null);post.submit("reconcile_magnet_club_v3",clubPayload(c,batches,values),refresh);
 }
 return box("space-y-4",h(BatchHeader,{b,pieces:null,source:"Reconciliation pending"}),box(ui.card,
  box(ui.head,e("h2","","Club Magnet reconciliation"),e("span",ui.badge,clubRef(c))),
  box(ui.body,txt(ui.notice,"Measure each casting batch separately. Only the combined received weight and count were recorded in Magnet."),
   box("grid grid-cols-2 gap-2 md:grid-cols-4",mini("Combined pieces from Magnet",count(m.pieces)+" pcs"),mini("Combined weight from Magnet",grams(m.received)),mini("Bad pieces removed",count(m.bad)+" pcs"),mini("Magnet bad-piece weight",grams(m.bad_weight))),
   table(["Casting batch / Customer","Before Magnet","Actual received pieces","Actual received weight (g)"],members.map(r=>{
    const cb=batches.find(x=>String(x.id)===String(r.id));return [box("",e("strong","",r.batch_no),txt(ui.subtle,cb?customer(cb):"Missing batch")),box("",e("strong","",count(r.good)+" pcs"),txt(ui.subtle,grams(r.received))),input(measures[r.id]?.pieces??"",v=>set(r,"pieces",v),{type:"number",min:0,max:r.good,step:"1",inputMode:"numeric",placeholder:"0",disabled:locked,"aria-label":r.batch_no+" actual pieces"}),input(measures[r.id]?.weight??"",v=>set(r,"weight",v),{type:"number",min:0,step:".001",inputMode:"decimal",placeholder:"0.000",disabled:locked,"aria-label":r.batch_no+" actual weight"})];
   })),
   box(ui.calc,line("Total actual pieces",count(countSum)+" / "+count(m.pieces)+" pcs"),line("Total actual weight",grams(weightSum/1000)+" / "+grams(m.received),true)),
   (attempt||allEntered)&&check.error?txt(ui.error,check.error):null,
   button("Confirm individual measurements",openReview,"primary",locked))),
  h(Modal,{review,sample,enabled,busy:post.busy,disabled:locked,close:()=>setReview(null),onConfirm:confirm},
   box("",e("strong","",clubRef(c)+" · "+c.baseline.kt),line("Combined received",count(m.pieces)+" pcs · "+grams(m.received)),
    ...members.map(r=>line(r.batch_no,count(measures[r.id]?.pieces)+" pcs · "+grams(measures[r.id]?.weight))),
    txt(ui.subtle,"No new scrap stock-in. Previously posted Magnet scrap remains unchanged."))));
}
function FilingForm({b,ctx,masters,sample,onSample,gate,post,refresh}){
 const [d,setD]=useState(()=>initialForm(ctx)),[review,setReview]=useState(null),[attempt,setAttempt]=useState(false),[notice,setNotice]=useState("");
 const set=(k,v)=>setD(old=>({...old,[k]:v}));
 const changeRow=(id,k,v)=>setD(old=>({...old,findings:old.findings.map(r=>r.id===id?{...r,[k]:v}:r)}));
 const remove=id=>setD(old=>({...old,findings:old.findings.filter(r=>r.id!==id||r.postedIssue>0||r.postedReturn>0)}));
 function add(){try{const row=newRow();setD(old=>({...old,findings:[...old.findings,row]}));setNotice("")}catch{setNotice("Secure browser context is required to create a finding row. Use localhost or HTTPS.")}}
 const totals=filingTotals(ctx,d),checks=findingCheck(ctx,d,masters,false);
 const doneError=filingCheck(ctx,d,masters),locked=postingLocked(post),enabled=filingEnabled(gate);
 function request(action){
  if(locked)return;
  setNotice("");
  if(action==="FINDINGS"){
   if(!d.findings.length){setNotice("No findings to save.");return}
   if(checks.error){setNotice(checks.error);return}
  }
  if(action==="COMPLETE"){setAttempt(true);if(doneError)return}
  setReview({action,d:structuredClone(d),title:action==="COMPLETE"?"Filing Done?":action==="FINDINGS"?"Save / Edit Findings?":"Save Draft?",confirm:action==="COMPLETE"?"Save & move":action==="FINDINGS"?"Save findings":"Save draft"});
 }
 function confirm(){
  if(!review||locked||(!sample&&!enabled))return;
  const a=review.action,values=review.d;
  try{
   const args=filingPayload(b,ctx,values,a,masters);
   setReview(null);
   if(sample){onSample(b,ctx,values,a);return}
   post.submit("post_filing_v2",args,refresh);
  }catch(x){setNotice(err(x))}
 }
 const find=r=>masters.find(m=>String(m.id)===String(r.finding_item_id));
 const findingName=r=>find(r)?.item_name||r.oldName||"Select finding";
 const optsFor=r=>[...masters.map(m=>({value:String(m.id),label:m.item_name})),...(r.finding_item_id&&!find(r)?[{value:r.finding_item_id,label:(r.oldName||"Unknown finding")+" (inactive)"}]:[])];
 const itemTable=table(["Item","Sample / Die","Tree qty"],(b.casting_batch_items||[]).map(i=>[i.category||"—",(i.sample_unique_id||"—")+" · "+(i.die_no||"—"),i.selected_quantity??"—"]));
 const issuedRows=d.findings.map((r,i)=>{
  const posted=r.postedIssue>0||r.postedReturn>0;
  const m=r.finding_item_id?pool(findingName(r)):null,avail=m?stockAt(ctx.stock,m,ctx.kt):null;
  return h("div",{key:r.id||i,className:"space-y-3 rounded-xl border border-[#d9e4df] bg-[#f8faf8] p-3"},
   box("flex flex-wrap items-center justify-between gap-2",e("strong","text-sm",r.finding_item_id?findingName(r):"Finding"),posted?e("span",ui.badge+" text-xs","Posted "+grams(r.postedIssue)):button("Remove",()=>remove(r.id),"danger")),
   field("Finding",select(r.finding_item_id,v=>changeRow(r.id,"finding_item_id",v),optsFor(r),"Select finding",posted)),
   m?txt(ui.subtle,ctx.kt+" "+m+" available: "+grams(avail)):null,
   weight("Issued weight",r.issued_weight,v=>changeRow(r.id,"issued_weight",v),"g",posted?"Already posted: "+grams(r.postedIssue)+". Only increases will be issued.":""),
   detail("Quantity & remarks",weight("Issued quantity",r.issued_qty,v=>changeRow(r.id,"issued_qty",v),"pcs"),field("Remarks",input(r.remarks,v=>changeRow(r.id,"remarks",v)))));
 });
 const returnRows=d.findings.map((r,i)=>h("div",{key:r.id||i,className:"space-y-3 rounded-xl border border-[#d9e4df] bg-[#f8faf8] p-3"},
  box("flex flex-wrap items-center justify-between gap-2",e("strong","text-sm",findingName(r)),r.finding_item_id?txt(ui.subtle,ctx.kt+" "+pool(findingName(r))):null),
  weight("Return weight",r.received_weight,v=>changeRow(r.id,"received_weight",v),"g",r.postedReturn>0?"Already returned: "+grams(r.postedReturn)+". Only increases will be credited.":""),
  detail("Return quantity",weight("Returned quantity",r.received_qty,v=>changeRow(r.id,"received_qty",v),"pcs"))));
 const issued=box("",box(ui.head+" bg-[#f3f7f4]",e("h2","","↗ Issued")),box(ui.body,
  readout("Total weight",fmt(ctx.issued_weight),"g",ctx.source==="Combined Club Magnet"?"Actual combined output from Magnet":ctx.source==="Reconciled Club Magnet"?"Actual individual weight verified at Filing":ctx.source==="Rework"?"Verified rework handoff":"Automatically from Magnet received weight"),
  readout("Pieces issued",count(ctx.issued_pieces),"pcs"),
  field("Issued by",input(d.issued_by,v=>set("issued_by",v))),
  e("div","border-t border-[#dfe7e2] pt-4 flex flex-wrap items-center justify-between gap-2",e("h3","font-bold","Findings issued"),button("+ Add finding",add,"secondary",locked)),
  ...issuedRows,issuedRows.length?null:txt(ui.subtle,"No findings issued."),
  box(ui.calc,line("Total findings issued",grams(totals.fi),true)),
  button("Save / Edit Findings",()=>request("FINDINGS"),"secondary",locked),txt(ui.subtle,"Posts only unposted issue or return weight.")));
 const received=box("",box(ui.head+" bg-[#e7f3ea]",e("h2","","↙ Received")),box(ui.body,
  weight("Total weight",d.received_weight,v=>set("received_weight",v)),
  weight("Pieces received",d.received_pieces,v=>set("received_pieces",v),"pcs"),
  e("h3","border-t border-[#dfe7e2] pt-4 font-bold","Findings received / returned"),...returnRows,returnRows.length?null:txt(ui.subtle,"No findings to return."),
  box(ui.calc,line("Total findings returned",grams(totals.fr),true)),weight("Ghis weight",d.ghis_weight,v=>set("ghis_weight",v)),
  detail("Broken / rejected pieces, repair & remarks",weight("Broken / rejected pieces",d.broken_pieces,v=>set("broken_pieces",v),"pcs"),weight("Rejected metal weight",d.rejected_weight,v=>set("rejected_weight",v)),weight("Repair pieces (included in received)",d.repair_pieces,v=>set("repair_pieces",v),"pcs"),field("Karigar name",input(d.karigar_name,v=>set("karigar_name",v))),field("Remarks",h("textarea",{className:ui.input,rows:2,value:d.remarks,onChange:x=>set("remarks",x.target.value)}))),
  box(ui.calc,line("Rejected scrap stock in · "+ctx.kt+" Gold",grams(n(d.rejected_weight))),line("Filing loss",isWt(d.received_weight)&&isWt(d.ghis_weight)?grams(totals.loss):"—",true)),
  (attempt||(!blank(d.received_pieces)&&!blank(d.received_weight)&&!blank(d.ghis_weight)))&&doneError?txt(ui.error,doneError):null));
 const confirmBody=review?box("",e("strong","",b.batch_no+" · "+b.kt),
  review.action==="DRAFT"?txt("text-sm","Save the current form as a draft. No new stock movement."):
  box("",...["Gold","Cadmium"].flatMap(m=>[line("New "+b.kt+" "+m+" stock out",grams(checks.issue[m]/1000)),line("New "+b.kt+" "+m+" stock in",grams(checks.returned[m]/1000))]),
   review.action==="COMPLETE"?box("",line("Issued metal",grams(ctx.issued_weight)+" · "+count(ctx.issued_pieces)+" pcs"),line("Received",grams(d.received_weight)+" · "+count(d.received_pieces)+" pcs"),line("Ghis · pending recovery",grams(d.ghis_weight)),line("Rejected scrap to Gold",grams(n(d.rejected_weight))),line("Filing loss",grams(totals.loss),true),txt(ui.subtle,"Move to Pre Polish.")):null)):null;
 return box("space-y-4",h(BatchHeader,{b,pieces:ctx.issued_pieces,source:ctx.source}),
  ctx.source==="Combined Club Magnet"?txt(ui.calc,"Combined club · one count and weight. Continue as a club until Tag Print."):ctx.source==="Reconciled Club Magnet"?txt(ui.calc,"Club reconciled · Actual individual weight and pieces are verified."):ctx.rework_id?txt(ui.notice,"Rework · "+(ctx.rework_from||"Previous process")+" → Filing"):null,
  box("grid grid-cols-2 gap-2",mini(ctx.kt+" Gold available",grams(stockAt(ctx.stock,"Gold",ctx.kt))),mini(ctx.kt+" Cadmium available",grams(stockAt(ctx.stock,"Cadmium",ctx.kt)))),
  h("fieldset",{disabled:locked,className:ui.card+" grid min-w-0 md:grid-cols-2 md:divide-x md:divide-[#d9e4df]"},issued,received),
  notice?txt(ui.error,notice):null,detail("Order items",itemTable),
  box("flex flex-wrap justify-between gap-2",button("Save Draft",()=>request("DRAFT"),"secondary",locked),button("Filing Done · Move to Pre Polish →",()=>request("COMPLETE"),"primary",locked)),
  h(Modal,{review,sample,enabled,busy:post.busy,disabled:locked,close:()=>setReview(null),onConfirm:confirm},confirmBody));
}
function LiveFiling({b,masters,epoch,gate,post,refresh}){
 const [ctx,setCtx]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState("");
 useEffect(()=>{
  let alive=true;setCtx(null);setBusy(true);setError("");
  async function run(){
   try{const c=checkContext(unwrap(await supabase.rpc("get_filing_context_v2",{p_batch_id:b.id})),b);if(alive)setCtx(c)}
   catch(x){if(alive)setError(err(x))}
   finally{if(alive)setBusy(false)}
  }
  run();return()=>{alive=false}
 },[b.id,epoch]);
 if(busy)return box(ui.card+" p-5",txt(ui.subtle,"Verifying individual Filing handoff…"));
 if(error||!ctx)return box("space-y-3",h(BatchHeader,{b,pieces:null}),txt(ui.error,error||"Verified Filing handoff is unavailable."));
 return h(FilingForm,{key:b.id+"|"+ctx.revision,b,ctx,masters,sample:false,gate,post,refresh});
}
function applySampleFiling(data,b,ctx,d,a){
 const actual=data.batches.find(x=>x.id===b.id);
 if(!actual||actual.status!=="Filing")return data;
 const latest=sampleContext(actual,data);
 if(latest.revision!==ctx.revision||latest.handoff_key!==ctx.handoff_key)return data;
 const check=findingCheck(latest,d,data.findings,a==="COMPLETE");
 if(a!=="DRAFT"&&check.error||a==="COMPLETE"&&filingCheck(latest,d,data.findings))return data;
 let stock=data.stock,findings=latest.findings,revision=n(latest.revision)+1;
 if(a!=="DRAFT"){
  stock=stock.map(row=>{
   if(row.karat!==b.kt||!["Gold","Cadmium"].includes(row.material))return row;
   const reject=a==="COMPLETE"&&row.material==="Gold"?mg(d.rejected_weight):0;
   return {...row,balance_grams:(mg(row.balance_grams)-check.issue[row.material]+check.returned[row.material]+reject)/1000};
  });
  findings=d.findings.map(r=>({id:r.id,finding_item_id:r.finding_item_id,finding_name:data.findings.find(m=>m.id===r.finding_item_id)?.item_name,issued_weight:n(r.issued_weight),received_weight:n(r.received_weight),issued_qty:n(r.issued_qty),received_qty:n(r.received_qty),remarks:r.remarks,stock_issued_done_weight:n(r.issued_weight),stock_received_done_weight:n(r.received_weight)}));
 }
 const saved={revision,findings,draft:a==="COMPLETE"?null:pack(latest,d)};
 return {...data,stock,batches:data.batches.map(x=>x.id===b.id?{...x,saved,...(a==="COMPLETE"?{status:"Pre Polish",current_pieces:n(d.received_pieces),current_weight:n(d.received_weight)}:{})}:x),
  handoff:a==="COMPLETE"?{no:b.batch_no,kt:b.kt,pieces:n(d.received_pieces),weight:n(d.received_weight),ghis:n(d.ghis_weight),rejected:n(d.rejected_weight),loss:filingTotals(latest,d).loss}:null};
}
function applySampleClub(data,c,measures){
 const actual=data.clubs.find(x=>x.request_id===c.request_id);
 if(!actual||clubCheck(actual,data.batches,measures).error)return data;
 const ids=new Set(pendingMembers(actual).map(r=>String(r.id)));
 return {...data,batches:data.batches.map(b=>ids.has(String(b.id))?{...b,status:"Filing",source:"Reconciled Club Magnet",current_pieces:n(measures[b.id].pieces),current_weight:n(measures[b.id].weight)}:b),clubs:data.clubs.filter(c=>c.request_id!==actual.request_id)};
}
function Handoff({r,close}){
 return box(ui.card+" p-5 space-y-4",box(ui.calc,e("strong","text-lg","Filing complete · Ready for Pre Polish"),txt("mt-1 text-sm",r.no+" · "+r.kt+" · "+r.pieces+" pcs")),
  box("grid grid-cols-2 gap-2 md:grid-cols-4",mini("Received",grams(r.weight)),mini("Ghis recorded",grams(r.ghis)),mini("Rejected scrap",grams(r.rejected)),mini("Filing loss",grams(r.loss))),
  txt(ui.subtle,"Sample handoff only. Ghis is recorded separately for recovery; rejected metal is credited to "+r.kt+" Gold in this simulation."),
  button("Back to Filing",close,"primary"));
}
function Workspace({data,setData,sample,busy,error,refresh,epoch,post}){
 const [query,setQuery]=useState(""),[kt,setKt]=useState("All"),[active,setActive]=useState(""),init=useRef(false);
 const batches=data?.batches||[],clubs=data?.clubs||[],masters=data?.findings||[];
 const waiting=batches.filter(b=>["Filing","Filing Reconciliation"].includes(b.status));
 const list=waiting.filter(b=>(kt==="All"||b.kt===kt)&&[b.batch_no,customer(b),orderNo(b),clubRef(pendingFor(clubs,b))].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 useEffect(()=>{
  if(busy||!data)return;
  if(!init.current){
   init.current=true;const p=new URLSearchParams(window.location.search),batch=p.get("batch"),club=p.get("club");
   const target=list.find(b=>b.id===batch||b.batch_no===batch||club&&pendingFor(clubs,b)?.request_id===club);
   setActive(target?.id||(batch||club?"":list[0]?.id)||"");
  }else if(active&&!list.some(b=>b.id===active))setActive(sample?list[0]?.id||"":"");
 },[data,busy,query,kt,active]);
 const b=list.find(x=>x.id===active)||null,c=b?pendingFor(clubs,b):null;
 const i=sample&&b&&b.status==="Filing"&&!c?sampleContext(b,data):null;
 const unmatched=clubs.filter(c=>pendingMembers(c).length===0||pendingMembers(c).some(r=>!waiting.some(b=>String(b.id)===String(r.id)&&b.status==="Filing Reconciliation")));
 return h(Shell,{sample,refresh,busy,gate:data?.gate,post},
  error?txt(ui.error,error):null,
  busy?txt(ui.subtle,"Loading Filing queue…"):!error?box("space-y-4",
   box("grid grid-cols-2 gap-2",mini("Batches ready for Filing",waiting.filter(b=>b.status==="Filing").length),mini("Clubs awaiting reconciliation",clubs.length)),
   unmatched.length?txt(ui.error,"Some pending club members are not visible or have changed status. Refresh or request supervisor review; do not infer individual measurements."):null,
   sample&&data?.handoff?h(Handoff,{r:data.handoff,close:()=>setData(old=>({...old,handoff:null}))}):box("space-y-4",
    box(ui.card+" grid gap-3 p-4 md:grid-cols-[1fr_150px_1.5fr]",field("Find batch / party / order",input(query,setQuery,{placeholder:"Search batch / party / order…"})),field("Karat",select(kt,setKt,opts(["All",...KTS]))),
     field("Select batch",select(active,setActive,list.map(x=>({value:x.id,label:x.batch_no+" · "+x.kt+" · "+customer(x)+(x.status==="Filing Reconciliation"?" · Club pending":"")})),"Select batch",!list.length||postingLocked(post)))),
    !b?box(ui.card+" space-y-3 p-5",txt("text-sm text-[#526466]",list.length?"Select a batch.":"No matching batches waiting for Filing."),!sample&&!waiting.length?h("a",{className:ui.secondary,href:href(true)},"Try sample preview"):null):
    c?h(ClubForm,{key:c.request_id+"|"+epoch,c,b,batches,sample,gate:data.gate,post,refresh,onSample:(club,measures)=>{if(sample)setData(old=>applySampleClub(old,club,measures))}}):
    b.status==="Filing Reconciliation"?box("space-y-4",h(BatchHeader,{b,pieces:null}),txt(ui.error,"Verified club data could not be loaded. Individual Filing is blocked until reconciliation.")):
    sample?h(FilingForm,{key:b.id+"|"+i.revision,b,ctx:i,masters,sample:true,gate:data.gate,post,refresh,onSample:(batch,ctx,d,a)=>setData(old=>applySampleFiling(old,batch,ctx,d,a))}):
    h(LiveFiling,{key:b.id+"|"+epoch,b,masters,epoch,gate:data.gate,post,refresh})
   )):null);
}
function Dataset({sample,user}){
 const post=usePosting(user.id,sample);
 const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(true),[epoch,setEpoch]=useState(0),seq=useRef(0);
 const refresh=useCallback(async()=>{
  const run=++seq.current;setBusy(true);setError("");
  try{const result=sample?sampleData():await loadLive();if(run===seq.current){setData(result);setEpoch(x=>x+1)}}
  catch(x){if(run===seq.current){setData(null);setError(err(x))}}
  finally{if(run===seq.current)setBusy(false)}
 },[sample]);
 useEffect(()=>{refresh();return()=>{seq.current++}},[refresh]);
 return h(Workspace,{data,setData,sample,busy,error,refresh,epoch,post});
}
export default function FilingV2(){
 const {user,loading}=useRequireAuth(),[sample,setSample]=useState(null);
 useEffect(()=>{setSample(new URLSearchParams(window.location.search).get("sample")==="1")},[]);
 if(loading||!user||sample===null)return e("main",ui.main,"Checking login…");
 return h(Dataset,{key:user.id+"|"+String(sample),sample,user});
}
