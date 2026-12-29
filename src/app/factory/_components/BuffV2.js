"use client";
import {createElement as h,useState,useEffect,useCallback,useRef} from "react";
import Link from "next/link";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";

const KTS=["9KT","14KT","18KT","20KT","22KT"];
const ROOT="/factory/buff-v2/dashboard";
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
const err=x=>x?.message||"Could not load Buff data. Refresh and try again.";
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

const LOSS_TYPES=["Buff Loss","Ghis","Scrap","Other"];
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
const lossRow=()=>({loss_type:"Buff Loss",weight:"",remarks:""});

const blankForm=ctx=>({issued_pieces:String(ctx.issued_pieces),issued_weight:fmt(ctx.issued_weight),adjustment_reason:"",polisher_name:"",
 good_pieces:"",good_weight:"",rejected_pieces:"0",rejected_weight:"0",repair_enabled:false,
 repair_issued_pieces:"0",repair_issued_weight:"0",repair_received_pieces:"0",repair_received_weight:"0",findings:[],losses:[],remarks:"",confirm_weight_gain:false,rejected_metal_confirmed:false});
const sampleFactors={"9KT":38,"14KT":58.5,"18KT":75.2,"20KT":83.5,"22KT":91.8};
const bagValid=ctx=>ctx.active_bag_count===1&&ctx.active_bag?.id&&ctx.active_bag.status==="Active"&&present(ctx.active_bag.expected_fine_gold)&&n(ctx.active_bag.expected_fine_gold)>=0;
const bagLabel=ctx=>bagValid(ctx)?"Bag #"+ctx.active_bag.bag_no:ctx.active_bag_count>1?"Multiple active bags":"No active bag";
// Request IDs must survive a reload or an ambiguous network response.
// Buff actions share the same per-user pending request.
const pendingKey=id=>"annvi-buff-v2-pending:"+id;
const allowedRpc=new Set(["post_buff_v2"]);
function isDefinitive(error){
 const code=String(error?.code||"");
 return /^[0-9A-Z]{5}$/.test(code)&&!["08","57","58","XX"].some(x=>code.startsWith(x));
}
function validJob(job){
 return !!job&&allowedRpc.has(job.rpc)&&typeof job.args?.p_request_id==="string"&&
 /^[0-9a-f-]{36}$/i.test(job.args.p_request_id)&&["DRAFT","COMPLETE"].includes(job.args.p_action)&&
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
   if(data?.success!==true||data.request_id!==job.args.p_request_id||data.casting_batch_id!==job.args.p_batch_id||data.action!==job.args.p_action)throw Error("Posting outcome not confirmed. Retry the same request ID.");
   confirmed=true;
   if(JSON.stringify(readPending(userId))===JSON.stringify(job))window.localStorage.removeItem(pendingKey(userId));
   setPending(null);stored=false;setResult(data);
   setMessage((data.action==="COMPLETE"?"Buff complete · Ready for Final QC":"Buff draft saved")+(data.already_posted?" (already saved; no duplicate)":""));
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





const bfEnabled=gate=>gate?.buff_v2_enabled===true&&gate?.stone_setting_v2_enabled===true;
const postingLocked=post=>!post.ready||post.busy||!!post.pending;
function bfPayload(b,ctx,d,a){
 checkContext(ctx,b);
 if(!["DRAFT","COMPLETE"].includes(a))throw Error("Invalid Buff action.");
 const error=a==="DRAFT"?"":verify(ctx,d);
 if(error)throw Error(error);
 return {p_batch_id:b.id,p_action:a,p_payload:pack(ctx,d)};
}

function Shell({sample,refresh,busy,gate,post,children}){
 return e("main",ui.main,box("mx-auto max-w-7xl space-y-4",
  box("flex flex-wrap items-center justify-between gap-3",box("",txt("text-xs font-bold tracking-widest text-[#395c4c]","ANNVI GOLD · FACTORY"),e("h1","mt-1 text-2xl font-extrabold text-[#112725] md:text-3xl","Buff"),txt("mt-1 text-sm text-[#526466]","Final polishing, repair and Buff Bag recovery.")),
   box("flex flex-wrap gap-2",button("Refresh",refresh,"secondary",busy||post.busy),link("Factory","/factory"))),
  box("flex flex-wrap gap-2 rounded-lg border border-[#d5e2d9] bg-white p-2",link("Stone Setting V2","/factory/stone-setting-v2/dashboard"+(sample?"?sample=1":"")),link("Buff V2",href(sample),"primary")),
  box((sample||!bfEnabled(gate)?ui.notice:ui.calc)+" flex flex-wrap items-center justify-between gap-2",e("strong","",sample?"SAMPLE PREVIEW · Fictional data, local simulation only.":bfEnabled(gate)?"Buff · Live posting":"V2 rollout · Live data, posting restricted. Wait for coordinated activation."),h("a",{className:"font-bold underline",href:href(!sample)},sample?"Return to live data":"Try sample preview")),
  !sample?h(PostingStatus,{post,onSaved:refresh}):null,
  !sample&&post.result?.action==="COMPLETE"?box("flex justify-end",link("Open Final QC →","/factory/final-qc-v2/dashboard?batch="+encodeURIComponent(post.result.casting_batch_id),"primary")):null,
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
 const mk=(id,no,party,order,kt,qty,wt,items,extra={})=>({id,batch_no:no,kt,status:"Buff",current_pieces:qty,current_weight:wt,
  casting_batch_items:items.map(([category,design,die,q],i)=>({id:id+"-i"+i,category,sample_unique_id:design,die_no:die,selected_quantity:q,orders:{customer_name:party,order_no:order}})),...extra});
 const a=mk("b1","CB-DEMO-01","Demo Jewels","ORD-DEMO-001","18KT",8,20.3,[["Ring","RG-024","D-12",5],["Pendant","PD-013","D-32",3]]);
 const b=mk("b2","CB-DEMO-02","Sample Gold","ORD-DEMO-002","20KT",6,17.65,[["Earring","ER-058","D-21",4],["Ring","RG-033","D-14",2]]);
 const c=mk("b3","CB-DEMO-03","Test Ornaments","ORD-DEMO-003","20KT",7,17.2,[["Pendant","PD-027","D-37",5],["Ring","RG-031","D-15",2]],{source:"Rework",rework_id:"demo-rework",rework_from:"Final Inspection QC"});
 const bag={id:"demo-bag",bag_no:"DEMO-1",status:"Active",expected_fine_gold:4.650};
 const data={batches:[a,b,c],gate:{buff_v2_enabled:false,active_bag_count:1,active_bag_expected_fine:bag.expected_fine_gold},bag,stock:{Gold:{"9KT":2,"14KT":9.5,"18KT":40,"20KT":30,"22KT":1},Cadmium:{"9KT":0,"14KT":0,"18KT":.587,"20KT":1.129,"22KT":1.656}},ledger:[],losses:[],handoff:null};
 const ca=sampleContext(a,data),cb=sampleContext(b,data),cc=sampleContext(c,data);
 a.saved={revision:1,draft:pack(ca,{...blankForm(ca),good_pieces:"8",good_weight:"19.900"})};
 b.saved={revision:1,draft:pack(cb,{...blankForm(cb),good_pieces:"4",good_weight:"12.000",rejected_pieces:"1",rejected_weight:"1.200",repair_enabled:true,repair_issued_pieces:"1",repair_issued_weight:"4.000",repair_received_pieces:"1",repair_received_weight:"3.900",
  findings:[{...finding(),finding_item_id:"sample-f-0",issued_weight:".300",received_weight:".100"}],
  losses:[{loss_type:"Buff Loss",weight:".150",remarks:""},{loss_type:"Ghis",weight:".050",remarks:""},{loss_type:"Scrap",weight:".050",remarks:""},{loss_type:"Other",weight:".020",remarks:""}]})};
 c.saved={revision:1,draft:pack(cc,{...blankForm(cc),good_pieces:"7",good_weight:"17.300"})};
 return data;
}
async function loadLive(){
 const [batches,gate]=await Promise.all([
  all(()=>supabase.from("casting_batches").select("*,casting_batch_items(*,orders(order_no,customer_name))").eq("status","Buff").order("created_at",{ascending:false}).order("id")),
  supabase.rpc("get_buff_v2_status").then(unwrap)
 ]);
 if(!gate||!["buff_v2_enabled","stone_setting_v2_enabled"].every(k=>typeof gate[k]==="boolean"))throw new Error("Buff V2 backend is not installed or available.");
 return {batches,gate,handoff:null};
}
function sampleContext(b,data){
 return {batch_id:b.id,batch_no:b.batch_no,kt:b.kt,source:b.source||"Stone Setting",handoff_key:"SAMPLE:"+b.id,
  snapshot_key:JSON.stringify([b.id,b.kt,b.current_pieces,b.current_weight]),issued_pieces:b.current_pieces,issued_weight:b.current_weight,
  revision:b.saved?.revision||0,draft:b.saved?.draft||null,rework_id:b.rework_id||null,rework_from:b.rework_from||null,
  gold_percent:sampleFactors[b.kt],active_bag_count:data.bag?1:0,active_bag:data.bag?{...data.bag}:null,
  stock:["Gold","Cadmium"].map(material=>({material,karat:b.kt,balance_grams:data.stock[material][b.kt]})),finding_masters:masters};
}
function checkContext(c,b){
 if(!c||String(c.batch_id)!==String(b.id)||c.kt!==b.kt||!c.handoff_key||!c.snapshot_key||!isQty(c.revision)||
    !isQty(c.issued_pieces)||n(c.issued_pieces)<=0||!isWt(c.issued_weight)||n(c.issued_weight)<=0||
    !Array.isArray(c.stock)||!Array.isArray(c.finding_masters)||!isPercent(c.gold_percent)||!isQty(c.active_bag_count))
 throw new Error("Verified Buff handoff is incomplete. Refresh or request supervisor review.");
 return c;
}
function initialForm(ctx){
 const d=ctx.draft,form=blankForm(ctx);
 if(d&&d.handoff_key===ctx.handoff_key&&d.snapshot_key===ctx.snapshot_key&&present(d.revision)&&n(d.revision)===n(ctx.revision)-1){
  for(const k of Object.keys(form))if(!["issued_pieces","findings","losses","repair_enabled","confirm_weight_gain","rejected_metal_confirmed"].includes(k)&&d[k]!==null&&d[k]!==undefined)form[k]=String(d[k]);
  form.repair_enabled=d.repair_enabled===true;
  if(form.repair_enabled){form.findings=Array.isArray(d.findings)?d.findings.map(r=>({...finding(),...r})):[];form.losses=Array.isArray(d.losses)?d.losses.map(r=>({...lossRow(),...r})):[]}
 }
 // Locked to verified upstream count. Confirmation is always fresh after draft.
 form.issued_pieces=String(ctx.issued_pieces);form.confirm_weight_gain=false;form.rejected_metal_confirmed=false;
 if(!form.repair_enabled)for(const k of ["repair_issued_pieces","repair_issued_weight","repair_received_pieces","repair_received_weight"])form[k]="0";
 return form;
}
const masterFor=(ctx,id)=>ctx.finding_masters.find(m=>String(m.id)===String(id));
const balance=(ctx,m)=>ctx.stock.find(x=>x.material===m&&x.karat===ctx.kt)?.balance_grams;
const ready=d=>isQty(d.issued_pieces)&&isWt(d.issued_weight)&&isQty(d.good_pieces)&&isWt(d.good_weight)&&isQty(d.rejected_pieces)&&isWt(d.rejected_weight)&&
 (!d.repair_enabled||(isQty(d.repair_issued_pieces)&&isWt(d.repair_issued_weight)&&isQty(d.repair_received_pieces)&&isWt(d.repair_received_weight)&&d.findings.every(x=>isWt(x.issued_weight)&&isWt(x.received_weight))&&d.losses.every(x=>isWt(x.weight))));
function totals(ctx,d){
 const ip=n(ctx.issued_pieces),iw=mg(d.issued_weight),
  gp=n(d.good_pieces),gw=mg(d.good_weight),xp=n(d.rejected_pieces),xw=mg(d.rejected_weight),
  rip=d.repair_enabled?n(d.repair_issued_pieces):0,riw=d.repair_enabled?mg(d.repair_issued_weight):0,
  rrp=d.repair_enabled?n(d.repair_received_pieces):0,rrw=d.repair_enabled?mg(d.repair_received_weight):0,
  fi=d.repair_enabled?d.findings.reduce((s,r)=>s+mg(r.issued_weight),0):0,fr=d.repair_enabled?d.findings.reduce((s,r)=>s+mg(r.received_weight),0):0,
  buffLoss=iw-gw-xw-riw,repairLoss=riw+fi-rrw-fr,
  classified=d.repair_enabled?d.losses.reduce((s,r)=>s+mg(r.weight),0):0,
  scrap=xw+(d.repair_enabled?d.losses.filter(r=>r.loss_type==="Scrap").reduce((s,r)=>s+mg(r.weight),0):0),
  repairBuff=d.repair_enabled?d.losses.filter(r=>r.loss_type==="Buff Loss").reduce((s,r)=>s+mg(r.weight),0):0,
  // Fine gold is retained at full calculation precision; three decimals are display only.
  normalFine=Math.max(0,buffLoss)*n(ctx.gold_percent)/100000,
  repairFine=repairBuff*n(ctx.gold_percent)/100000,
  expectedFine=normalFine+repairFine,
  needs={Gold:0,Cadmium:0},returns={Gold:0,Cadmium:0};
 if(d.repair_enabled)for(const r of d.findings){const m=masterFor(ctx,r.finding_item_id)?.material;if(m==="Gold"||m==="Cadmium"){needs[m]+=mg(r.issued_weight);returns[m]+=mg(r.received_weight)}}
 // Integer milligrams preserve signed losses. Round percentages like SQL
 // round(numeric,2), including half away from zero for negative values.
 const percent=(num,den)=>den>0?Math.sign(num)*Math.round(Math.abs(num)*10000/den)/100:null;
 return {ip,iw:iw/1000,gp,gw:gw/1000,xp,xw:xw/1000,rip,riw:riw/1000,rrp,rrw:rrw/1000,
  fi:fi/1000,fr:fr/1000,repairBuff:repairBuff/1000,normalFine,repairFine,expectedFine,buffLoss:buffLoss/1000,buffPct:percent(buffLoss,iw),repairLoss:repairLoss/1000,repairPct:percent(repairLoss,riw+fi),
  classified:classified/1000,residual:(repairLoss-classified)/1000,scrap:scrap/1000,needs,returns,finalP:gp+rrp,finalW:(gw+rrw)/1000};
}
function verify(ctx,d){
 if(!isQty(d.issued_pieces)||n(d.issued_pieces)!==n(ctx.issued_pieces))return "Issued pieces are locked to the verified handoff.";
 if(!isWt(d.issued_weight)||n(d.issued_weight)<=0)return "Enter positive issued weight (up to 0.001 g).";
 if(mg(d.issued_weight)!==mg(ctx.issued_weight)&&!String(d.adjustment_reason||"").trim())return "Enter the reason for issued weight adjustment.";
 if(!ready(d))return "Enter all measured weights and whole piece counts; enter 0 if none.";
 const t=totals(ctx,d);
 if(t.gp+t.xp+t.rip!==t.ip)return "Good + rejected + repair-issued pieces must match locked issued pieces.";
 if((t.gp===0)!==(t.gw===0)||(t.xp===0)!==(t.xw===0))return "Good/rejected pieces and corresponding weights must agree.";
 if(t.xw>0&&d.rejected_metal_confirmed!==true)return "Confirm rejected weight is metal only; exclude stones from gold stock.";
 if(d.repair_enabled){
  if(t.rip<=0||t.riw<=0||t.rrp!==t.rip||t.rrw<=0)return "Internal repair issued and received pieces must match with positive measured weights.";
  for(const r of d.findings){const m=masterFor(ctx,r.finding_item_id);
   if(!m||!["Gold","Cadmium"].includes(m.material)||!isWt(r.issued_weight)||n(r.issued_weight)<=0||!isWt(r.received_weight)||mg(r.received_weight)>mg(r.issued_weight))return "Check finding selection, issued and returned weights.";
   if((!blank(r.issued_qty)&&!isQty(r.issued_qty))||(!blank(r.received_qty)&&!isQty(r.received_qty))||(!blank(r.issued_qty)&&n(r.received_qty)>n(r.issued_qty)))return "Check finding quantities.";
  }
  for(const m of ["Gold","Cadmium"])if(t.needs[m]>0&&(!present(balance(ctx,m))||n(balance(ctx,m))*1000+1e-6<t.needs[m]))return "Insufficient "+ctx.kt+" "+m+" stock.";
  if(d.losses.some(r=>!LOSS_TYPES.includes(r.loss_type)||!isWt(r.weight)))return "Enter a valid weight for every loss type or remove the row.";
  if(mg(t.classified)>Math.max(0,mg(t.repairLoss)))return "Repair loss breakup cannot exceed positive measured repair loss.";
 }else if(d.findings.length||d.losses.length||["repair_issued_pieces","repair_issued_weight","repair_received_pieces","repair_received_weight"].some(k=>!blank(d[k])&&n(d[k])!==0))return "Remove hidden repair measurements when repair is not selected.";
 if(t.expectedFine>0&&!bagValid(ctx))return "Exactly one active Buff Bag with a valid expected fine balance is required.";
 if(!isPercent(ctx.gold_percent))return "Active KT formula missing or invalid.";
 if((t.buffLoss<0||t.repairLoss<0)&&d.confirm_weight_gain!==true)return "Negative loss indicates measured weight gain. Recheck and confirm.";
 if(t.finalP<=0||t.finalW<=0)return "No surviving pieces for Final QC. Supervisor review required; nothing will post.";
 return "";
}
function pack(ctx,d){return {...d,issued_pieces:String(ctx.issued_pieces),findings:d.findings.map(r=>({...r})),losses:d.losses.map(r=>({...r})),handoff_key:ctx.handoff_key,snapshot_key:ctx.snapshot_key,revision:n(ctx.revision),gold_percent:n(ctx.gold_percent),buff_bag_id:ctx.active_bag?.id||null}}
function applySample(data,b,ctx,d,a){
 const current=data.batches.find(x=>x.id===b.id);
 if(!current||current.status!=="Buff")return data;
 const latest=sampleContext(current,data);
 if(latest.handoff_key!==ctx.handoff_key||latest.snapshot_key!==ctx.snapshot_key||latest.revision!==ctx.revision)return data;
 if(a==="DRAFT")return {...data,batches:data.batches.map(x=>x.id===b.id?{...x,saved:{revision:latest.revision+1,draft:pack(latest,d)}}:x)};
 if(a!=="COMPLETE"||verify(latest,d)||latest.gold_percent!==ctx.gold_percent||
   (totals(latest,d).expectedFine>0&&latest.active_bag?.id!==ctx.active_bag?.id))return data;
 const t=totals(latest,d),stock={Gold:{...data.stock.Gold},Cadmium:{...data.stock.Cadmium}},ledger=[...data.ledger],losses=[...data.losses],
  bag=data.bag?{...data.bag}:null;
 function move(m,dir,w,purpose,name){if(w<=0)return;const delta=(dir==="Stock In"?1:-1)*mg(w);
  stock[m][b.kt]=(mg(stock[m][b.kt])+delta)/1000;
  ledger.push({batch:b.batch_no,kt:b.kt,material:m,type:dir,weight:w,purpose,name})}
 if(t.buffLoss!==0)losses.push({batch:b.batch_no,kt:b.kt,type:"Buff Loss",source:"Normal Buff",weight:t.buffLoss,expectedFine:t.normalFine,
  bagId:t.buffLoss>0?bag.id:null,status:t.buffLoss>0?"Pending":"Not Applicable"});
 if(d.repair_enabled){
  for(const r of d.findings){const m=masterFor(latest,r.finding_item_id);move(m.material,"Stock Out",n(r.issued_weight),"Buff Repair Finding Issue",m.item_name);move(m.material,"Stock In",n(r.received_weight),"Buff Repair Finding Return",m.item_name)}
  for(const r of d.losses){const w=n(r.weight);if(w<=0)continue;if(r.loss_type==="Scrap")move("Gold","Stock In",w,"Buff Repair Loss Scrap","Scrap");
   else losses.push({batch:b.batch_no,kt:b.kt,type:r.loss_type,source:"Internal Repair",weight:w,status:r.loss_type==="Other"?"Classified only":"Pending",remarks:r.remarks,
    expectedFine:r.loss_type==="Buff Loss"?w*n(latest.gold_percent)/100:0,bagId:r.loss_type==="Buff Loss"?bag.id:null})}
 }
 if(t.expectedFine>0)bag.expected_fine_gold+=t.expectedFine;
 move("Gold","Stock In",t.xw,"Buff Rejection","Metal-only rejected pieces");
 return {...data,bag,gate:{...data.gate,active_bag_expected_fine:bag?.expected_fine_gold??null},stock,ledger,losses,
  batches:data.batches.map(x=>x.id===b.id?{...x,status:"Final Inspection QC",current_pieces:t.finalP,current_weight:t.finalW,saved:{revision:latest.revision+1,draft:null}}:x),
  handoff:{no:b.batch_no,kt:b.kt,...t,original_weight:n(latest.issued_weight),adjustment_reason:d.adjustment_reason,bagNo:bag?.bag_no,bagAfter:bag?.expected_fine_gold??null,
   goldAfter:stock.Gold[b.kt],cadAfter:stock.Cadmium[b.kt],hasRework:!!latest.rework_id}};
}
const checkbox=(label,checked,change)=>h("label",{className:"flex items-start gap-3 rounded-lg border border-[#d6e4db] bg-white p-3 text-sm font-semibold text-[#172d2b]"},h("input",{type:"checkbox",className:"mt-0.5 h-5 w-5 shrink-0 accent-[#17634e]",checked,onChange:x=>change(x.target.checked)}),e("span","",label));
function BuffForm({b,ctx,sample,onSample,gate,post,refresh}){
 const [d,setD]=useState(()=>initialForm(ctx)),[adjust,setAdjust]=useState(()=>mg(initialForm(ctx).issued_weight)!==mg(ctx.issued_weight)),
  [review,setReview]=useState(null),[attempt,setAttempt]=useState(false),[notice,setNotice]=useState("");
 const set=(k,v)=>setD(old=>({...old,[k]:v,...(!["confirm_weight_gain","rejected_metal_confirmed","polisher_name","remarks","adjustment_reason"].includes(k)?{confirm_weight_gain:false,rejected_metal_confirmed:false}:{})}));
 const changeRow=(key,i,k,v)=>setD(old=>({...old,confirm_weight_gain:false,[key]:old[key].map((r,j)=>j===i?{...r,[k]:v}:r)}));
 const add=(key,r)=>setD(old=>({...old,confirm_weight_gain:false,[key]:[...old[key],r]}));
 const remove=(key,i)=>setD(old=>({...old,confirm_weight_gain:false,[key]:old[key].filter((_,j)=>j!==i)}));
 const t=totals(ctx,d),isReady=ready(d),error=verify(ctx,d),hasGain=isReady&&(t.buffLoss<0||t.repairLoss<0),locked=postingLocked(post),enabled=bfEnabled(gate);
 function toggleAdjust(){if(adjust){setAdjust(false);setD(old=>({...old,issued_weight:fmt(ctx.issued_weight),adjustment_reason:"",confirm_weight_gain:false}))}else setAdjust(true)}
 function toggleRepair(){setD(old=>old.repair_enabled?{...old,repair_enabled:false,repair_issued_pieces:"0",repair_issued_weight:"0",repair_received_pieces:"0",repair_received_weight:"0",findings:[],losses:[],confirm_weight_gain:false}:{...old,repair_enabled:true,confirm_weight_gain:false})}
 const orderItems=detail("Order items",table(["Item","Sample / Die","Tree qty"],(b.casting_batch_items||[]).map(i=>[i.category||"—",(i.sample_unique_id||"—")+" · "+(i.die_no||"—"),i.selected_quantity??"—"])));
 const issueFindings=box("space-y-2",box("flex flex-wrap items-center justify-between gap-2",e("h3","font-bold","Findings issued"),button("+ Add finding",()=>add("findings",finding()),"secondary",!ctx.finding_masters.length)),
  !d.findings.length?txt(ui.subtle,"No findings issued."):null,
  ...d.findings.map((r,i)=>{const m=masterFor(ctx,r.finding_item_id);return h("div",{key:i,className:"space-y-3 rounded-lg border border-[#d9e4df] bg-[#f8faf8] p-3"},
   box("flex items-center justify-between",e("strong","text-sm","Finding "+(i+1)),button("Remove",()=>remove("findings",i),"danger")),
   field("Finding",select(r.finding_item_id,v=>changeRow("findings",i,"finding_item_id",v),ctx.finding_masters.map(m=>({value:m.id,label:m.item_name})),"Select finding"),m?ctx.kt+" "+m.material+" available: "+grams(balance(ctx,m.material)):"Select finding."),
   weight("Issued weight",r.issued_weight,v=>changeRow("findings",i,"issued_weight",v)),
   detail("Quantity & remarks",weight("Issued quantity",r.issued_qty,v=>changeRow("findings",i,"issued_qty",v),"pcs"),field("Remarks",input(r.remarks,v=>changeRow("findings",i,"remarks",v)))))}),box(ui.calc,line("Total findings issued",grams(t.fi),true)));
 const returnFindings=box("space-y-2",e("h3","font-bold","Findings returned"),
  !d.findings.length?txt(ui.subtle,"No findings to return."):null,
  ...d.findings.map((r,i)=>{const m=masterFor(ctx,r.finding_item_id);return h("div",{key:i,className:"space-y-3 rounded-lg border border-[#d9e4df] bg-[#f8faf8] p-3"},
   box("flex flex-wrap items-center justify-between gap-2",e("strong","text-sm",m?.item_name||"Finding "+(i+1)),txt(ui.subtle,m?ctx.kt+" "+m.material:"")),
   weight("Returned weight",r.received_weight,v=>changeRow("findings",i,"received_weight",v),"g","Enter 0 if no return."),
   detail("Returned quantity",weight("Returned quantity",r.received_qty,v=>changeRow("findings",i,"received_qty",v),"pcs")))}),box(ui.calc,line("Total findings returned",grams(t.fr),true)));
 const lossBreakup=box("space-y-2",box("flex items-center justify-between gap-2",e("h3","font-bold","Repair loss breakup"),button("+ Add loss type",()=>add("losses",lossRow()))),
  !d.losses.length?txt(ui.subtle,"Add measured recovery, if any."):null,
  ...d.losses.map((r,i)=>h("div",{key:i,className:"space-y-3 rounded-lg border border-[#d9e4df] bg-[#f8faf8] p-3"},
   box("flex items-center justify-between",e("strong","text-sm","Loss type"),button("Remove",()=>remove("losses",i),"danger")),
   field("Loss type",select(r.loss_type,v=>changeRow("losses",i,"loss_type",v),opts(LOSS_TYPES)),
    r.loss_type==="Buff Loss"?"Recovery → "+bagLabel(ctx):r.loss_type==="Ghis"?"Recovery → Ghis":r.loss_type==="Scrap"?"Stock in → "+ctx.kt+" Gold":"Separate repair loss record"),
   weight("Weight",r.weight,v=>changeRow("losses",i,"weight",v)),detail("Remarks",field("Remarks",input(r.remarks,v=>changeRow("losses",i,"remarks",v)))))));
 const issued=box("",box(ui.head+" bg-[#f3f7f4]",e("h2","","↗ Issued")),box(ui.body,
  adjust?box("space-y-3",readout("Original Stone Setting handoff",fmt(ctx.issued_weight),"g"),weight("Measured issued batch weight",d.issued_weight,v=>set("issued_weight",v)),
   field("Weight adjustment reason",input(d.adjustment_reason,v=>set("adjustment_reason",v),{placeholder:"Why does the measured weight differ?"}),"Required if issued weight changes.")):
   readout("Total batch weight",fmt(ctx.issued_weight),"g",ctx.source==="Rework"?"Verified rework handoff":"Automatically from Stone Setting"),
  readout("Issued pieces",count(ctx.issued_pieces),"pcs","Locked to verified handoff."),
  button(adjust?"Use automatic issued weight":"Adjust issued weight",toggleAdjust),e("div","border-t border-[#dfe7e2]"),
  field("Polisher name",input(d.polisher_name,v=>set("polisher_name",v)))));
 const received=box("",box(ui.head+" bg-[#e7f3ea]",e("h2","","↙ Received")),box(ui.body,
  weight("Good received weight",d.good_weight,v=>set("good_weight",v)),weight("Good received pieces",d.good_pieces,v=>set("good_pieces",v),"pcs"),
  box("grid grid-cols-2 gap-2",weight("Rejected pieces",d.rejected_pieces,v=>set("rejected_pieces",v),"pcs"),weight("Rejected metal weight",d.rejected_weight,v=>set("rejected_weight",v))),
  n(d.rejected_weight)>0?checkbox("I confirm this rejected weight is metal only; exclude stones from gold stock.",d.rejected_metal_confirmed,v=>set("rejected_metal_confirmed",v)):null,
  txt(ui.subtle,"Good received excludes internal repair and rejected pieces."),
  box(ui.calc,line("Buff loss",isReady?grams(t.buffLoss):"—",true),line("Buff loss percentage",isReady?pct(t.buffPct):"—",true))));
 const repairPanel=box(ui.card,box(ui.head,box("",e("h2","","Repair handling"),txt(ui.subtle,"Only pieces needing repair during Buff.")),button(d.repair_enabled?"Remove repair":"+ Add repair",toggleRepair,d.repair_enabled?"danger":"secondary")),
  d.repair_enabled?box("grid md:grid-cols-2 md:divide-x md:divide-[#d9e4df]",
   box("",box(ui.head+" bg-[#f3f7f4]",e("h3","","↗ Repair issued")),box(ui.body,weight("Repair issued pieces",d.repair_issued_pieces,v=>set("repair_issued_pieces",v),"pcs"),weight("Repair issued weight",d.repair_issued_weight,v=>set("repair_issued_weight",v)),issueFindings)),
   box("",box(ui.head+" bg-[#e7f3ea]",e("h3","","↙ Repair received")),box(ui.body,weight("Repaired pieces",d.repair_received_pieces,v=>set("repair_received_pieces",v),"pcs"),weight("Repaired weight",d.repair_received_weight,v=>set("repair_received_weight",v)),returnFindings,lossBreakup,
    box(ui.calc,line("Loss breakup total",grams(t.classified)),line("Unclassified repair loss",isReady?grams(t.residual):"—"),line("Repair loss",isReady?grams(t.repairLoss):"—",true),line("Repair loss percentage",isReady?pct(t.repairPct):"—",true))))):box(ui.body,txt(ui.subtle,"No repair entered.")));
 const bagPanel=box(ui.card,box(ui.head,e("h2","","Buff Bag"),e("span",bagValid(ctx)?ui.badge:"rounded-md bg-[#fff0d9] px-2 py-1 text-xs font-bold text-[#76531b]",bagLabel(ctx))),
  box(ui.body,box("grid gap-2 md:grid-cols-3",
    mini("Expected fine in bag",bagValid(ctx)?grams(ctx.active_bag.expected_fine_gold):"—"),
    mini("Expected fine from this batch",isReady?grams(t.expectedFine):"—"),
    mini("Expected fine after posting",isReady&&bagValid(ctx)?grams(n(ctx.active_bag.expected_fine_gold)+t.expectedFine):"—")),
   box(ui.calc,line("Normal positive Buff Loss",isReady?grams(Math.max(0,t.buffLoss)):"—"),line("Expected fine · normal Buff",isReady?grams(t.normalFine):"—"),
     line("Repair loss classified as Buff Loss",isReady?grams(t.repairBuff):"—"),line("Expected fine · repair Buff",isReady?grams(t.repairFine):"—"),
     line("Total expected fine credit",isReady?grams(t.expectedFine):"—",true)),
   txt(ui.subtle,ctx.kt+" fine factor: "+n(ctx.gold_percent).toFixed(1)+"% · Positive normal Buff Loss and repair Buff Loss enter the same bag. Ghis, Scrap and Other are separate."),
   !bagValid(ctx)?txt(ui.notice,"Positive Buff Loss requires exactly one valid active Buff Bag."):null));
 const summary=box(ui.card,box(ui.head,e("h2","","Buff summary")),box(ui.body,box("grid gap-2 md:grid-cols-3",
  mini("Good received",isReady?count(t.gp)+" pcs · "+grams(t.gw):"—"),mini("Repair received",count(t.rrp)+" pcs · "+grams(t.rrw)),mini("Ready for Final QC",isReady?count(t.finalP)+" pcs · "+grams(t.finalW):"—")),
  box(ui.calc,line("Rejected + repair scrap stock in · "+ctx.kt+" Gold",grams(t.scrap)),line("Buff loss",isReady?grams(t.buffLoss):"—",true),line("Buff loss percentage",isReady?pct(t.buffPct):"—",true),
   d.repair_enabled?line("Internal repair loss",isReady?grams(t.repairLoss):"—"):null,
   d.repair_enabled?line("Repair loss percentage",isReady?pct(t.repairPct):"—"):null),
  txt(ui.subtle,"Buff loss % = Buff loss ÷ issued batch weight. Repair % uses repair-issued weight + findings."),
  hasGain?box(ui.notice,txt("font-semibold","Negative loss means measured weight gain; it does not credit recovery."),checkbox("I have verified the measurements and confirm the signed weight gain.",d.confirm_weight_gain,v=>set("confirm_weight_gain",v))):null,
  (attempt||isReady)&&error?txt(ui.error,error):null,field("Remarks",h("textarea",{className:ui.input,rows:2,value:d.remarks,onChange:x=>set("remarks",x.target.value)}))));
 function request(action){if(locked)return;setNotice("");if(action==="COMPLETE"){setAttempt(true);if(error)return}setReview({action,d:structuredClone(d),title:action==="COMPLETE"?"Buff Done?":"Save Draft?",confirm:action==="COMPLETE"?"Save & move":"Save draft"})}
 function confirm(){
  if(!review||locked||(!sample&&!enabled))return;
  const a=review.action,values=review.d;
  try{
   const args=bfPayload(b,ctx,values,a);
   setReview(null);
   if(sample){onSample(b,ctx,values,a);return}
   post.submit("post_buff_v2",args,refresh);
  }catch(x){setNotice(err(x))}
 }
 const reviewT=review?totals(ctx,review.d):t,reviewD=review?.d||d;
 const reviewBody=review?box("space-y-2",e("strong","",b.batch_no+" · "+b.kt),review.action==="DRAFT"?txt("text-sm","Save measurements only. No inventory, loss or process movement."):
  box("",line("Issued weight",grams(reviewT.iw)),mg(reviewT.iw)!==mg(ctx.issued_weight)?box(ui.notice,txt("font-bold","Original "+grams(ctx.issued_weight)+" · Adjustment "+reviewD.adjustment_reason)):null,
   line("Gold scrap credit",grams(reviewT.scrap)),line("Expected fine · "+bagLabel(ctx),grams(reviewT.expectedFine),true),
   line("Buff loss",grams(reviewT.buffLoss)+" · "+pct(reviewT.buffPct)),reviewD.repair_enabled?line("Internal repair loss",grams(reviewT.repairLoss)+" · "+pct(reviewT.repairPct)):null,
   line("Move to Final QC",count(reviewT.finalP)+" pcs · "+grams(reviewT.finalW),true),(reviewT.buffLoss<0||reviewT.repairLoss<0)?txt(ui.notice,"Signed weight gain confirmed."):null)):null;
 return box("space-y-4",h(BatchHeader,{b,pieces:ctx.issued_pieces,source:ctx.source}),ctx.rework_id?txt(ui.notice,"Rework · "+(ctx.rework_from||"Previous process")+" → Buff"):null,
  box("grid grid-cols-2 gap-2 md:grid-cols-3",mini("Active Buff Bag",bagLabel(ctx)),mini(ctx.kt+" Gold available",grams(balance(ctx,"Gold"))),mini(ctx.kt+" Cadmium available",grams(balance(ctx,"Cadmium")))),
  h("fieldset",{disabled:locked,className:"space-y-4 min-w-0"},box(ui.card+" grid md:grid-cols-2 md:divide-x md:divide-[#d9e4df]",issued,received),repairPanel,bagPanel,summary),orderItems,
  box("flex flex-wrap justify-between gap-2",button("Save Draft",()=>request("DRAFT"),"secondary",locked),button("Buff Done · Move to Final QC →",()=>request("COMPLETE"),"primary",locked)),
  notice?txt(ui.error,notice):null,h(Modal,{review,close:()=>setReview(null),sample,enabled,busy:post.busy,disabled:locked,onConfirm:confirm},reviewBody));
}
function LiveForm({b,epoch,gate,post,refresh}){
 const [ctx,setCtx]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let alive=true;setBusy(true);setCtx(null);setError("");
  async function load(){try{const c=checkContext(unwrap(await supabase.rpc("get_buff_context_v2",{p_batch_id:b.id})),b);if(alive)setCtx(c)}catch(x){if(alive)setError(err(x))}finally{if(alive)setBusy(false)}}
  load();return()=>{alive=false}
 },[b.id,epoch]);
 if(busy)return box(ui.card+" p-5",txt(ui.subtle,"Verifying Buff handoff and inventory pools…"));
 if(error||!ctx)return box("space-y-3",h(BatchHeader,{b,pieces:null}),txt(ui.error,error||"Verified handoff is unavailable."));
 return h(BuffForm,{key:b.id+"|"+ctx.revision,b,ctx,sample:false,gate,post,refresh});
}
function Handoff({r,close}){
 return box(ui.card+" space-y-4 p-5",box(ui.calc,e("strong","text-lg","Buff Complete · Ready for Final Inspection QC"),txt("mt-1 text-sm",r.no+" · "+r.kt)),
  box("grid grid-cols-2 gap-2 md:grid-cols-3",mini("Pieces to Final QC",count(r.finalP)+" pcs"),mini("Weight to Final QC",grams(r.finalW)),mini("Buff loss",grams(r.buffLoss)+" · "+pct(r.buffPct)),
   mini("Total expected fine credited",grams(r.expectedFine)),mini("Scrap stock in",grams(r.scrap)),mini("Internal repair loss",grams(r.repairLoss))),
  box(ui.calc,line("Sample Buff Bag "+(r.bagNo||"—")+" expected fine",grams(r.bagAfter)),line("Sample "+r.kt+" Gold balance",grams(r.goldAfter)),line("Sample "+r.kt+" Cadmium balance",grams(r.cadAfter))),
  txt(ui.subtle,"Sample handoff only. No production or inventory data changed."),button("Back to Buff",close,"primary"));
}
function Workspace({data,setData,sample,busy,error,refresh,epoch,post}){
 const [query,setQuery]=useState(""),[kt,setKt]=useState("All"),[active,setActive]=useState(""),init=useRef(false);
 const waiting=(data?.batches||[]).filter(x=>x.status==="Buff");
 const list=waiting.filter(b=>(kt==="All"||b.kt===kt)&&[b.batch_no,customer(b),orderNo(b)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 useEffect(()=>{if(busy||!data)return;if(!init.current){init.current=true;const p=new URLSearchParams(window.location.search),id=p.get("batch"),target=list.find(b=>b.id===id||b.batch_no===id);setActive(target?.id||(id?"":list[0]?.id)||"")}
  else if(active&&!list.some(b=>b.id===active))setActive(sample?list[0]?.id||"":"")},[data,busy,query,kt,active]);
 const b=list.find(x=>x.id===active),ctx=sample&&b?sampleContext(b,data):null;
 return h(Shell,{sample,refresh,busy,gate:data?.gate,post},error?txt(ui.error,error):null,
  busy?txt(ui.subtle,"Loading Buff queue…"):!error?box("space-y-4",
   box("grid grid-cols-2 gap-2",mini("Batches ready for Buff",waiting.length),mini("Active bag expected fine",grams(data?.gate?.active_bag_expected_fine))),
   sample&&data?.handoff?h(Handoff,{r:data.handoff,close:()=>setData(old=>({...old,handoff:null}))}):box("space-y-4",
    box(ui.card+" grid gap-3 p-4 md:grid-cols-[1fr_150px_1.5fr]",field("Find batch / party / order",input(query,setQuery,{placeholder:"Search batch / party / order…"})),field("Karat",select(kt,setKt,opts(["All",...KTS]))),
     field("Select batch",select(active,setActive,list.map(x=>({value:x.id,label:x.batch_no+" · "+x.kt+" · "+customer(x)})),"Select batch",!list.length||postingLocked(post)))),
    !b?box(ui.card+" space-y-3 p-5",txt("text-sm text-[#526466]",list.length?"Select a batch.":"No matching batches waiting for Buff."),!sample&&!waiting.length?h("a",{href:href(true),className:ui.secondary},"Try sample preview"):null):
    sample?h(BuffForm,{key:b.id+"|"+ctx.revision,b,ctx,sample:true,gate:data.gate,post,refresh,onSample:(b,c,d,a)=>setData(old=>applySample(old,b,c,d,a))}):h(LiveForm,{key:b.id+"|"+epoch,b,epoch,gate:data.gate,post,refresh}))):null);
}
function Dataset({sample,user}){
 const post=usePosting(user.id,sample);
 const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(true),[epoch,setEpoch]=useState(0),seq=useRef(0);
 const refresh=useCallback(async()=>{const run=++seq.current;setBusy(true);setError("");try{const result=sample?sampleData():await loadLive();if(run===seq.current){setData(result);setEpoch(x=>x+1)}}
  catch(x){if(run===seq.current){setData(null);setError(err(x))}}finally{if(run===seq.current)setBusy(false)}},[sample]);
 useEffect(()=>{refresh();return()=>{seq.current++}},[refresh]);
 return h(Workspace,{data,setData,sample,busy,error,refresh,epoch,post});
}
export default function BuffV2(){
 const {user,loading}=useRequireAuth(),[sample,setSample]=useState(null);
 useEffect(()=>{setSample(new URLSearchParams(window.location.search).get("sample")==="1")},[]);
 if(loading||!user||sample===null)return e("main",ui.main,"Checking login…");
 return h(Dataset,{key:user.id+"|"+String(sample),sample,user});
}
