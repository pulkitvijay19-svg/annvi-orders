"use client";
import {createElement as h,useState,useEffect,useCallback,useRef} from "react";
import Link from "next/link";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";

const KTS=["9KT","14KT","18KT","20KT","22KT"];
const ROOT="/factory/pre-polish-v2/dashboard";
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
const err=x=>x?.message||"Could not load Pre Polish data. Refresh and try again.";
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
const PROCESS_TYPES=["Electro Polish","2C Polish"];
const APPROVED_SAMPLE_PCT={"9KT":38,"14KT":58.5,"18KT":75.2,"20KT":83.5,"22KT":91.8};
const blank=x=>x===null||x===undefined||x==="";
const isQty=x=>present(x)&&/^\d+$/.test(String(x))&&Number.isSafeInteger(n(x))&&n(x)>=0;
const isWt=x=>present(x)&&/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(String(x))&&Number.isSafeInteger(Math.round(n(x)*1000))&&n(x)>=0;
const isPercent=x=>present(x)&&n(x)>0&&n(x)<=100;
const mg=x=>Math.round(n(x)*1000);
const pct=x=>present(x)?n(x).toFixed(2)+" %":"—";
const customer=b=>unique((b.casting_batch_items||[]).map(i=>i.orders?.customer_name)).join(", ")||"—";
const orderNo=b=>unique((b.casting_batch_items||[]).map(i=>i.orders?.order_no)).join(", ")||"—";
const formFields=["process_type","operator","good_pieces","good_weight","repair_pieces","repair_weight","rejected_pieces","rejected_weight","remarks"];
const blankForm=()=>({process_type:"Electro Polish",operator:"",good_pieces:"",good_weight:"",repair_pieces:"0",repair_weight:"0",rejected_pieces:"0",rejected_weight:"0",remarks:""});
// Request IDs must survive a reload or an ambiguous network response.
// Pre Polish actions share the same per-user pending request.
const pendingKey=id=>"annvi-pre-polish-v2-pending:"+id;
const allowedRpc=new Set(["post_pre_polish_v2"]);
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
   setMessage((data.action==="COMPLETE"?"Pre Polish complete · Ready for Final Repair":"Pre Polish draft saved")+(data.already_posted?" (already saved; no duplicate)":""));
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



const ppEnabled=gate=>gate?.pre_polish_v2_enabled===true&&gate?.filing_v2_enabled===true&&gate?.desired_gold_master_active===true;
const postingLocked=post=>!post.ready||post.busy||!!post.pending;
function ppPayload(b,ctx,d,a){
 if(!ctx||ctx.batch_id!==b.id||!ctx.handoff_key||!isQty(ctx.revision)||!["DRAFT","COMPLETE"].includes(a))throw Error("Verified Pre Polish handoff changed. Refresh.");
 if(!PROCESS_TYPES.includes(d.process_type))throw Error("Select Electro Polish or 2C Polish.");
 const error=a==="COMPLETE"?verify(ctx,d):"";
 if(error)throw Error(error);
 return {p_batch_id:b.id,p_action:a,p_payload:pack(ctx,d)};
}

function Shell({sample,refresh,busy,gate,post,children}){
 return e("main",ui.main,box("mx-auto max-w-7xl space-y-4",
  box("flex flex-wrap items-center justify-between gap-3",box("",txt("text-xs font-bold tracking-widest text-[#395c4c]","ANNVI GOLD · FACTORY"),e("h1","mt-1 text-2xl font-extrabold text-[#112725] md:text-3xl","Pre Polish"),txt("mt-1 text-sm text-[#526466]","Electro Polish / 2C Polish")),
   box("flex flex-wrap gap-2",button("Refresh",refresh,"secondary",busy||post.busy),link("Factory","/factory"))),
  box("flex flex-wrap gap-2 rounded-lg border border-[#d5e2d9] bg-white p-2",link("Filing V2","/factory/filing-v2/dashboard"),link("Pre Polish V2",href(sample),"primary")),
  box((sample||!ppEnabled(gate)?ui.notice:ui.calc)+" flex flex-wrap items-center justify-between gap-2",e("strong","",sample?"SAMPLE PREVIEW · Fictional data, local simulation only.":ppEnabled(gate)?"Pre Polish · Live posting":"V2 rollout · Live data, posting restricted. Wait for coordinated activation."),h("a",{className:"font-bold underline",href:href(!sample)},sample?"Return to live data":"Try sample preview")),
  !sample?h(PostingStatus,{post,onSaved:refresh}):null,
  !sample&&post.result?.action==="COMPLETE"?box("flex justify-end",link("Open Final Repair →","/factory/final-repair-v2/dashboard?batch="+encodeURIComponent(post.result.casting_batch_id),"primary")):null,
  children),h(MobileBottomNav));
}
function Modal({review,close,onConfirm,sample,enabled,busy,disabled,children}){
 const ref=useRef(null);
 useEffect(()=>{if(review&&!ref.current?.open)ref.current?.showModal();if(!review&&ref.current?.open)ref.current.close()},[review]);
 return h("dialog",{ref,onCancel:x=>{if(busy)x.preventDefault();else close()},onClick:x=>{if(x.target===ref.current&&!busy)close()},className:"m-auto max-h-[85vh] w-[min(94vw,560px)] overflow-auto rounded-2xl border border-[#d2ded6] bg-white p-0 text-[#172d2b] shadow-2xl backdrop:bg-black/45 [color-scheme:light]"},
  review?box("",e("h2","border-b border-[#d9e4df] p-5 text-xl font-bold text-[#112725]",review.title),box("space-y-3 p-5",children,txt(ui.calc+" text-sm font-semibold",sample?"Sample only. Confirm simulates the action locally; no live data changes.":enabled?"Confirm after checking actual measurements.":"Posting disabled until coordinated rollout.")),
  box("flex flex-wrap justify-end gap-2 border-t border-[#d9e4df] bg-white p-4",button("Cancel",close,"secondary",busy),button(busy?"Saving…":review.confirm,onConfirm,"primary",busy||disabled||(!sample&&!enabled)))):null);
}
function sampleData(){
 const mk=(id,no,party,order,kt,pieces,weight,items,extra={})=>({id,batch_no:no,kt,status:"Pre Polish",current_pieces:pieces,current_weight:weight,source:"Filing",
  casting_batch_items:items.map(([category,design,die,q],i)=>({id:id+"-i"+i,category,sample_unique_id:design,die_no:die,selected_quantity:q,orders:{customer_name:party,order_no:order}})),...extra});
 const a=mk("c1","CB-DEMO-01","Demo Jewels","ORD-DEMO-001","18KT",9,22,[["Ring","RG-024","D-12",6],["Pendant","PD-013","D-32",4],["Earring","ER-058","D-21",2]]);
 const c=mk("c3","CB-DEMO-03","Test Ornaments","ORD-DEMO-003","20KT",8,19.4,[["Pendant","PD-027","D-37",5],["Ring","RG-031","D-15",3]]);
 a.saved={revision:1,draft:{...blankForm(),handoff_key:"SAMPLE:c1",revision:0,good_pieces:"7",good_weight:"18.500",repair_pieces:"1",repair_weight:"2.000",rejected_pieces:"1",rejected_weight:"0.800"}};
 c.saved={revision:1,draft:{...blankForm(),handoff_key:"SAMPLE:c3",revision:0,process_type:"2C Polish",good_pieces:"6",good_weight:"15.900",repair_pieces:"1",repair_weight:"2.000",rejected_pieces:"1",rejected_weight:"1.000"}};
 const batches=[a,mk("c2","CB-DEMO-02","Sample Gold","ORD-DEMO-002","18KT",6,17.2,[["Stud","ST-021","D-16",5],["Ring","RG-033","D-14",2]]),c,
  mk("c4","CB-DEMO-04","Sample Gold","ORD-DEMO-004","20KT",5,17.9,[["Ring","RG-031","D-15",5]],{source:"Rework",rework_id:"demo-rework",rework_from:"Final Repair"})];
 return {batches,gate:{pre_polish_v2_enabled:false,active_buff_bags:1},bag:{id:"demo-bag",bag_no:"BAG-DEMO-01",status:"Active",expected_fine_gold:1.25},stock:{"18KT":40,"20KT":30},losses:[],repairs:[],ledger:[],handoff:null};
}
async function loadLive(){
 const [batches,gate]=await Promise.all([
  all(()=>supabase.from("casting_batches").select("*,casting_batch_items(*,orders(order_no,customer_name))").eq("status","Pre Polish").order("created_at",{ascending:false}).order("id")),
  supabase.rpc("get_pre_polish_v2_status").then(unwrap)
 ]);
 if(!gate||!["pre_polish_v2_enabled","filing_v2_enabled","desired_gold_master_active"].every(k=>typeof gate[k]==="boolean"))throw new Error("Pre Polish V2 backend is not installed or available.");
 return {batches,gate,handoff:null};
}
function sampleContext(b,data){
 return {batch_id:b.id,batch_no:b.batch_no,kt:b.kt,source:b.source,handoff_key:"SAMPLE:"+b.id,
  revision:b.saved?.revision||0,draft:b.saved?.draft||null,issued_pieces:b.current_pieces,issued_weight:b.current_weight,
  rework_id:b.rework_id||null,rework_from:b.rework_from||null,gold_percent:APPROVED_SAMPLE_PCT[b.kt],
  active_bag_count:data.bag?.status==="Active"?1:0,active_bag:data.bag?.status==="Active"?data.bag:null};
}
function checkContext(c,b){
 if(!c||String(c.batch_id)!==String(b.id)||c.kt!==b.kt||!isQty(c.issued_pieces)||!isWt(c.issued_weight)||
  ((n(c.issued_pieces)===0)!==(n(c.issued_weight)===0))||!c.handoff_key||!isQty(c.revision)||!isQty(c.active_bag_count))
  throw new Error("Verified Pre Polish handoff is incomplete. Refresh or request supervisor review.");
 return c;
}
function initialForm(ctx){
 const out=blankForm(),d=ctx.draft;
 if(d&&d.handoff_key===ctx.handoff_key&&present(d.revision)&&n(d.revision)===n(ctx.revision)-1){
  for(const k of formFields)if(!blank(d[k]))out[k]=String(d[k]);else if(d[k]==="")out[k]="";
 }
 if(!PROCESS_TYPES.includes(out.process_type))out.process_type="Electro Polish";
 return out;
}
function allMeasured(d){return ["good","repair","rejected"].every(k=>isQty(d[k+"_pieces"])&&isWt(d[k+"_weight"]))}
function totals(ctx,d){
 const pieces=["good","repair","rejected"].reduce((z,k)=>z+n(d[k+"_pieces"]),0);
 const weightMg=["good","repair","rejected"].reduce((z,k)=>z+mg(d[k+"_weight"]),0);
 const lossMg=mg(ctx.issued_weight)-weightMg,loss=lossMg/1000;
 // Actual stock/loss arithmetic in integer milligrams; fine recovery uses
 // approved KT percent at full calculation precision (UI displays 3 decimals).
 const fine=d.process_type==="2C Polish"&&loss>0&&isPercent(ctx.gold_percent)?loss*n(ctx.gold_percent)/100:d.process_type==="2C Polish"&&loss>0?null:0;
 return {pieces,weight:weightMg/1000,loss,fine,lossPct:n(ctx.issued_weight)>0?Math.round(lossMg*10000/mg(ctx.issued_weight))/100:null};
}
function verify(ctx,d){
 if(!PROCESS_TYPES.includes(d.process_type))return "Select Electro Polish or 2C Polish.";
 if(!allMeasured(d))return "Enter all measured pieces and weights (0 if none). Use whole pieces and up to 0.001 g.";
 for(const k of ["good","repair","rejected"])if((n(d[k+"_pieces"])===0)!==(n(d[k+"_weight"])===0))return "Each output with pieces must have weight. Enter 0 for both when none.";
 const t=totals(ctx,d);
 if(t.pieces!==n(ctx.issued_pieces))return "Good + repair + rejected pieces must match issued pieces.";
 if(t.loss<0)return "Output weight exceeds issued weight. Recheck measurements.";
 if(d.process_type==="2C Polish"&&t.loss>0){
  const bag=ctx.active_bag;
  if(n(ctx.active_bag_count)!==1||!bag?.id||!String(bag.bag_no||"").trim()||bag.status!=="Active"||
   (!blank(bag.expected_fine_gold)&&(!present(bag.expected_fine_gold)||n(bag.expected_fine_gold)<0)))return "Exactly one valid active Buff Bag is required for positive 2C loss. Refresh or request review.";
  if(!isPercent(ctx.gold_percent))return "Active KT master recovery formula is missing or invalid.";
 }
 return "";
}
function pack(ctx,d){return {...Object.fromEntries(formFields.map(k=>[k,d[k]])),handoff_key:ctx.handoff_key,revision:n(ctx.revision),buff_bag_id:ctx.active_bag?.id||null,gold_percent:ctx.gold_percent??null}}
function applySample(data,b,ctx,d,action){
 const row=data.batches.find(x=>x.id===b.id);
 if(!row||row.status!=="Pre Polish")return data;
 const latest=sampleContext(row,data);
 if(latest.handoff_key!==ctx.handoff_key||latest.revision!==ctx.revision||!PROCESS_TYPES.includes(d.process_type))return data;
 if(action==="DRAFT")return {...data,batches:data.batches.map(x=>x.id===b.id?{...x,saved:{revision:n(latest.revision)+1,draft:pack(latest,d)}}:x)};
 if(action!=="COMPLETE"||verify(latest,d))return data;
 const t=totals(latest,d),newBag=d.process_type==="2C Polish"&&t.loss>0?{...data.bag,expected_fine_gold:n(data.bag.expected_fine_gold)+t.fine}:data.bag;
 if(d.process_type==="2C Polish"&&t.loss>0&&(latest.active_bag?.id!==ctx.active_bag?.id||latest.gold_percent!==ctx.gold_percent))return data;
 const credit=n(d.rejected_weight),balance=(mg(data.stock[b.kt])+mg(credit))/1000;
 const stock=credit>0?{...data.stock,[b.kt]:balance}:data.stock;
 const result={no:b.batch_no,kt:b.kt,type:d.process_type,pieces:n(d.good_pieces),weight:n(d.good_weight),repairPieces:n(d.repair_pieces),repairWeight:n(d.repair_weight),
  rejected:credit,loss:t.loss,lossPct:t.lossPct,fine:t.fine,bagAfter:newBag?.expected_fine_gold,stockAfter:stock[b.kt],hasRework:!!ctx.rework_id};
 return {...data,bag:newBag,stock,
  losses:t.loss>0?[...data.losses,{batch:b.batch_no,kt:b.kt,process:d.process_type,weight:t.loss,recovery:"Pending",bag:d.process_type==="2C Polish"?newBag.id:null,expectedFine:t.fine}]:data.losses,
  repairs:n(d.repair_pieces)>0?[...data.repairs,{batch:b.batch_no,pieces:n(d.repair_pieces),weight:n(d.repair_weight),status:"Pending"}]:data.repairs,
  ledger:credit>0?[...data.ledger,{kt:b.kt,batch:b.batch_no,material:"Gold",type:"Stock In",weight:credit}]:data.ledger,
  batches:data.batches.map(x=>x.id===b.id?{...x,status:"Final Repair",current_pieces:n(d.good_pieces),current_weight:n(d.good_weight),saved:{revision:n(latest.revision)+1,draft:null}}:x),handoff:result};
}
function BatchHeader({b,pieces,source}){
 return box(ui.card+" grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-[#d9e4df]",
  ...[["Batch no.",b.batch_no],["Customer",customer(b)],["Karat",b.kt],["No. of pieces",count(pieces)+" pcs"]].map(([l,v],i)=>box("min-w-0 p-4",txt(ui.subtle,l),e("strong","block break-words text-lg",v),i===1?txt(ui.subtle,orderNo(b)):null,i===3&&source?txt(ui.subtle,source):null)));
}
function PrePolishForm({b,ctx,sample,onSample,gate,post,refresh}){
 const [d,setD]=useState(()=>initialForm(ctx)),[review,setReview]=useState(null),[attempt,setAttempt]=useState(false),[notice,setNotice]=useState("");
 const set=(k,v)=>setD(old=>({...old,[k]:v}));
 const t=totals(ctx,d),error=verify(ctx,d),ready=allMeasured(d),is2C=d.process_type==="2C Polish",bag=ctx.active_bag;
 const locked=postingLocked(post),enabled=ppEnabled(gate);
 const group=(name,kind,hint)=>box("space-y-3 rounded-xl border border-[#d9e4df] bg-[#f8faf8] p-3",
  box("flex flex-wrap items-center justify-between gap-1",e("strong","text-sm",name),txt(ui.subtle,hint)),
  box("grid grid-cols-2 gap-2",weight("Pieces",d[kind+"_pieces"],v=>set(kind+"_pieces",v),"pcs"),weight("Weight",d[kind+"_weight"],v=>set(kind+"_weight",v))));
 const issued=box("",box(ui.head+" bg-[#f3f7f4]",e("h2","","↗ Issued")),box(ui.body,
  readout("Total weight",fmt(ctx.issued_weight),"g",ctx.source==="Rework"?"Verified rework handoff":"Automatically from Filing received weight"),
  readout("Pieces issued",count(ctx.issued_pieces),"pcs"),
  e("div","border-t border-[#dfe7e2]"),field("Process type",select(d.process_type,v=>set("process_type",v),opts(PROCESS_TYPES))),
  field("Operator / Karigar",input(d.operator,v=>set("operator",v))),
  is2C?box(n(ctx.active_bag_count)===1&&bag?.status==="Active"?ui.calc:ui.notice,
    e("strong","",n(ctx.active_bag_count)===1&&bag?.status==="Active"?"Active Buff Bag: "+bag.bag_no:"No unique active Buff Bag"),
    txt("mt-1 text-sm","2C loss is recorded for Buff Bag recovery."),
    n(ctx.active_bag_count)===1&&bag?.status==="Active"?line("Current expected fine",grams(bag.expected_fine_gold)):null,
    line("KT master recovery factor",isPercent(ctx.gold_percent)?pct(ctx.gold_percent):"—")):
   txt(ui.calc+" text-sm","Electro Polish loss is recorded separately for recovery.")));
 const received=box("",box(ui.head+" bg-[#e7f3ea]",e("h2","","↙ Received")),box(ui.body,
  group("Good pieces","good","Move to Final Repair"),group("Repair pieces","repair","Add to repair queue"),group("Rejected pieces","rejected","Same-karat Gold stock in"),
  box(ui.calc,line("Total accounted pieces",ready?count(t.pieces)+" / "+count(ctx.issued_pieces)+" pcs":"—"),
   line("Scrap stock in · "+ctx.kt+" Gold",optionalDisplay(d.rejected_weight)),line(d.process_type+" loss",ready?grams(t.loss):"—",true),
   is2C?line("Expected Fine Gold · Buff Bag",ready&&t.fine!==null&&t.loss>=0?grams(t.fine):"—"):null,
   line("Loss percentage",ready?pct(t.lossPct):"—",true)),
  (attempt||ready)&&error?txt(ui.error,error):null,field("Remarks",h("textarea",{className:ui.input,rows:2,value:d.remarks,onChange:x=>set("remarks",x.target.value)}))));
 function optionalDisplay(x){return isWt(x)?grams(x):"—"}
 function request(action){
  if(locked)return;setNotice("");
  if(action==="COMPLETE"){setAttempt(true);if(error)return}
  setReview({action,d:structuredClone(d),title:action==="COMPLETE"?"Pre Polish Done?":"Save Draft?",confirm:action==="COMPLETE"?"Save & move":"Save draft"});
 }
 function confirm(){
  if(!review||locked||(!sample&&!enabled))return;
  const a=review.action,values=review.d;
  try{
   const args=ppPayload(b,ctx,values,a);
   setReview(null);
   if(sample){onSample(b,ctx,values,a);return}
   post.submit("post_pre_polish_v2",args,refresh);
  }catch(x){setNotice(err(x))}
 }
 const reviewBody=review?box("",e("strong","",b.batch_no+" · "+b.kt+" · "+d.process_type),
  review.action==="DRAFT"?txt("text-sm","Save the current measurements as a draft. No stock, bag or repair movement."):
  box("",line("Good",count(d.good_pieces)+" pcs · "+grams(d.good_weight)),line("Repair queue",count(d.repair_pieces)+" pcs · "+grams(d.repair_weight)),
   line("Rejected scrap",count(d.rejected_pieces)+" pcs · "+grams(d.rejected_weight)),line("Loss",grams(t.loss)+" · "+pct(t.lossPct),true),
   is2C&&t.loss>0?line("Expected Fine Gold · "+(bag?.bag_no||"Buff Bag"),grams(t.fine)):null,txt(ui.subtle,"Move to Final Repair. Good output and pending repair output stay separate."))):null;
 return box("space-y-4",h(BatchHeader,{b,pieces:ctx.issued_pieces,source:ctx.source}),ctx.rework_id?txt(ui.notice,"Rework · "+(ctx.rework_from||"Previous process")+" → Pre Polish"):null,
  h("fieldset",{disabled:locked,className:ui.card+" grid min-w-0 md:grid-cols-2 md:divide-x md:divide-[#d9e4df]"},issued,received),notice?txt(ui.error,notice):null,
  detail("Order items",table(["Item","Sample / Die","Tree qty"],(b.casting_batch_items||[]).map(i=>[i.category||"—",(i.sample_unique_id||"—")+" · "+(i.die_no||"—"),i.selected_quantity??"—"]))),
  box("flex flex-wrap justify-between gap-2",button("Save Draft",()=>request("DRAFT"),"secondary",locked),button("Pre Polish Done · Move to Final Repair →",()=>request("COMPLETE"),"primary",locked)),
  h(Modal,{review,close:()=>setReview(null),sample,enabled,busy:post.busy,disabled:locked,onConfirm:confirm},reviewBody));
}
function LiveForm({b,epoch,gate,post,refresh}){
 const [ctx,setCtx]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState("");
 useEffect(()=>{
  let alive=true;setBusy(true);setCtx(null);setError("");
  async function load(){try{const c=checkContext(unwrap(await supabase.rpc("get_pre_polish_context_v2",{p_batch_id:b.id})),b);if(alive)setCtx(c)}catch(x){if(alive)setError(err(x))}finally{if(alive)setBusy(false)}}
  load();return()=>{alive=false}
 },[b.id,epoch]);
 if(busy)return box(ui.card+" p-5",txt(ui.subtle,"Verifying individual Pre Polish handoff…"));
 if(error||!ctx)return box("space-y-3",h(BatchHeader,{b,pieces:null}),txt(ui.error,error||"Verified handoff is unavailable."));
 return h(PrePolishForm,{key:b.id+"|"+ctx.revision,b,ctx,sample:false,gate,post,refresh});
}
function Handoff({r,close}){
 return box(ui.card+" p-5 space-y-4",box(ui.calc,e("strong","text-lg","Pre Polish Complete · Ready for Final Repair"),txt("mt-1 text-sm",r.no+" · "+r.kt+" · "+r.type)),
  box("grid grid-cols-2 gap-2 md:grid-cols-4",mini("Good pieces / weight",r.pieces+" pcs · "+grams(r.weight)),mini("Repair queue",r.repairPieces+" pcs · "+grams(r.repairWeight)),mini("Scrap stock in",grams(r.rejected)),mini("Loss recorded",grams(r.loss)+" · "+pct(r.lossPct))),
  r.type==="2C Polish"?box(ui.calc,line("Expected fine added to Buff Bag",grams(r.fine)),line("Sample bag expected fine after",grams(r.bagAfter),true)):r.loss>0?txt(ui.calc,"Electro Polish loss recorded for pending recovery."):txt(ui.calc,"No loss posted."),
  present(r.stockAfter)?line("Sample "+r.kt+" Gold available after",grams(r.stockAfter)):null,
  txt(ui.subtle,"Sample handoff only. Good pieces go to Final Repair; actual repair pieces stay in the repair queue."),
  button("Back to Pre Polish",close,"primary"));
}
function Workspace({data,setData,sample,busy,error,refresh,epoch,post}){
 const [query,setQuery]=useState(""),[kt,setKt]=useState("All"),[active,setActive]=useState(""),init=useRef(false);
 const waiting=(data?.batches||[]).filter(x=>x.status==="Pre Polish");
 const list=waiting.filter(b=>(kt==="All"||b.kt===kt)&&[b.batch_no,customer(b),orderNo(b)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 useEffect(()=>{
  if(busy||!data)return;
  if(!init.current){
   init.current=true;const q=new URLSearchParams(window.location.search),id=q.get("batch"),target=list.find(b=>b.id===id||b.batch_no===id);
   setActive(target?.id||(id?"":list[0]?.id)||"");
  }else if(active&&!list.some(b=>b.id===active))setActive(sample?list[0]?.id||"":"");
 },[data,busy,query,kt,active]);
 const b=list.find(x=>x.id===active),ctx=sample&&b?sampleContext(b,data):null;
 return h(Shell,{sample,refresh,busy,gate:data?.gate,post},error?txt(ui.error,error):null,
  busy?txt(ui.subtle,"Loading Pre Polish queue…"):!error?box("space-y-4",
   box("grid grid-cols-2 gap-2",mini("Batches ready for Pre Polish",waiting.length),mini("Active Buff Bags",sample?data?.bag?.status==="Active"?1:0:data?.gate?.active_buff_bags??"—")),
   sample&&data?.handoff?h(Handoff,{r:data.handoff,close:()=>setData(old=>({...old,handoff:null}))}):box("space-y-4",
    box(ui.card+" grid gap-3 p-4 md:grid-cols-[1fr_150px_1.5fr]",field("Find batch / party / order",input(query,setQuery,{placeholder:"Search batch / party / order…"})),field("Karat",select(kt,setKt,opts(["All",...KTS]))),
     field("Select batch",select(active,setActive,list.map(x=>({value:x.id,label:x.batch_no+" · "+x.kt+" · "+customer(x)})),"Select batch",!list.length||postingLocked(post)))),
    !b?box(ui.card+" space-y-3 p-5",txt("text-sm text-[#526466]",list.length?"Select a batch.":"No matching batches waiting for Pre Polish."),!sample&&!waiting.length?h("a",{href:href(true),className:ui.secondary},"Try sample preview"):null):
    sample?h(PrePolishForm,{key:b.id+"|"+ctx.revision,b,ctx,sample:true,gate:data.gate,post,refresh,onSample:(b,c,d,a)=>setData(old=>applySample(old,b,c,d,a))}):
    h(LiveForm,{key:b.id+"|"+epoch,b,epoch,gate:data.gate,post,refresh}))):null);
}
function Dataset({sample,user}){
 const post=usePosting(user.id,sample);
 const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(true),[epoch,setEpoch]=useState(0),seq=useRef(0);
 const refresh=useCallback(async()=>{const run=++seq.current;setBusy(true);setError("");try{const result=sample?sampleData():await loadLive();if(run===seq.current){setData(result);setEpoch(x=>x+1)}}
  catch(x){if(run===seq.current){setData(null);setError(err(x))}}finally{if(run===seq.current)setBusy(false)}},[sample]);
 useEffect(()=>{refresh();return()=>{seq.current++}},[refresh]);
 return h(Workspace,{data,setData,sample,busy,error,refresh,epoch,post});
}
export default function PrePolishV2(){
 const {user,loading}=useRequireAuth(),[sample,setSample]=useState(null);
 useEffect(()=>{setSample(new URLSearchParams(window.location.search).get("sample")==="1")},[]);
 if(loading||!user||sample===null)return e("main",ui.main,"Checking login…");
 return h(Dataset,{key:user.id+"|"+String(sample),sample,user});
}
