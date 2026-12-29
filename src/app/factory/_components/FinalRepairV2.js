"use client";
import {createElement as h,useState,useEffect,useCallback,useRef} from "react";
import Link from "next/link";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";

const KTS=["9KT","14KT","18KT","20KT","22KT"];
const ROOT="/factory/final-repair-v2/dashboard";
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
const fmt=v=>present(v)?(Math.round((Number(v)+Number.EPSILON)*1000)/1000).toFixed(3):"—";
const grams=v=>fmt(v)+" g";
const count=v=>present(v)?String(Number(v)):"—";
const unique=xs=>[...new Set(xs.filter(Boolean))];
const err=x=>x?.message||"Could not load Final Repair data. Refresh and try again.";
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

const LOSS_TYPES=["Ghis","Buff Loss","Electropolishing Loss","Scrap"];
const APPROVED_SAMPLE_PCT={"9KT":38,"14KT":58.5,"18KT":75.2,"20KT":83.5,"22KT":91.8};
const blank=x=>x===null||x===undefined||x==="";
const isQty=x=>present(x)&&/^\d+$/.test(String(x))&&Number.isSafeInteger(n(x))&&n(x)>=0;
const isWt=x=>present(x)&&/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(String(x))&&Number.isSafeInteger(Math.round(n(x)*1000))&&n(x)>=0;
const isPercent=x=>present(x)&&n(x)>0&&n(x)<=100;
const mg=x=>Math.round(n(x)*1000);
const pct=x=>present(x)?n(x).toFixed(2)+" %":"—";
const customer=b=>unique((b.casting_batch_items||[]).map(i=>i.orders?.customer_name)).join(", ")||"—";
const orderNo=b=>unique((b.casting_batch_items||[]).map(i=>i.orders?.order_no)).join(", ")||"—";
const names=["Baby pech","Chaki post pech","Tar for pech and kadi","Gold daane","Gold patti","Tops pech","Pendant Loop","Miracle Plates","Chain and Brac locks","Cadium for soldering"];
const masters=names.map((name,i)=>({id:"sample-f-"+i,item_name:name,material:name==="Cadium for soldering"?"Cadmium":"Gold"}));
const finding=()=>({finding_item_id:"",issued_weight:"",received_weight:"0",issued_qty:"",received_qty:"",remarks:""});
const lossRow=()=>({loss_type:"Ghis",weight:"",remarks:""});
const blankForm=ctx=>({mode:n(ctx.queue_pieces)>0?"QUEUE":"SKIP",karigar:"",issued_by:"",repaired_pieces:"",repaired_weight:"",rejected_pieces:"0",rejected_weight:"0",remarks:"",findings:[],losses:[]});
// Request IDs must survive a reload or an ambiguous network response.
// Final Repair actions share the same per-user pending request.
const pendingKey=id=>"annvi-final-repair-v2-pending:"+id;
const allowedRpc=new Set(["post_final_repair_v2"]);
function isDefinitive(error){
 const code=String(error?.code||"");
 return /^[0-9A-Z]{5}$/.test(code)&&!["08","57","58","XX"].some(x=>code.startsWith(x));
}
function validJob(job){
 return !!job&&allowedRpc.has(job.rpc)&&typeof job.args?.p_request_id==="string"&&
 /^[0-9a-f-]{36}$/i.test(job.args.p_request_id)&&["DRAFT","COMPLETE","SKIP"].includes(job.args.p_action)&&
 !!job.args.p_batch_id&&!!job.args.p_payload;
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
    if(isDefinitive(response.error)&&!/request ID (?:was )?already used|pending request belongs/i.test(response.error.message||"")){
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
   setMessage((data.action==="COMPLETE"?"Final Repair complete · Ready for Stone Setting":data.action==="SKIP"?"No repair required · Ready for Stone Setting":"Final Repair draft saved")+(data.already_posted?" (already saved; no duplicate)":""));
   try{await onSaved?.(data)}catch(x){setError("Saved successfully. Refresh the page: "+err(x))}
  }catch(x){
   setError(confirmed?"Saved successfully; pending request could not be cleared. Retry the same request or contact supervisor.":stored?err(x)+" · Retry the same request to verify the outcome.":err(x));
  }finally{lock.current=false;setBusy(false)}
 }
 function submit(rpc,args,onSaved){
  if(sample||!ready||busy||pending||lock.current)return;
  try{
   const id=globalThis.crypto?.randomUUID?.();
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




const frEnabled=gate=>gate?.final_repair_v2_enabled===true&&gate?.pre_polish_v2_enabled===true&&gate?.desired_gold_master_active===true;
const postingLocked=post=>!post.ready||post.busy||!!post.pending;
function frPayload(b,ctx,d,a){
 if(!ctx||ctx.batch_id!==b.id||!ctx.handoff_key||!ctx.snapshot_key||!isQty(ctx.revision)||!["DRAFT","COMPLETE","SKIP"].includes(a))throw Error("Verified Final Repair handoff changed. Refresh.");
 const hasQueue=n(ctx.queue_pieces)>0;
 if(!["QUEUE","ADDITIONAL","SKIP"].includes(d.mode)||(hasQueue&&d.mode!=="QUEUE")||(!hasQueue&&d.mode==="QUEUE"))throw Error("Repair mode does not match the current handoff.");
 const error=a==="DRAFT"?"":verify(ctx,d,a);
 if(error)throw Error(error);
 return {p_batch_id:b.id,p_action:a,p_payload:pack(ctx,d)};
}

function Shell({sample,refresh,busy,gate,post,children}){
 return e("main",ui.main,box("mx-auto max-w-7xl space-y-4",
  box("flex flex-wrap items-center justify-between gap-3",box("",txt("text-xs font-bold tracking-widest text-[#395c4c]","ANNVI GOLD · FACTORY"),e("h1","mt-1 text-2xl font-extrabold text-[#112725] md:text-3xl","Final Repair"),txt("mt-1 text-sm text-[#526466]","Repair and merge pieces before Stone Setting")),
   box("flex flex-wrap gap-2",button("Refresh",refresh,"secondary",busy||post.busy),link("Factory","/factory"))),
  box("flex flex-wrap gap-2 rounded-lg border border-[#d5e2d9] bg-white p-2",link("Pre Polish V2","/factory/pre-polish-v2/dashboard"+(sample?"?sample=1":"")),link("Final Repair V2",href(sample),"primary")),
  box((sample||!frEnabled(gate)?ui.notice:ui.calc)+" flex flex-wrap items-center justify-between gap-2",e("strong","",sample?"SAMPLE PREVIEW · Fictional data, local simulation only.":frEnabled(gate)?"Final Repair · Live posting":"V2 rollout · Live data, posting restricted. Wait for coordinated activation."),h("a",{className:"font-bold underline",href:href(!sample)},sample?"Return to live data":"Try sample preview")),
  !sample?h(PostingStatus,{post,onSaved:refresh}):null,
  !sample&&["COMPLETE","SKIP"].includes(post.result?.action)?box("flex justify-end",link("Open Stone Setting →","/factory/stone-setting-v2/dashboard?batch="+encodeURIComponent(post.result.casting_batch_id),"primary")):null,
  children),h(MobileBottomNav));
}
function Modal({review,close,onConfirm,sample,enabled,busy,disabled,children}){
 const ref=useRef(null);
 useEffect(()=>{if(review&&!ref.current?.open)ref.current?.showModal();if(!review&&ref.current?.open)ref.current.close()},[review]);
 return h("dialog",{ref,onCancel:x=>{if(busy)x.preventDefault();else close()},onClick:x=>{if(x.target===ref.current&&!busy)close()},className:"m-auto max-h-[85vh] w-[min(94vw,560px)] overflow-auto rounded-2xl border border-[#d2ded6] bg-white p-0 text-[#172d2b] shadow-2xl backdrop:bg-black/45 [color-scheme:light]"},
  review?box("",e("h2","border-b border-[#d9e4df] p-5 text-xl font-bold text-[#112725]",review.title),box("space-y-3 p-5",children,txt(ui.calc+" text-sm font-semibold",sample?"Sample only. Confirm simulates the action locally; no live data changes.":enabled?"Confirm after checking actual measurements.":"Posting disabled until coordinated rollout.")),
  box("flex flex-wrap justify-end gap-2 border-t border-[#d9e4df] bg-white p-4",button("Cancel",close,"secondary",busy),button(busy?"Saving…":review.confirm,onConfirm,"primary",busy||disabled||(!sample&&!enabled)))):null);
}
function BatchHeader({b,pieces,source}){
 return box(ui.card+" grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-[#d9e4df]",
  ...[["Batch no.",b.batch_no],["Customer",customer(b)],["Karat",b.kt],["No. of pieces",count(pieces)+" pcs"]].map(([l,v],i)=>box("min-w-0 p-4",txt(ui.subtle,l),e("strong","block break-words text-lg",v),i===1?txt(ui.subtle,orderNo(b)):null,i===3&&source?txt(ui.subtle,source):null)));
}
function sampleData(){
 const mk=(id,no,party,order,kt,gp,gw,queues,items,extra={})=>({id,batch_no:no,kt,status:"Final Repair",current_pieces:gp,current_weight:gw,
  queues:queues.map(([id,source_process,pending_pieces,pending_weight])=>({id,source_process,pending_pieces,pending_weight,kt,status:"Pending"})),
  casting_batch_items:items.map(([category,design,die,q],i)=>({id:id+"-i"+i,category,sample_unique_id:design,die_no:die,selected_quantity:q,orders:{customer_name:party,order_no:order}})),...extra});
 const a=mk("c1","CB-DEMO-01","Demo Jewels","ORD-DEMO-001","18KT",7,17.2,[["q1","Electro Polish",1,2.2]],[["Ring","RG-024","D-12",6],["Pendant","PD-013","D-32",4],["Earring","ER-058","D-21",2]]);
 const b=mk("c2","CB-DEMO-02","Sample Gold","ORD-DEMO-002","18KT",6,17.1,[],[["Stud","ST-021","D-16",5],["Ring","RG-033","D-14",2]]);
 const c=mk("c3","CB-DEMO-03","Test Ornaments","ORD-DEMO-003","20KT",5,12.4,[["q2","2C Polish",2,4.5],["q3","Bench",1,2.2]],[["Pendant","PD-027","D-37",5],["Ring","RG-031","D-15",3]],{source:"Rework",rework_id:"sample-multi-rework",rework_from:"Stone Setting"});
 const d=mk("c4","CB-DEMO-04","Sample Gold","ORD-DEMO-004","20KT",4,14,[["q4","Stone Setting",1,3.7]],[["Ring","RG-031","D-15",5]],{source:"Rework",rework_id:"sample-rework",rework_from:"Stone Setting"});
 const data={batches:[a,b,c,d],gate:{final_repair_v2_enabled:false,active_buff_bags:1},bag:{id:"demo-bag",bag_no:"BAG-DEMO-01",status:"Active",expected_fine_gold:1.25},stock:{Gold:{"9KT":0,"14KT":0,"18KT":40,"20KT":30,"22KT":.002},Cadmium:{"9KT":0,"14KT":0,"18KT":.587,"20KT":1.129,"22KT":1.656}},ledger:[],losses:[],handoff:null};
 const ca=sampleContext(a,data),cc=sampleContext(c,data);
 a.saved={revision:1,draft:pack(ca,{...blankForm(ca),repaired_pieces:"1",repaired_weight:"2.050",losses:[{loss_type:"Ghis",weight:".150",remarks:""}]})};
 c.saved={revision:1,draft:pack(cc,{...blankForm(cc),repaired_pieces:"2",repaired_weight:"6.200",rejected_pieces:"1",rejected_weight:".400",
  findings:[{...finding(),finding_item_id:"sample-f-0",issued_weight:".500",received_weight:".100"}],
  losses:[{loss_type:"Ghis",weight:".100",remarks:""},{loss_type:"Buff Loss",weight:".200",remarks:""},{loss_type:"Electropolishing Loss",weight:".050",remarks:""},{loss_type:"Scrap",weight:".100",remarks:""}]})};
 return data;
}
async function loadLive(){
 const [batches,gate]=await Promise.all([
  all(()=>supabase.from("casting_batches").select("*,casting_batch_items(*,orders(order_no,customer_name))").eq("status","Final Repair").order("created_at",{ascending:false}).order("id")),
  supabase.rpc("get_final_repair_v2_status").then(unwrap)
 ]);
 if(!gate||!["final_repair_v2_enabled","pre_polish_v2_enabled","desired_gold_master_active"].every(k=>typeof gate[k]==="boolean"))throw new Error("Final Repair V2 backend is not installed or available.");
 return {batches,gate,handoff:null};
}
function sampleContext(b,data){
 const queues=b.queues.filter(q=>q.status==="Pending"),qp=queues.reduce((s,q)=>s+n(q.pending_pieces),0),qw=queues.reduce((s,q)=>s+mg(q.pending_weight),0)/1000;
 return {batch_id:b.id,batch_no:b.batch_no,kt:b.kt,source:b.source||"Pre Polish",handoff_key:"SAMPLE:"+b.id,snapshot_key:JSON.stringify([b.current_pieces,b.current_weight,queues]),
  good_pieces:b.current_pieces,good_weight:b.current_weight,queue_pieces:qp,queue_weight:qw,queues,revision:b.saved?.revision||0,draft:b.saved?.draft||null,
  rework_id:b.rework_id||null,rework_from:b.rework_from||null,stock:["Gold","Cadmium"].map(material=>({material,karat:b.kt,balance_grams:data.stock[material][b.kt]})),
  finding_masters:masters,gold_percent:APPROVED_SAMPLE_PCT[b.kt],active_bag_count:data.bag?.status==="Active"?1:0,active_bag:data.bag?.status==="Active"?data.bag:null};
}
function checkContext(c,b){
 if(!c||String(c.batch_id)!==String(b.id)||c.kt!==b.kt||!c.handoff_key||!c.snapshot_key||!isQty(c.revision)||!isQty(c.active_bag_count)||
   !isQty(c.good_pieces)||!isWt(c.good_weight)||!isQty(c.queue_pieces)||!isWt(c.queue_weight)||
   ((n(c.good_pieces)===0)!==(n(c.good_weight)===0))||((n(c.queue_pieces)===0)!==(n(c.queue_weight)===0))||
   !Array.isArray(c.queues)||!Array.isArray(c.stock)||!Array.isArray(c.finding_masters))
  throw new Error("Verified Final Repair handoff is incomplete. Refresh or request supervisor review.");
 if(c.queues.some(q=>!q.id||q.kt!==c.kt||!isQty(q.pending_pieces)||!isWt(q.pending_weight)||n(q.pending_pieces)<=0||n(q.pending_weight)<=0||String(q.status).trim().toLowerCase()!=="pending")||
   new Set(c.queues.map(q=>q.id)).size!==c.queues.length||
   c.queues.reduce((s,q)=>s+n(q.pending_pieces),0)!==n(c.queue_pieces)||
   c.queues.reduce((s,q)=>s+mg(q.pending_weight),0)!==mg(c.queue_weight))
  throw new Error("Repair queue measurements do not match the verified handoff.");
 return c;
}
function initialForm(ctx){
 const form=blankForm(ctx),d=ctx.draft;
 if(d&&d.handoff_key===ctx.handoff_key&&d.snapshot_key===ctx.snapshot_key&&present(d.revision)&&n(d.revision)===n(ctx.revision)-1){
  for(const k of ["mode","karigar","issued_by","repaired_pieces","repaired_weight","rejected_pieces","rejected_weight","remarks"])if(d[k]!==undefined&&d[k]!==null)form[k]=String(d[k]);
  form.findings=Array.isArray(d.findings)?d.findings.map(r=>({...finding(),...r})):[];form.losses=Array.isArray(d.losses)?d.losses.map(r=>({...lossRow(),...r})):[];
 }
 if(n(ctx.queue_pieces)>0)form.mode="QUEUE";else if(!["SKIP","ADDITIONAL"].includes(form.mode))form.mode="SKIP";
 if(form.mode==="SKIP")return blankForm(ctx);
 return form;
}
function flow(ctx,d){
 const queue=d.mode==="QUEUE",extra=d.mode==="ADDITIONAL";
 return {issuedP:queue?n(ctx.queue_pieces):extra?n(ctx.good_pieces):0,issuedW:queue?n(ctx.queue_weight):extra?n(ctx.good_weight):0,
  safeP:extra?0:n(ctx.good_pieces),safeW:extra?0:n(ctx.good_weight)};
}
const masterFor=(ctx,id)=>ctx.finding_masters.find(m=>String(m.id)===String(id));
const balance=(ctx,m)=>ctx.stock.find(x=>x.material===m&&x.karat===ctx.kt)?.balance_grams;
const validBag=ctx=>n(ctx.active_bag_count)===1&&!!ctx.active_bag?.id&&!!String(ctx.active_bag?.bag_no||"").trim()&&
  (blank(ctx.active_bag.expected_fine_gold)||(present(ctx.active_bag.expected_fine_gold)&&n(ctx.active_bag.expected_fine_gold)>=0));
function ready(d){return isQty(d.repaired_pieces)&&isWt(d.repaired_weight)&&isQty(d.rejected_pieces)&&isWt(d.rejected_weight)&&d.findings.every(r=>isWt(r.issued_weight)&&isWt(r.received_weight))&&d.losses.every(r=>isWt(r.weight))}
function totals(ctx,d){
 const a=flow(ctx,d),fi=d.findings.reduce((s,r)=>s+mg(r.issued_weight),0),fr=d.findings.reduce((s,r)=>s+mg(r.received_weight),0),
  base=mg(a.issuedW)+fi,loss=base-mg(d.repaired_weight)-fr-mg(d.rejected_weight),
  classified=d.losses.reduce((s,r)=>s+mg(r.weight),0),buff=d.losses.filter(r=>r.loss_type==="Buff Loss").reduce((s,r)=>s+mg(r.weight),0),
  scrap=d.losses.filter(r=>r.loss_type==="Scrap").reduce((s,r)=>s+mg(r.weight),0)+mg(d.rejected_weight),
  needs={Gold:0,Cadmium:0},returns={Gold:0,Cadmium:0};
 for(const r of d.findings){const material=masterFor(ctx,r.finding_item_id)?.material;if(material==="Gold"||material==="Cadmium"){needs[material]+=mg(r.issued_weight);returns[material]+=mg(r.received_weight)}}
 return {...a,fi:fi/1000,fr:fr/1000,mass:base/1000,loss:loss/1000,classified:classified/1000,residual:(loss-classified)/1000,scrap:scrap/1000,buff:buff/1000,
  fine:buff===0?0:isPercent(ctx.gold_percent)?buff/1000*n(ctx.gold_percent)/100:null,percent:base>0?Math.round(loss/base*10000)/100:null,
  nextP:a.safeP+n(d.repaired_pieces),nextW:(mg(a.safeW)+mg(d.repaired_weight))/1000,needs,returns};
}
function verify(ctx,d,action="COMPLETE"){
 const hasQueue=n(ctx.queue_pieces)>0;
 if(!["QUEUE","ADDITIONAL","SKIP"].includes(d.mode)||(hasQueue&&d.mode!=="QUEUE")||(!hasQueue&&d.mode==="QUEUE"))return "Repair mode does not match the current handoff.";
 if(action==="SKIP"){
  if(d.mode!=="SKIP"||hasQueue||d.findings.length||d.losses.length||[d.repaired_pieces,d.repaired_weight,d.rejected_pieces,d.rejected_weight].some(v=>!blank(v)&&n(v)!==0))return "No-repair transfer cannot contain repair measurements or findings/loss rows.";
  return n(ctx.good_pieces)<=0||n(ctx.good_weight)<=0?"No surviving pieces for Stone Setting. Supervisor review required.":"";
 }
 if(d.mode==="SKIP")return "Select additional repair or transfer without repair.";
 const a=flow(ctx,d);
 if(a.issuedP<=0||a.issuedW<=0)return "No pieces available for repair.";
 if(!isQty(d.repaired_pieces)||!isQty(d.rejected_pieces)||!isWt(d.repaired_weight)||!isWt(d.rejected_weight))return "Enter all repaired/rejected measurements (0 if none). Use whole pieces and up to 0.001 g.";
 if(n(d.repaired_pieces)+n(d.rejected_pieces)!==a.issuedP)return "Repaired + rejected pieces must match repair-issued pieces.";
 if((n(d.repaired_pieces)===0)!==(n(d.repaired_weight)===0)||(n(d.rejected_pieces)===0)!==(n(d.rejected_weight)===0))return "Each output with pieces must have weight. Enter 0 for both when none.";
 for(const r of d.findings){const m=masterFor(ctx,r.finding_item_id);
  if(!m||!["Gold","Cadmium"].includes(m.material)||!isWt(r.issued_weight)||n(r.issued_weight)<=0||!isWt(r.received_weight)||mg(r.received_weight)>mg(r.issued_weight))return "Check finding selection, issued and returned weight. Enter 0 if there is no return.";
  if((!blank(r.issued_qty)&&!isQty(r.issued_qty))||(!blank(r.received_qty)&&!isQty(r.received_qty))||(!blank(r.issued_qty)&&n(r.received_qty)>n(r.issued_qty)))return "Check finding quantities.";
 }
 if(d.losses.some(r=>!LOSS_TYPES.includes(r.loss_type)||!isWt(r.weight)))return "Enter a valid weight for every loss type, or remove the unused row.";
 const t=totals(ctx,d);
 for(const m of ["Gold","Cadmium"])if(t.needs[m]>0&&(!present(balance(ctx,m))||n(balance(ctx,m))*1000+1e-6<t.needs[m]))return "Insufficient "+ctx.kt+" "+m+" stock.";
 if(t.loss<0)return "Received material exceeds issued material. Recheck weights.";
 if(t.residual<0)return "Loss breakup cannot exceed calculated repair loss.";
 if(t.buff>0&&(!validBag(ctx)||!isPercent(ctx.gold_percent)))return "Exactly one valid active Buff Bag and current KT recovery factor are required.";
 if(t.nextP<=0||t.nextW<=0)return "No surviving pieces for Stone Setting. Supervisor review required; nothing will be posted.";
 return "";
}
function pack(ctx,d){
 return {...d,findings:d.findings.map(r=>({...r})),losses:d.losses.map(r=>({...r})),
  handoff_key:ctx.handoff_key,snapshot_key:ctx.snapshot_key,revision:n(ctx.revision),buff_bag_id:ctx.active_bag?.id||null,gold_percent:ctx.gold_percent??null};
}
function applySample(data,b,ctx,d,action){
 const current=data.batches.find(x=>x.id===b.id);
 if(!current||current.status!=="Final Repair")return data;
 const latest=sampleContext(current,data);
 if(latest.handoff_key!==ctx.handoff_key||latest.snapshot_key!==ctx.snapshot_key||latest.revision!==ctx.revision)return data;
 if(action==="DRAFT")return {...data,batches:data.batches.map(x=>x.id===b.id?{...x,saved:{revision:latest.revision+1,draft:pack(latest,d)}}:x)};
 if(!["SKIP","COMPLETE"].includes(action)||verify(latest,d,action))return data;
 const skip=action==="SKIP",t=skip?{safeP:n(latest.good_pieces),safeW:n(latest.good_weight),nextP:n(latest.good_pieces),nextW:n(latest.good_weight),fi:0,fr:0,mass:0,loss:0,classified:0,residual:0,scrap:0,buff:0,fine:0,percent:null}:totals(latest,d);
 if(t.buff>0&&(ctx.active_bag?.id!==latest.active_bag?.id||ctx.gold_percent!==latest.gold_percent))return data;
 const stock=Object.fromEntries(Object.entries(data.stock).map(([m,byKt])=>[m,{...byKt}])),ledger=[...data.ledger],losses=[...data.losses];
 const move=(m,dir,w,purpose,name)=>{if(w<=0)return;stock[m][b.kt]=(mg(stock[m][b.kt])+(dir==="Stock In"?1:-1)*mg(w))/1000;ledger.push({batch:b.batch_no,kt:b.kt,material:m,type:dir,weight:w,purpose,name})};
 if(!skip){
  for(const r of d.findings){const m=masterFor(latest,r.finding_item_id);move(m.material,"Stock Out",n(r.issued_weight),"Final Repair Finding Issue",m.item_name);move(m.material,"Stock In",n(r.received_weight),"Final Repair Finding Return",m.item_name)}
  for(const r of d.losses){const w=n(r.weight);if(w<=0)continue;if(r.loss_type==="Scrap")move("Gold","Stock In",w,"Final Repair Loss Scrap","Scrap");
    else losses.push({batch:b.batch_no,kt:b.kt,type:r.loss_type,weight:w,status:"Pending",bag:r.loss_type==="Buff Loss"?data.bag.id:null,expectedFine:r.loss_type==="Buff Loss"?w*n(latest.gold_percent)/100:0,remarks:r.remarks})}
  move("Gold","Stock In",n(d.rejected_weight),"Final Repair Rejection","Rejected pieces");
 }
 const bag=t.buff>0?{...data.bag,expected_fine_gold:n(data.bag.expected_fine_gold)+t.fine}:data.bag;
 const completed=skip?current.queues:current.queues.map(q=>({...q,status:"Completed",
   repaired_pieces:current.queues.length===1?n(d.repaired_pieces):null,repaired_weight:current.queues.length===1?n(d.repaired_weight):null,
   rejected_pieces:current.queues.length===1?n(d.rejected_pieces):null,rejected_weight:current.queues.length===1?n(d.rejected_weight):null}));
 return {...data,stock,ledger,losses,bag,batches:data.batches.map(x=>x.id===b.id?{...x,queues:completed,status:"Stone Setting",current_pieces:t.nextP,current_weight:t.nextW,saved:{revision:latest.revision+1,draft:null}}:x),
  handoff:{no:b.batch_no,kt:b.kt,skip,mode:d.mode,pieces:t.nextP,weight:t.nextW,safeP:t.safeP,safeW:t.safeW,repairedP:skip?0:n(d.repaired_pieces),repairedW:skip?0:n(d.repaired_weight),loss:t.loss,percent:t.percent,
   classified:t.classified,residual:t.residual,scrap:t.scrap,buff:t.buff,fine:t.fine,bagAfter:bag?.expected_fine_gold,goldAfter:stock.Gold[b.kt],cadAfter:stock.Cadmium[b.kt],queueCount:latest.queues.length,hasRework:!!latest.rework_id}};
}
function FinalRepairForm({b,ctx,sample,onSample,gate,post,refresh}){
 const [d,setD]=useState(()=>initialForm(ctx)),[review,setReview]=useState(null),[attempt,setAttempt]=useState(false),[notice,setNotice]=useState("");
 const set=(k,v)=>setD(old=>({...old,[k]:v}));
 const changeRow=(key,i,k,v)=>setD(old=>({...old,[key]:old[key].map((r,j)=>j===i?{...r,[k]:v}:r)}));
 const add=(key,r)=>setD(old=>({...old,[key]:[...old[key],r]}));
 const remove=(key,i)=>setD(old=>({...old,[key]:old[key].filter((_,j)=>j!==i)}));
 const t=totals(ctx,d),isReady=ready(d),skip=d.mode==="SKIP",bag=ctx.active_bag;
 const eComplete=verify(ctx,d,skip?"SKIP":"COMPLETE"),locked=postingLocked(post),enabled=frEnabled(gate);
 const queueDetails=ctx.queues.length?detail("Included repair queue · "+ctx.queues.length+" entr"+(ctx.queues.length===1?"y":"ies"),
  table(["Source process","Pieces","Weight"],ctx.queues.map(q=>[q.source_process||"—",count(q.pending_pieces),grams(q.pending_weight)]))):null;
 const orderItems=detail("Order items",table(["Item","Sample / Die","Tree qty"],(b.casting_batch_items||[]).map(i=>[i.category||"—",(i.sample_unique_id||"—")+" · "+(i.die_no||"—"),i.selected_quantity??"—"])));
 const issueFindings=box("space-y-2",box("flex flex-wrap items-center justify-between gap-2",e("h3","font-bold","Findings issued"),button("+ Add finding",()=>add("findings",finding()),"secondary",!ctx.finding_masters.length)),
  !d.findings.length?txt(ui.subtle,"No findings issued."):null,
  ...d.findings.map((r,i)=>{const m=masterFor(ctx,r.finding_item_id);return h("div",{key:i,className:"space-y-3 rounded-lg border border-[#d9e4df] bg-[#f8faf8] p-3"},
   box("flex items-center justify-between",e("strong","text-sm","Finding "+(i+1)),button("Remove",()=>remove("findings",i),"danger")),
   field("Finding",select(r.finding_item_id,v=>changeRow("findings",i,"finding_item_id",v),ctx.finding_masters.map(m=>({value:m.id,label:m.item_name})),"Select finding"),m?ctx.kt+" "+m.material+" available: "+grams(balance(ctx,m.material)):"Select a finding."),
   weight("Issued weight",r.issued_weight,v=>changeRow("findings",i,"issued_weight",v)),
   detail("Quantity & remarks",weight("Issued quantity",r.issued_qty,v=>changeRow("findings",i,"issued_qty",v),"pcs"),field("Remarks",input(r.remarks,v=>changeRow("findings",i,"remarks",v)))))}),
  box(ui.calc,line("Total findings issued",grams(t.fi),true)));
 const returnFindings=box("space-y-2",e("h3","font-bold","Findings returned"),
  !d.findings.length?txt(ui.subtle,"No findings to return."):null,
  ...d.findings.map((r,i)=>{const m=masterFor(ctx,r.finding_item_id);return h("div",{key:i,className:"space-y-3 rounded-lg border border-[#d9e4df] bg-[#f8faf8] p-3"},
   box("flex flex-wrap items-center justify-between gap-2",e("strong","text-sm",m?.item_name||"Finding "+(i+1)),txt(ui.subtle,m?ctx.kt+" "+m.material:"")),
   weight("Returned weight",r.received_weight,v=>changeRow("findings",i,"received_weight",v),"g","Enter 0 if no return."),
   detail("Returned quantity",weight("Returned quantity",r.received_qty,v=>changeRow("findings",i,"received_qty",v),"pcs")))}),
  box(ui.calc,line("Total findings returned",grams(t.fr),true)));
 const lossBreakup=box("space-y-2",box("flex items-center justify-between gap-2",e("h3","font-bold","Loss breakup"),button("+ Add loss type",()=>add("losses",lossRow()))),
  !d.losses.length?txt(ui.subtle,"Classify recoverable loss when measured."):null,
  ...d.losses.map((r,i)=>h("div",{key:i,className:"space-y-3 rounded-lg border border-[#d9e4df] bg-[#f8faf8] p-3"},
   box("flex items-center justify-between",e("strong","text-sm","Loss type"),button("Remove",()=>remove("losses",i),"danger")),
   field("Loss type",select(r.loss_type,v=>changeRow("losses",i,"loss_type",v),opts(LOSS_TYPES))),
   weight("Weight",r.weight,v=>changeRow("losses",i,"weight",v)),detail("Remarks",field("Remarks",input(r.remarks,v=>changeRow("losses",i,"remarks",v)))))),
  d.losses.some(r=>r.loss_type==="Buff Loss")?box(validBag(ctx)?ui.calc:ui.notice,
   e("strong","",validBag(ctx)?"Active Buff Bag · "+bag.bag_no:"No valid active Buff Bag"),
   line("KT recovery factor",isPercent(ctx.gold_percent)?pct(ctx.gold_percent):"—"),
   validBag(ctx)?line("Current bag expected fine",grams(bag.expected_fine_gold)):null,
   line("Expected fine from Buff Loss",t.fine===null?"—":grams(t.fine),true)):null);
 const issued=box("",box(ui.head+" bg-[#f3f7f4]",e("h2","","↗ Issued")),box(ui.body,
  readout("Repair issued weight",fmt(t.issuedW),"g",d.mode==="QUEUE"?"Only repair stream; already-good pieces remain aside.":"All current good pieces are issued for additional repair."),
  readout("Repair issued pieces",count(t.issuedP),"pcs"),field("Karigar name",input(d.karigar,v=>set("karigar",v))),field("Issued by",input(d.issued_by,v=>set("issued_by",v))),
  e("div","border-t border-[#dfe7e2]"),issueFindings,
  d.mode==="ADDITIONAL"?button("Cancel additional repair",()=>{setD(blankForm(ctx));setAttempt(false)}):null));
 const received=box("",box(ui.head+" bg-[#e7f3ea]",e("h2","","↙ Received")),box(ui.body,
  weight("Repaired weight",d.repaired_weight,v=>set("repaired_weight",v)),weight("Repaired pieces",d.repaired_pieces,v=>set("repaired_pieces",v),"pcs"),
  box("grid grid-cols-2 gap-2",weight("Rejected pieces",d.rejected_pieces,v=>set("rejected_pieces",v),"pcs"),weight("Rejected weight",d.rejected_weight,v=>set("rejected_weight",v))),
  e("div","border-t border-[#dfe7e2]"),returnFindings,lossBreakup,
  box(ui.calc,line("Loss breakup total",grams(t.classified)),line("Unclassified loss",isReady?grams(t.residual):"—"),
   line("Scrap stock in · "+ctx.kt+" Gold",grams(t.scrap)),line("Calculated repair loss",isReady?grams(t.loss):"—",true),
   line("Loss percentage",isReady?pct(t.percent):"—",true)),
  (attempt||isReady)&&eComplete?txt(ui.error,eComplete):null,field("Remarks",h("textarea",{className:ui.input,rows:2,value:d.remarks,onChange:x=>set("remarks",x.target.value)}))));
 function request(action){
  if(locked)return;setNotice("");
  if(action!=="DRAFT"){setAttempt(true);if(verify(ctx,d,action))return}
  setReview({action,d:structuredClone(d),title:action==="SKIP"?"Move without repair?":action==="COMPLETE"?"Final Repair Done?":"Save Draft?",confirm:action==="SKIP"?"Move":action==="COMPLETE"?"Save & move":"Save draft"});
 }
 function confirm(){
  if(!review||locked||(!sample&&!enabled))return;
  const a=review.action,values=review.d;
  try{
   const args=frPayload(b,ctx,values,a);
   setReview(null);
   if(sample){onSample(b,ctx,values,a);return}
   post.submit("post_final_repair_v2",args,refresh);
  }catch(x){setNotice(err(x))}
 }
 const reviewBody=review?box("space-y-2",e("strong","",b.batch_no+" · "+b.kt),
  review.action==="DRAFT"?txt("text-sm","Save measurements as a draft. No stock, loss, Buff Bag or queue movement."):
   review.action==="SKIP"?txt("text-sm","Transfer "+count(ctx.good_pieces)+" good pieces · "+grams(ctx.good_weight)+" unchanged to Stone Setting. No repair result or stock/loss postings."):
   box("",line("Repaired",count(d.repaired_pieces)+" pcs · "+grams(d.repaired_weight)),line("Already good",count(t.safeP)+" pcs · "+grams(t.safeW)),line("Scrap credit",grams(t.scrap)),line("Repair loss",grams(t.loss)+" · "+pct(t.percent)),
    line("Unclassified loss",grams(t.residual)),t.buff>0?line("Expected fine added to Buff Bag",grams(t.fine)):null,
    line("Stone Setting handoff",count(t.nextP)+" pcs · "+grams(t.nextW),true))):null;
 const merge=box(ui.card,box(ui.head,e("h2","","Stone Setting handoff")),box(ui.body+" grid gap-2 md:grid-cols-3",
  mini("Already good",count(t.safeP)+" pcs · "+grams(t.safeW)),mini("Repaired",isReady?count(d.repaired_pieces)+" pcs · "+grams(d.repaired_weight):"—"),
  mini("Merged batch to Stone Setting",isReady?count(t.nextP)+" pcs · "+grams(t.nextW):"—")));
 return box("space-y-4",h(BatchHeader,{b,pieces:n(ctx.good_pieces)+n(ctx.queue_pieces),source:ctx.source}),
  ctx.rework_id?txt(ui.notice,"Rework · "+(ctx.rework_from||"Previous process")+" → Final Repair"):null,
  box("grid grid-cols-2 gap-2 md:grid-cols-3",mini("Total batch",count(n(ctx.good_pieces)+n(ctx.queue_pieces))+" pcs · "+grams((mg(ctx.good_weight)+mg(ctx.queue_weight))/1000)),
   mini("Already good",count(ctx.good_pieces)+" pcs · "+grams(ctx.good_weight)),mini("Repair pending",count(ctx.queue_pieces)+" pcs · "+grams(ctx.queue_weight))),
  queueDetails,
  skip?box(ui.card+" p-4 space-y-3",box(ui.calc,e("strong","","No repair required"),txt("mt-1 text-sm","All "+count(ctx.good_pieces)+" pieces are already good. Transfer unchanged to Stone Setting.")),
   attempt&&eComplete?txt(ui.error,eComplete):null,
   box("flex flex-wrap gap-2",button("Record additional repair",()=>{setD({...blankForm(ctx),mode:"ADDITIONAL"});setAttempt(false)},"secondary",locked||n(ctx.good_pieces)<=0),
    button("No Repair Required · Move to Stone Setting →",()=>request("SKIP"),"primary",locked))):
   box("space-y-4",h("fieldset",{disabled:locked,className:ui.card+" grid min-w-0 md:grid-cols-2 md:divide-x md:divide-[#d9e4df]"},issued,received),merge,
    box("flex flex-wrap justify-between gap-2",button("Save Draft",()=>request("DRAFT"),"secondary",locked),button("Final Repair Done · Move to Stone Setting →",()=>request("COMPLETE"),"primary",locked))),
  notice?txt(ui.error,notice):null,orderItems,
  h(Modal,{review,close:()=>setReview(null),sample,enabled,busy:post.busy,disabled:locked,onConfirm:confirm},reviewBody));
}
function LiveForm({b,epoch,gate,post,refresh}){
 const [ctx,setCtx]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let alive=true;setBusy(true);setCtx(null);setError("");
  async function load(){try{const c=checkContext(unwrap(await supabase.rpc("get_final_repair_context_v2",{p_batch_id:b.id})),b);if(alive)setCtx(c)}catch(x){if(alive)setError(err(x))}finally{if(alive)setBusy(false)}}
  load();return()=>{alive=false}
 },[b.id,epoch]);
 if(busy)return box(ui.card+" p-5",txt(ui.subtle,"Verifying Final Repair handoff and repair queue…"));
 if(error||!ctx)return box("space-y-3",h(BatchHeader,{b,pieces:null}),txt(ui.error,error||"Verified handoff is unavailable."));
 return h(FinalRepairForm,{key:b.id+"|"+ctx.revision,b,ctx,sample:false,gate,post,refresh});
}
function Handoff({r,close}){
 return box(ui.card+" space-y-4 p-5",box(ui.calc,e("strong","text-lg","Final Repair Complete · Ready for Stone Setting"),txt("mt-1 text-sm",r.no+" · "+r.kt+(r.skip?" · No repair required":""))),
  box("grid grid-cols-2 gap-2 md:grid-cols-4",mini("Merged pieces",count(r.pieces)+" pcs"),mini("Merged weight",grams(r.weight)),mini("Repair loss",grams(r.loss)+(r.percent===null?"":" · "+pct(r.percent))),mini("Scrap stock in",grams(r.scrap))),
  r.skip?txt(ui.calc,"Good pieces transferred unchanged. No stock or loss postings."):box(ui.calc,line("Already good",count(r.safeP)+" pcs · "+grams(r.safeW)),line("Repaired",count(r.repairedP)+" pcs · "+grams(r.repairedW)),line("Classified loss",grams(r.classified)),line("Unclassified loss",grams(r.residual))),
  r.buff>0?box(ui.calc,line("Expected fine added to Buff Bag",grams(r.fine)),line("Sample bag expected fine after",grams(r.bagAfter),true)):null,
  r.skip?null:box(ui.calc,line("Sample "+r.kt+" Gold available after",grams(r.goldAfter)),line("Sample "+r.kt+" Cadmium available after",grams(r.cadAfter))),
  r.queueCount>1?txt(ui.subtle,"Combined repair output recorded once; no invented per-queue output measurements."):null,
  txt(ui.subtle,"Sample handoff only. No production or inventory data was changed."),button("Back to Final Repair",close,"primary"));
}
function Workspace({data,setData,sample,busy,error,refresh,epoch,post}){
 const [query,setQuery]=useState(""),[kt,setKt]=useState("All"),[active,setActive]=useState(""),init=useRef(false);
 const waiting=(data?.batches||[]).filter(x=>x.status==="Final Repair");
 const list=waiting.filter(b=>(kt==="All"||b.kt===kt)&&[b.batch_no,customer(b),orderNo(b)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 useEffect(()=>{if(busy||!data)return;if(!init.current){init.current=true;const p=new URLSearchParams(window.location.search),id=p.get("batch"),target=list.find(b=>b.id===id||b.batch_no===id);setActive(target?.id||(id?"":list[0]?.id)||"")}
  else if(active&&!list.some(b=>b.id===active))setActive(sample?list[0]?.id||"":"")},[data,busy,query,kt,active]);
 const b=list.find(x=>x.id===active),ctx=sample&&b?sampleContext(b,data):null;
 return h(Shell,{sample,refresh,busy,gate:data?.gate,post},error?txt(ui.error,error):null,
  busy?txt(ui.subtle,"Loading Final Repair queue…"):!error?box("space-y-4",
   box("grid grid-cols-2 gap-2",mini("Batches ready for Final Repair",waiting.length),mini("Active Buff Bags",sample?data?.bag?.status==="Active"?1:0:data?.gate?.active_buff_bags??"—")),
   sample&&data?.handoff?h(Handoff,{r:data.handoff,close:()=>setData(old=>({...old,handoff:null}))}):box("space-y-4",
    box(ui.card+" grid gap-3 p-4 md:grid-cols-[1fr_150px_1.5fr]",field("Find batch / party / order",input(query,setQuery,{placeholder:"Search batch / party / order…"})),field("Karat",select(kt,setKt,opts(["All",...KTS]))),
     field("Select batch",select(active,setActive,list.map(x=>({value:x.id,label:x.batch_no+" · "+x.kt+" · "+customer(x)})),"Select batch",!list.length||postingLocked(post)))),
    !b?box(ui.card+" space-y-3 p-5",txt("text-sm text-[#526466]",list.length?"Select a batch.":"No matching batches waiting for Final Repair."),!sample&&!waiting.length?h("a",{href:href(true),className:ui.secondary},"Try sample preview"):null):
    sample?h(FinalRepairForm,{key:b.id+"|"+ctx.revision,b,ctx,sample:true,gate:data.gate,post,refresh,onSample:(b,c,d,a)=>setData(old=>applySample(old,b,c,d,a))}):h(LiveForm,{key:b.id+"|"+epoch,b,epoch,gate:data.gate,post,refresh}))):null);
}
function Dataset({sample,user}){
 const post=usePosting(user.id,sample);
 const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(true),[epoch,setEpoch]=useState(0),seq=useRef(0);
 const refresh=useCallback(async()=>{const run=++seq.current;setBusy(true);setError("");try{const result=sample?sampleData():await loadLive();if(run===seq.current){setData(result);setEpoch(x=>x+1)}}
  catch(x){if(run===seq.current){setData(null);setError(err(x))}}finally{if(run===seq.current)setBusy(false)}},[sample]);
 useEffect(()=>{refresh();return()=>{seq.current++}},[refresh]);
 return h(Workspace,{data,setData,sample,busy,error,refresh,epoch,post});
}
export default function FinalRepairV2(){
 const {user,loading}=useRequireAuth(),[sample,setSample]=useState(null);
 useEffect(()=>{setSample(new URLSearchParams(window.location.search).get("sample")==="1")},[]);
 if(loading||!user||sample===null)return e("main",ui.main,"Checking login…");
 return h(Dataset,{key:user.id+"|"+String(sample),sample,user});
}
