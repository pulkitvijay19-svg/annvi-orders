"use client";
import {createElement as h,useState,useEffect,useCallback,useRef} from "react";
import Link from "next/link";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";

const KTS=["9KT","14KT","18KT","20KT","22KT"];
const ROOT="/factory/rhodium-v2/dashboard";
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
const err=x=>x?.message||"Could not load Rhodium data. Refresh and try again.";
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

const isQty=x=>present(x)&&/^\d+$/.test(String(x))&&Number.isSafeInteger(n(x))&&n(x)>=0;
const isWt=x=>present(x)&&/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(String(x))&&Number.isSafeInteger(Math.round(n(x)*1000))&&n(x)>=0;
const mg=x=>Math.round(n(x)*1000);
const pct=x=>present(x)?n(x).toFixed(2)+" %":"—";
const customer=b=>unique((b.casting_batch_items||[]).map(i=>i.orders?.customer_name)).join(", ")||"—";
const orderNo=b=>unique((b.casting_batch_items||[]).map(i=>i.orders?.order_no)).join(", ")||"—";
// Request IDs must survive a reload or an ambiguous network response.
// Rhodium actions share the same per-user pending request.
const pendingKey=id=>"annvi-rhodium-v2-pending:"+id;
const allowedRpc=new Set(["post_rhodium_v2"]);
function isDefinitive(error){
 const code=String(error?.code||"");
 return /^[0-9A-Z]{5}$/.test(code)&&!["08","57","58","XX"].some(x=>code.startsWith(x));
}
function validJob(job){
 return !!job&&allowedRpc.has(job.rpc)&&typeof job.args?.p_request_id==="string"&&
 /^[0-9a-f-]{36}$/i.test(job.args.p_request_id)&&job.args.p_action==="COMPLETE"&&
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
   setMessage("Rhodium complete · Batch moved to Tag Print"+(data.already_posted?" (already saved; no duplicate)":""));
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






const rhEnabled=gate=>gate?.rhodium_v2_enabled===true&&gate?.final_qc_v2_enabled===true&&gate?.gold_master_active===true;
const postingLocked=post=>!post.ready||post.busy||!!post.pending;
function rhPayload(b,ctx,d,a="COMPLETE"){
 checkContext(ctx,b);
 if(a!=="COMPLETE")throw Error("Invalid Rhodium action. Only COMPLETE is supported.");
 const error=verify(ctx,d);
 if(error)throw Error(error);
 return {p_batch_id:b.id,p_action:a,p_payload:pack(ctx,d)};
}

// Display the committed order outcome, not a browser-side prediction.
function OrderReceipt({r}){
 const keys=["orders_ready_for_tag_print","orders_waiting_for_other_batches","orders_terminal_unchanged","orders_already_tag_print_but_pending"];
 if(!keys.every(k=>Array.isArray(r?.[k])))return txt(ui.notice,"Batch saved. Order status details unavailable; verify before releasing orders.");
 const [ready,pending,terminal,premature]=keys.map(k=>r[k].length);
 return box(ui.card+" p-3 space-y-2",e("strong","text-sm","Order status"),
  box("grid grid-cols-2 gap-2",mini("Ready for Tag Print",count(ready)),mini("Waiting for other batches",count(pending))),
  terminal?txt(ui.subtle,count(terminal)+" completed, delivered or cancelled order(s) left unchanged."):null,
  premature?txt(ui.notice,count(premature)+" order(s) were already marked Tag Print but have pending batches. Supervisor review required."):null);
}
function Shell({sample,refresh,busy,gate,post,children}){
 return e("main",ui.main,box("mx-auto max-w-7xl space-y-4",
  box("flex flex-wrap items-center justify-between gap-3",box("",txt("text-xs font-bold tracking-widest text-[#395c4c]","ANNVI GOLD · FACTORY"),e("h1","mt-1 text-2xl font-extrabold text-[#112725] md:text-3xl","Rhodium / Plating"),txt("mt-1 text-sm text-[#526466]","Record good received and rejected metal after plating.")),
   box("flex flex-wrap gap-2",button("Refresh",refresh,"secondary",busy||post.busy),link("Factory","/factory"))),
  box("flex flex-wrap gap-2 rounded-lg border border-[#d5e2d9] bg-white p-2",link("Final QC V2","/factory/final-qc-v2/dashboard"+(sample?"?sample=1":"")),link("Rhodium V2",href(sample),"primary")),
  box((sample||!rhEnabled(gate)?ui.notice:ui.calc)+" flex flex-wrap items-center justify-between gap-2",e("strong","",sample?"SAMPLE PREVIEW · Fictional data, local simulation only.":rhEnabled(gate)?"Rhodium · Live posting":"V2 rollout · Live data, posting restricted. Wait for coordinated activation."),h("a",{className:"font-bold underline",href:href(!sample)},sample?"Return to live data":"Try sample preview")),
  !sample?h(PostingStatus,{post,onSaved:refresh}):null,
  !sample&&post.result?.action==="COMPLETE"?h(OrderReceipt,{r:post.result}):null,
  !sample&&post.result?.action==="COMPLETE"?box("flex justify-end",link("Open Tag Print →","/factory/tag-print-v2/dashboard?batch="+encodeURIComponent(post.result.casting_batch_id),"primary")):null,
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
const checkbox=(label,checked,change)=>h("label",{className:"flex items-start gap-3 rounded-lg border border-[#d6e4db] bg-white p-3 text-sm font-semibold text-[#172d2b]"},h("input",{type:"checkbox",className:"mt-0.5 h-5 w-5 shrink-0 accent-[#17634e]",checked,onChange:x=>change(x.target.checked)}),e("span","",label));

const STAGE="Rhodium / Plating",NEXT="Tag Print";
const balance=ctx=>ctx.stock.find(x=>x.material==="Gold"&&x.karat===ctx.kt)?.balance_grams;
const blankForm=ctx=>({issued_pieces:String(ctx.issued_pieces),issued_weight:fmt(ctx.issued_weight),adjustment_reason:"",
 operator_name:"",received_pieces:"",received_weight:"",rejected_pieces:"0",rejected_weight:"0",
 remarks:"",rejected_metal_confirmed:false,confirm_weight_gain:false});
function sampleData(){
 const mk=(id,no,party,order,orderId,kt,qty,wt,items,extra={})=>({id,batch_no:no,kt,status:STAGE,current_pieces:qty,current_weight:wt,order_id:orderId,
  casting_batch_items:items.map(([category,design,die,q],i)=>({id:id+"-i"+i,order_id:orderId,category,sample_unique_id:design,die_no:die,selected_quantity:q,orders:{customer_name:party,order_no:order}})),...extra});
 // Fictional handoffs continue the Final QC V2 sample. A and D share an order.
 const a=mk("r1","CB-DEMO-01","Demo Jewels","ORD-DEMO-001","o1","18KT",8,19.85,[["Ring","RG-024","D-12",5],["Pendant","PD-013","D-32",3]],{sampleForm:{received_pieces:"8",received_weight:"19.800"}});
 const b=mk("r2","CB-DEMO-02","Sample Gold","ORD-DEMO-002","o2","20KT",4,14.55,[["Earring","ER-058","D-21",4],["Ring","RG-033","D-14",2]],{sampleForm:{received_pieces:"3",received_weight:"13.250",rejected_pieces:"1",rejected_weight:"1.200"}});
 const c=mk("r3","CB-DEMO-03","Test Ornaments","ORD-DEMO-003","o3","20KT",7,17.4,[["Pendant","PD-027","D-37",5],["Ring","RG-031","D-15",2]],{sampleForm:{received_pieces:"7",received_weight:"17.450"},source:"Rework",rework_id:"demo-rhodium-rework",rework_from:NEXT});
 const d=mk("r4","CB-DEMO-04","Demo Jewels","ORD-DEMO-001","o1","18KT",3,7.4,[["Ring","RG-071","D-44",3]],{sampleForm:{received_pieces:"3",received_weight:"7.380"}});
 return {batches:[a,b,c,d],orders:{o1:{no:"ORD-DEMO-001",status:STAGE},o2:{no:"ORD-DEMO-002",status:STAGE},o3:{no:"ORD-DEMO-003",status:STAGE}},gate:{rhodium_v2_enabled:false,gold_master_active:true},stock:{"9KT":2,"14KT":9.5,"18KT":40,"20KT":32.25,"22KT":1},ledger:[],results:[],handoff:null};
}
const batchOrderIds=b=>unique([b.order_id,...(b.casting_batch_items||[]).map(i=>i.order_id)]).sort();
const normalize=v=>String(v??"").trim().toUpperCase();
const isActive=b=>!b.casting_failed&&normalize(b.status)!=="CASTING FAILED";
const atTag=b=>["TAG PRINT","COMPLETED","DELIVERED"].includes(normalize(b.status));
const terminal=o=>["COMPLETED","DELIVERED","CANCELLED","CANCELED"].includes(normalize(o?.status));
async function loadLive(){
 const [batches,gate]=await Promise.all([
  all(()=>supabase.from("casting_batches").select("*,casting_batch_items(*,orders(order_no,customer_name))").eq("status",STAGE).order("created_at",{ascending:false}).order("id")),
  supabase.rpc("get_rhodium_v2_status").then(unwrap)
 ]);
 if(!gate||!["rhodium_v2_enabled","final_qc_v2_enabled","gold_master_active"].every(k=>typeof gate[k]==="boolean"))throw new Error("Rhodium V2 backend is not installed or available.");
 return {batches,gate,handoff:null};
}
function sampleContext(b,data){
 return {batch_id:b.id,batch_no:b.batch_no,kt:b.kt,source:b.source||"Final QC",handoff_key:"SAMPLE:"+b.id,
  snapshot_key:JSON.stringify([b.id,b.kt,b.current_pieces,b.current_weight,b.status,batchOrderIds(b)]),issued_pieces:b.current_pieces,issued_weight:b.current_weight,
  revision:0,rework_id:b.rework_id||null,rework_from:b.rework_from||null,order_ids:batchOrderIds(b),
  stock:[{material:"Gold",karat:b.kt,balance_grams:data.stock[b.kt]}]};
}
function checkContext(c,b){
 if(!c||String(c.batch_id)!==String(b.id)||c.kt!==b.kt||!c.handoff_key||!c.snapshot_key||!isQty(c.revision)||n(c.revision)!==0||
  !isQty(c.issued_pieces)||n(c.issued_pieces)<=0||!isWt(c.issued_weight)||n(c.issued_weight)<=0||!Array.isArray(c.stock)||!Array.isArray(c.order_ids)||!c.order_ids.length)
 throw new Error("Verified Rhodium handoff is incomplete. Refresh or request supervisor review.");
 return c;
}
function initialForm(ctx,b,sample){
 const d={...blankForm(ctx),...(sample?b.sampleForm||{}:{})};
 d.issued_pieces=String(ctx.issued_pieces);d.issued_weight=fmt(ctx.issued_weight);
 d.confirm_weight_gain=false;d.rejected_metal_confirmed=false;return d;
}
const ready=d=>isQty(d.issued_pieces)&&isWt(d.issued_weight)&&n(d.issued_weight)>0&&
 isQty(d.received_pieces)&&isWt(d.received_weight)&&isQty(d.rejected_pieces)&&isWt(d.rejected_weight);
function totals(ctx,d){
 const ip=n(ctx.issued_pieces),iw=mg(d.issued_weight),pp=n(d.received_pieces),pw=mg(d.received_weight),rp=n(d.rejected_pieces),rw=mg(d.rejected_weight);
 const diff=iw-pw-rw,lossPct=iw>0?Math.sign(diff)*Math.round(Math.abs(diff)*10000/iw)/100:null;
 return {ip,iw:iw/1000,pp,pw:pw/1000,rp,rw:rw/1000,checked:pp+rp,diff:diff/1000,lossPct,
  goldAfter:present(balance(ctx))?(n(balance(ctx))*1000+rw)/1000:null};
}
function verify(ctx,d){
 if(!isQty(d.issued_pieces)||n(d.issued_pieces)!==n(ctx.issued_pieces))return "Issued pieces are locked to the verified handoff.";
 if(!isWt(d.issued_weight)||n(d.issued_weight)<=0)return "Enter positive issued weight (up to 0.001 g).";
 if(mg(d.issued_weight)!==mg(ctx.issued_weight)&&!String(d.adjustment_reason||"").trim())return "Enter the reason for issued weight adjustment.";
 if(!ready(d))return "Enter measured weights and whole piece counts; enter 0 if none.";
 const t=totals(ctx,d);
 if((t.pp===0)!==(t.pw===0)||(t.rp===0)!==(t.rw===0))return "Received/rejected counts and corresponding weights must agree.";
 if(t.checked!==t.ip)return "Piece count mismatch: issued "+t.ip+"; received + rejected "+t.checked+". Reconcile before posting.";
 if(t.pp<=0||t.pw<=0)return "All pieces rejected. Supervisor review required. No stock or Tag Print posting.";
 if(t.rw>0&&d.rejected_metal_confirmed!==true)return "Confirm rejected weight is metal only; exclude stones from gold stock.";
 if(t.diff<0&&d.confirm_weight_gain!==true)return "Negative Rhodium loss means measured weight gain. Recheck and confirm.";
 return "";
}
function pack(ctx,d){return {...d,issued_pieces:String(ctx.issued_pieces),handoff_key:ctx.handoff_key,snapshot_key:ctx.snapshot_key,revision:n(ctx.revision)}}
function applySample(data,b,ctx,d){
 const current=data.batches.find(x=>x.id===b.id);
 if(!current||current.status!==STAGE)return data;
 const latest=sampleContext(current,data);
 if(latest.handoff_key!==ctx.handoff_key||latest.snapshot_key!==ctx.snapshot_key||latest.revision!==ctx.revision||verify(latest,d))return data;
 const t=totals(latest,d),stock={...data.stock},ledger=[...data.ledger];
 if(t.rw>0){stock[b.kt]=(mg(stock[b.kt])+mg(t.rw))/1000;ledger.push({batch:b.batch_no,kt:b.kt,material:"Gold",type:"Stock In",purpose:"Rhodium Rejection",weight:t.rw})}
 const batches=data.batches.map(x=>x.id===b.id?{...x,status:NEXT,current_pieces:t.pp,current_weight:t.pw}:x),orders={...data.orders};
 const orderStates=latest.order_ids.map(id=>{
  const o=orders[id];
  if(!o)return {id,no:id,status:"Missing order link",pending:true};
  const linked=batches.filter(x=>isActive(x)&&batchOrderIds(x).includes(id));
  const remaining=linked.filter(x=>!atTag(x));
  if(terminal(o))return {id,no:o.no,status:o.status,pending:false,terminal:true};
  if(remaining.length)return {id,no:o.no,status:o.status,pending:true,remaining:remaining.map(x=>x.batch_no)};
  orders[id]={...o,status:NEXT};return {id,no:o.no,status:NEXT,pending:false};
 });
 const r={no:b.batch_no,kt:b.kt,...t,originalWeight:n(latest.issued_weight),adjustment_reason:d.adjustment_reason,operator:d.operator_name,
  remarks:d.remarks,hasRework:!!latest.rework_id,goldAfter:stock[b.kt],payload:pack(latest,d),orderStates};
 return {...data,stock,ledger,orders,results:[...data.results,r],batches,handoff:r};
}
function RhodiumForm({b,ctx,sample,onSample,gate,post,refresh}){
 const [d,setD]=useState(()=>initialForm(ctx,b,sample)),[adjust,setAdjust]=useState(false),[review,setReview]=useState(null),[attempt,setAttempt]=useState(false),[notice,setNotice]=useState("");
 const set=(k,v)=>setD(old=>({...old,[k]:v,...(!["confirm_weight_gain","rejected_metal_confirmed","operator_name","remarks","adjustment_reason"].includes(k)?{confirm_weight_gain:false,rejected_metal_confirmed:false}:{})}));
 const t=totals(ctx,d),isReady=ready(d),error=verify(ctx,d),hasGain=isReady&&t.diff<0,locked=postingLocked(post),enabled=rhEnabled(gate);
 function toggleAdjust(){if(adjust){setAdjust(false);setD(old=>({...old,issued_weight:fmt(ctx.issued_weight),adjustment_reason:"",confirm_weight_gain:false,rejected_metal_confirmed:false}))}else setAdjust(true)}
 const orderItems=detail("Order items",table(["Item","Sample / Die","Tree qty"],(b.casting_batch_items||[]).map(i=>[i.category||"—",(i.sample_unique_id||"—")+" · "+(i.die_no||"—"),i.selected_quantity??"—"])));
 const issued=box("",box(ui.head+" bg-[#f3f7f4]",e("h2","","↗ Issued")),box(ui.body,
  adjust?box("space-y-3",readout(ctx.source==="Rework"?"Original rework handoff":"Original Final QC handoff",fmt(ctx.issued_weight),"g"),weight("Measured issued weight",d.issued_weight,v=>set("issued_weight",v)),
   field("Weight adjustment reason",input(d.adjustment_reason,v=>set("adjustment_reason",v),{placeholder:"Why does the measured weight differ?"}),"Required if issued weight changes.")):
   readout("Total batch weight",fmt(ctx.issued_weight),"g",ctx.source==="Rework"?"Verified rework handoff":"Automatically from Final QC"),
  readout("Issued pieces",count(ctx.issued_pieces),"pcs","Locked to verified handoff."),
  button(adjust?"Use automatic issued weight":"Adjust issued weight",toggleAdjust),
  e("div","border-t border-[#dfe7e2]"),field("Operator name",input(d.operator_name,v=>set("operator_name",v)))));
 const received=box("",box(ui.head+" bg-[#e7f3ea]",e("h2","","↙ Received")),box(ui.body,
  box("flex items-center justify-between gap-2",e("h3","font-bold","Good received pieces"),e("span",ui.badge,NEXT)),
  weight("Received weight",d.received_weight,v=>set("received_weight",v)),weight("Received pieces",d.received_pieces,v=>set("received_pieces",v),"pcs"),
  e("div","border-t border-[#dfe7e2]"),
  box("flex items-center justify-between gap-2",e("h3","font-bold","Rejected"),e("span",ui.badge,ctx.kt+" Gold")),
  weight("Rejected metal weight",d.rejected_weight,v=>set("rejected_weight",v),"g","Only rejected metal goes to same-karat Gold inventory."),
  weight("Rejected pieces",d.rejected_pieces,v=>set("rejected_pieces",v),"pcs"),
  n(d.rejected_weight)>0?checkbox("I confirm this rejected weight is metal only; exclude stones from gold stock.",d.rejected_metal_confirmed,v=>set("rejected_metal_confirmed",v)):null,
  box(ui.calc,line("Total checked pieces",isReady?count(t.checked)+" / "+count(t.ip)+" pcs":"—"),line("Rhodium difference / loss",isReady?grams(t.diff):"—",true),line("Loss / gain percentage",isReady?pct(t.lossPct):"—",true)),
  txt(ui.subtle,"Rhodium loss = issued weight − received weight − rejected metal weight. Difference is recorded separately from scrap."),
  hasGain?box(ui.notice,txt("font-semibold","Negative loss means measured weight gain."),checkbox("I have rechecked the measurements and confirm the signed weight gain.",d.confirm_weight_gain,v=>set("confirm_weight_gain",v))):null,
  (attempt||isReady)&&error?txt(ui.error,error):null,
  field("Remarks",h("textarea",{className:ui.input,rows:3,value:d.remarks,onChange:x=>set("remarks",x.target.value),placeholder:"Optional"}))));
 const summary=box(ui.card,box(ui.head,e("h2","","Rhodium handoff")),box(ui.body,
  box("grid gap-2 md:grid-cols-3",mini("Received to Tag Print",isReady?count(t.pp)+" pcs · "+grams(t.pw):"—"),
   mini("Rejected scrap stock in",isReady?grams(t.rw):"—"),mini(ctx.kt+" Gold stock after credit",isReady?grams(t.goldAfter):"—")),
  txt(ui.subtle,"Only good received pieces move forward. Count mismatch or no good pieces blocks posting."),
  txt(ui.subtle,"An order is ready for Tag Print only when all its active batches have reached Tag Print. Failed casting attempts are excluded."),
  !sample&&n(d.rejected_weight)>0&&gate?.gold_master_active!==true?txt(ui.notice,"Desired Karat Gold master is not active yet. Live credit will require activation at cutover."):null));
 function request(){if(locked)return;setNotice("");setAttempt(true);if(error)return;setReview({d:structuredClone(d),title:"Rhodium Done?",confirm:"Save & move"})}
 function confirm(){
  if(!review||locked||(!sample&&!enabled))return;
  try{
   const values=review.d,args=rhPayload(b,ctx,values);
   setReview(null);
   if(sample){onSample(b,ctx,values);return}
   post.submit("post_rhodium_v2",args,refresh);
  }catch(x){setNotice(err(x))}
 }
 const reviewT=review?totals(ctx,review.d):t,reviewD=review?.d||d;
 const reviewBody=review?box("space-y-2",e("strong","",b.batch_no+" · "+b.kt),
  line("Issued",count(reviewT.ip)+" pcs · "+grams(reviewT.iw)),mg(reviewT.iw)!==mg(ctx.issued_weight)?txt(ui.notice,"Original "+grams(ctx.issued_weight)+" · Adjustment: "+reviewD.adjustment_reason):null,
  line("Rejected metal",count(reviewT.rp)+" pcs · "+grams(reviewT.rw)),line("Gold stock credit",grams(reviewT.rw)),
  line("Rhodium difference",grams(reviewT.diff)+" · "+pct(reviewT.lossPct)),line("Move batch to Tag Print",count(reviewT.pp)+" pcs · "+grams(reviewT.pw),true),
  txt(ui.subtle,"Order release is checked separately for every linked order."),
  reviewT.diff<0?txt(ui.notice,"Signed weight gain confirmed."):null):null;
 return box("space-y-4",h(BatchHeader,{b,pieces:ctx.issued_pieces,source:ctx.source}),
  ctx.rework_id?txt(ui.notice,"Rework · "+(ctx.rework_from||"Previous process")+" → Rhodium"):null,
  h("fieldset",{disabled:locked,className:"space-y-4 min-w-0"},box(ui.card+" grid md:grid-cols-2 md:divide-x md:divide-[#d9e4df]",issued,received),summary),orderItems,
  box("flex justify-end",button("Rhodium Done · Move to Tag Print →",request,"primary",locked)),
  notice?txt(ui.error,notice):null,h(Modal,{review,close:()=>setReview(null),sample,enabled,busy:post.busy,disabled:locked,onConfirm:confirm},reviewBody));
}
function LiveForm({b,epoch,gate,post,refresh}){
 const [ctx,setCtx]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let alive=true;setBusy(true);setCtx(null);setError("");
  async function load(){try{const c=checkContext(unwrap(await supabase.rpc("get_rhodium_context_v2",{p_batch_id:b.id})),b);if(alive)setCtx(c)}catch(x){if(alive)setError(err(x))}finally{if(alive)setBusy(false)}}
  load();return()=>{alive=false}
 },[b.id,epoch]);
 if(busy)return box(ui.card+" p-5",txt(ui.subtle,"Verifying Final QC handoff and same-karat Gold inventory…"));
 if(error||!ctx)return box("space-y-3",h(BatchHeader,{b,pieces:null}),txt(ui.error,error||"Verified handoff is unavailable."));
 return h(RhodiumForm,{key:b.id+"|"+ctx.revision,b,ctx,sample:false,gate,post,refresh});
}
function Handoff({r,close}){
 return box(ui.card+" space-y-4 p-5",box(ui.calc,e("strong","text-lg","Rhodium Complete · Batch moved to Tag Print"),txt("mt-1 text-sm",r.no+" · "+r.kt)),
  box("grid grid-cols-2 gap-2 md:grid-cols-4",mini("Pieces to Tag Print",count(r.pp)+" pcs"),mini("Weight to Tag Print",grams(r.pw)),mini("Rhodium difference",grams(r.diff)+" · "+pct(r.lossPct)),
   mini("Rejected gold credited",grams(r.rw))),box(ui.calc,line("Sample "+r.kt+" Gold balance",grams(r.goldAfter))),
  box("space-y-2",e("h2","font-bold","Order status"),...r.orderStates.map(o=>box((o.pending?ui.notice:ui.calc)+" space-y-1",
    e("strong","",o.no+" · "+(o.pending?"Waiting for other batches":o.terminal?o.status:"Ready for Tag Print")),
    o.pending?txt("text-sm",o.remaining?.length?"Pending: "+o.remaining.join(", "):"Order requires review."):null))),
  txt(ui.subtle,"Sample handoff only. No production or inventory data changed."),button("Back to Rhodium",close,"primary"));
}
function Workspace({data,setData,sample,busy,error,refresh,epoch,post}){
 const [query,setQuery]=useState(""),[kt,setKt]=useState("All"),[active,setActive]=useState(""),init=useRef(false);
 const waiting=(data?.batches||[]).filter(x=>x.status===STAGE);
 const list=waiting.filter(b=>(kt==="All"||b.kt===kt)&&[b.batch_no,customer(b),orderNo(b)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 useEffect(()=>{if(busy||!data)return;if(!init.current){init.current=true;const p=new URLSearchParams(window.location.search),id=p.get("batch"),target=list.find(b=>b.id===id||b.batch_no===id);setActive(target?.id||(id?"":list[0]?.id)||"")}
  else if(active&&!list.some(b=>b.id===active))setActive(sample?list[0]?.id||"":"")},[data,busy,query,kt,active]);
 const b=list.find(x=>x.id===active),ctx=sample&&b?sampleContext(b,data):null;
 return h(Shell,{sample,refresh,busy,gate:data?.gate,post},error?txt(ui.error,error):null,
  busy?txt(ui.subtle,"Loading Rhodium queue…"):!error?box("space-y-4",
   sample&&data?.handoff?h(Handoff,{r:data.handoff,close:()=>setData(old=>({...old,handoff:null}))}):box("space-y-4",
    box(ui.card+" grid gap-3 p-4 md:grid-cols-[1fr_150px_1.5fr]",field("Find batch / party / order",input(query,setQuery,{placeholder:"Search batch / party / order…"})),field("Karat",select(kt,setKt,opts(["All",...KTS]))),
     field("Select batch",select(active,setActive,list.map(x=>({value:x.id,label:x.batch_no+" · "+x.kt+" · "+customer(x)})),"Select batch",!list.length||postingLocked(post)))),
    !b?box(ui.card+" space-y-3 p-5",txt("text-sm text-[#526466]",list.length?"Select a batch.":"No matching batches waiting for Rhodium."),!sample&&!waiting.length?h("a",{href:href(true),className:ui.secondary},"Try sample preview"):null):
    sample?h(RhodiumForm,{key:b.id+"|"+epoch,b,ctx,sample:true,gate:data.gate,post,refresh,onSample:(b,c,d)=>setData(old=>applySample(old,b,c,d))}):h(LiveForm,{key:b.id+"|"+epoch,b,epoch,gate:data.gate,post,refresh}))):null);
}
function Dataset({sample,user}){
 const post=usePosting(user.id,sample);
 const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(true),[epoch,setEpoch]=useState(0),seq=useRef(0);
 const refresh=useCallback(async()=>{const run=++seq.current;setBusy(true);setError("");try{const result=sample?sampleData():await loadLive();if(run===seq.current){setData(result);setEpoch(x=>x+1)}}
  catch(x){if(run===seq.current){setData(null);setError(err(x))}}finally{if(run===seq.current)setBusy(false)}},[sample]);
 useEffect(()=>{refresh();return()=>{seq.current++}},[refresh]);
 return h(Workspace,{data,setData,sample,busy,error,refresh,epoch,post});
}
export default function RhodiumV2(){
 const {user,loading}=useRequireAuth(),[sample,setSample]=useState(null);
 useEffect(()=>{setSample(new URLSearchParams(window.location.search).get("sample")==="1")},[]);
 if(loading||!user||sample===null)return e("main",ui.main,"Checking login…");
 return h(Dataset,{key:user.id+"|"+String(sample),sample,user});
}
