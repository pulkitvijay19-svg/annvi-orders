"use client";
import {createElement as h,useState,useEffect,useCallback,useRef} from "react";
import Link from "next/link";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";

const KTS=["9KT","14KT","18KT","20KT","22KT"];
const ROOT="/factory/tag-print-v2/dashboard";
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
const err=x=>x?.message||"Could not load Tag Print data. Refresh and try again.";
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
const STAGE="Tag Print",NEXT="Completed",SCALE_URL="http://localhost:5056/weight";
const money=v=>present(v)?"₹ "+Number(v).toFixed(2):"—";
const isMoney=v=>present(v)&&/^\d+(?:\.\d{1,2})?$/.test(String(v))&&Number(v)>=0&&Number(v)<1e12;
const norm=x=>String(x??"").trim().toUpperCase();
const terminal=o=>["COMPLETED","DELIVERED","CANCELLED","CANCELED"].includes(norm(o?.status));
const orderIds=b=>unique([b.order_id,...(b.casting_batch_items||[]).map(i=>i.order_id)]).sort();
const categories=b=>unique((b.casting_batch_items||[]).map(i=>String(i.category??"").trim())).sort();
const check=(label,on,change,disabled=false)=>h("label",{className:"flex items-start gap-3 rounded-lg border border-[#d6e4db] bg-white p-3 text-sm font-semibold"},h("input",{type:"checkbox",className:"mt-0.5 h-5 w-5 accent-[#17634e]",checked:on,disabled,onChange:x=>change(x.target.checked)}),e("span","",label));
// Request IDs must survive a reload or an ambiguous network response.
// Tag Print actions share the same per-user pending request.
const pendingKey=id=>"annvi-tag-print-v2-pending:"+id;
const allowedRpc=new Set(["post_tag_print_v2"]);
function isDefinitive(error){
 const code=String(error?.code||"");
 return /^[0-9A-Z]{5}$/.test(code)&&!["08","57","58","XX"].some(x=>code.startsWith(x));
}
function validJob(job){
 return !!job&&allowedRpc.has(job.rpc)&&typeof job.args?.p_request_id==="string"&&
 /^[0-9a-f-]{36}$/i.test(job.args.p_request_id)&&["PREPARE","CONFIRM","RETRY_PRINT","VOID_PENDING"].includes(job.args.p_action)&&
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
   let printNotice="";
   if(["PREPARE","RETRY_PRINT"].includes(data.action)){
    if(!isRetry&&data.already_posted===false&&data.print_dispatch_allowed===true){
     try{
      if(JSON.stringify(readPending(userId))!==JSON.stringify(job))throw Error("Pending request changed before dispatch.");
      const label=dispatchPayload(data,job);
      await printPhysical(label);
      printNotice="Printer accepted the job. Check the exact physical label before confirming stock.";
     }catch(x){printNotice="Print outcome uncertain: "+err(x)+" Inspect the printer and label. Do not dispatch automatically."}
    }else printNotice="Reservation saved. No printer dispatch on replay/recovery. Inspect the physical label or use Retry same QR.";
   }
   if(JSON.stringify(readPending(userId))===JSON.stringify(job))window.localStorage.removeItem(pendingKey(userId));
   setPending(null);stored=false;setResult(data);
   setMessage(data.action==="CONFIRM"?(data.batch_completed?"Batch complete · Finished stock created":"Tag confirmed · Finished stock created"):data.action==="VOID_PENDING"?"Pending QR voided. Prepare a new tag only after discarding the old label.":printNotice);
   try{await onSaved?.(data)}catch(x){setError("Saved successfully. Refresh the page: "+err(x))}
  }catch(x){
   setError(confirmed?"Saved successfully; pending request could not be cleared. Retry the same request or contact supervisor.":stored?err(x)+" · Retry the same request to verify the outcome.":err(x));
  }finally{lock.current=false;setBusy(false)}
 }
 function submit(rpc,args,onSaved,expectedLabel){
  if(sample||!ready||busy||pending||lock.current)return;
  try{
   const id=globalThis.crypto?.randomUUID?.();
   if(!id)throw Error("Secure browser context and valid request ID required.");
   return send({rpc,args:{...args,p_request_id:id},expectedLabel},onSaved,false)
  }catch(x){setError(err(x))}
 }
 function retry(onSaved){if(pending)return send(pending,onSaved,true)}
 return {pending,ready,busy,message,error,result,submit,retry};
}
function PostingStatus({post,onSaved}){
 return box("space-y-2",post.message?txt((/uncertain|No printer dispatch/.test(post.message)?ui.notice:ui.calc)+" text-sm font-semibold",post.message):null,
 post.error?txt(ui.error,post.error):null,
 post.pending?box("rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950",
  e("strong","","Pending posting confirmation"),txt("mt-1","Do not enter the same transaction again. Retry checks the database only; it never sends a printer job."),
  button(post.busy?"Checking…":"Retry same request",()=>post.retry(onSaved),"secondary",post.busy||!post.ready)):null);
}







const tpEnabled=gate=>gate?.tag_print_v2_enabled===true&&gate?.rhodium_v2_enabled===true&&gate?.sale_v2_enabled===true;
const postingLocked=post=>!post.ready||post.busy||!!post.pending;
const PRINT_URL="http://localhost:5055/print";
function tpPayload(b,ctx,a,payload){
 checkContext(ctx,b);
 const p=ctx.pending_reservation;
 if(a==="PREPARE"){
  if(p||n(payload.piece_no)!==n(ctx.next_piece_no))throw Error("Piece sequence changed; refresh.");
  const failure=validate(ctx,payload);if(failure)throw Error(failure);
  return {p_batch_id:b.id,p_action:a,p_payload:{handoff_key:ctx.handoff_key,snapshot_key:ctx.snapshot_key,piece_no:n(ctx.next_piece_no),brand:payload.brand.trim(),karat:payload.karat,category:payload.category,...(ctx.production_club?{club_source_choice:payload.club_source_choice}:{}),gross_weight:String(payload.gross_weight),less_weight:String(payload.less_weight),stone_charges:String(payload.stone_charges)}};
 }
 if(!["CONFIRM","RETRY_PRINT","VOID_PENDING"].includes(a)||!p||p.reservation_id!==payload.reservation_id||p.tag_id!==payload.tag_id)throw Error("Pending QR changed. Refresh.");
 const base={handoff_key:ctx.handoff_key,snapshot_key:ctx.snapshot_key,reservation_id:p.reservation_id,tag_id:p.tag_id};
 if(a==="CONFIRM"){if(payload.physical_label_confirmed!==true)throw Error("Verify exact physical QR.");base.physical_label_confirmed=true}
 else{if(payload.no_usable_label!==true||!String(payload.reason||"").trim())throw Error("Destroy any unusable prior label and record reason.");base.no_usable_label=true;base.reason=payload.reason.trim()}
 return {p_batch_id:b.id,p_action:a,p_payload:base};
}
// Exact already-reserved label data only. Never use the unsaved preview QR,
// and never send a print job on a replay or retry of an uncertain RPC.
function dispatchPayload(data,job){
 const a=job.args.p_action,p=job.args.p_payload,l=data.label_payload,expected=job.expectedLabel;
 if(!["PREPARE","RETRY_PRINT"].includes(a)||data.already_posted!==false||data.print_dispatch_allowed!==true||data.reservation_state!=="PRINT_PENDING"||!data.reservation_id||!/^AG[0-9A-F]{12}$/.test(data.tag_id)||l?.qr!==data.tag_id||!expected)
  throw Error("Printer authorization or reserved QR not verified.");
 if(a==="PREPARE"&&n(data.piece_no)!==n(p.piece_no))throw Error("Reserved piece changed.");
 if(a==="RETRY_PRINT"&&(data.reservation_id!==p.reservation_id||data.tag_id!==p.tag_id||expected.qr!==data.tag_id))throw Error("Reserved retry QR changed.");
 if(l.brand!==expected.brand||l.karat!==expected.karat||!isWt(l.gw)||n(l.gw)<=0||!isWt(l.lw)||n(l.lw)>n(l.gw)||!isWt(l.nw)||mg(l.nw)!==mg(l.gw)-mg(l.lw)||!isMoney(l.sc)||mg(l.gw)!==mg(expected.gw)||mg(l.lw)!==mg(expected.lw)||mg(l.nw)!==mg(expected.nw)||n(l.sc)!==n(expected.sc))throw Error("Reserved label measurements changed.");
 return {qr:l.qr,brand:l.brand,karat:l.karat,gw:fmt(l.gw),lw:fmt(l.lw),sc:n(l.sc),nw:fmt(l.nw)};
}
async function printPhysical(label){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
 try{
  const response=await fetch(PRINT_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(label),signal:ctrl.signal});
  const r=await response.json();
  if(!response.ok||r?.ok!==true)throw Error(r?.error||"Printer bridge did not confirm acceptance.");
 }finally{clearTimeout(timer)}
}
function LiveReceipt({r}){
 if(!r?.batch_completed)return null;
 return box(ui.card+" p-4 space-y-3",e("strong","text-lg","Batch Complete · Finished stock created"),
  box("grid grid-cols-2 md:grid-cols-4 gap-2",mini("Tags printed",count(r.confirmed_count)+" pcs"),mini("Final gross",grams(r.gross_weight)),mini("Final net",grams(r.net_weight)),mini("Stone charges",money(r.stone_charges))),
  txt(ui.subtle,"Orders completed: "+(Array.isArray(r.orders_completed)?r.orders_completed.length:"—")+" · Waiting: "+(Array.isArray(r.orders_waiting)?r.orders_waiting.length:"—")),
  txt(ui.subtle,"Tags are unallocated. Assign party in Sale."));
}

function Shell({sample,refresh,busy,gate,post,children}){
 return e("main",ui.main,box("mx-auto max-w-[1180px] space-y-4",
  box("flex flex-wrap items-center justify-between gap-3",box("",e("h1","text-2xl font-extrabold text-[#112725] md:text-3xl","Tag Print"),txt("mt-1 text-sm text-[#526466]","Weigh each piece, print its tag and add it to finished inventory.")),
   box("flex gap-2",button("Refresh",refresh,"secondary",busy||post.busy),link("Factory","/factory"))),
  box("flex flex-wrap items-center justify-between gap-2 text-xs text-[#526466]",
   e("span","",sample?"Sample preview · No actual printing or stock entry.":tpEnabled(gate)?"Live Tag Print · Verify every physical label":"V2 rollout · Printing and posting restricted."),
   h("a",{className:"font-bold text-[#17634e] underline",href:href(!sample)},sample?"Return to live data":"Try sample preview")),
  !sample&&!tpEnabled(gate)?txt(ui.notice,"Wait for coordinated activation of Rhodium, Tag Print and Sale V2."):null,
  !sample?h(PostingStatus,{post,onSaved:refresh}):null,
  !sample&&post.result?.batch_completed?h(LiveReceipt,{r:post.result}):null,
  children),h(MobileBottomNav));
}
function Modal({review,close,onConfirm,sample,enabled,busy,disabled,children}){
 const ref=useRef(null);
 useEffect(()=>{if(review&&!ref.current?.open)ref.current?.showModal();if(!review&&ref.current?.open)ref.current.close()},[review]);
 return h("dialog",{ref,onCancel:x=>{if(busy)x.preventDefault();else close()},onClick:x=>{if(x.target===ref.current&&!busy)close()},className:"m-auto max-h-[85vh] w-[min(94vw,560px)] overflow-auto rounded-2xl border border-[#d2ded6] bg-white p-0 text-[#172d2b] shadow-2xl backdrop:bg-black/45 [color-scheme:light]"},
  review?box("",e("h2","border-b border-[#d9e4df] p-5 text-xl font-bold text-[#112725]",review.title),box("space-y-3 p-5",children,txt(ui.calc+" text-sm font-semibold",sample?"Sample only. This action does not use your printer or change your database.":enabled?"Check the label and measurements before continuing.":"Posting disabled until coordinated rollout.")),
  box("flex flex-wrap justify-end gap-2 border-t border-[#d9e4df] bg-white p-4",button("Cancel",close,"secondary",busy),button(busy?"Working…":review.confirm,onConfirm,"primary",busy||disabled||(!sample&&!enabled)))):null);
}

// Actual version-1 L / byte-mode QR (14 ASCII chars). No new dependency or
// external image service. The quiet zone is rendered with the grid.
function qrMatrix(value){
 if(!/^AG[0-9A-F]{12}$/.test(value||""))return null;
 const bits=[];function push(v,k){for(let i=k-1;i>=0;i--)bits.push((v>>>i)&1)}
 push(4,4);push(value.length,8);for(const c of value)push(c.charCodeAt(0),8);
 for(let i=0;i<Math.min(4,152-bits.length);i++)bits.push(0);
 while(bits.length%8)bits.push(0);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((v,b)=>(v<<1)|b,0));
 for(let i=0;data.length<19;i++)data.push(i%2?0x11:0xec);
 function mul(a,b){let z=0;for(let i=7;i>=0;i--)z=((z<<1)^((z>>>7)*0x11d))^(((b>>>i)&1)*a);return z}
 const div=[0,0,0,0,0,0,1];let root=1;
 for(let i=0;i<7;i++){for(let j=0;j<7;j++){div[j]=mul(div[j],root);if(j<6)div[j]^=div[j+1]}root=mul(root,2)}
 const rem=Array(7).fill(0);
 for(const b of data){const f=b^rem.shift();rem.push(0);for(let j=0;j<7;j++)rem[j]^=mul(div[j],f)}
 const code=[...data,...rem].flatMap(b=>Array.from({length:8},(_,i)=>(b>>>(7-i))&1));
 const m=Array.from({length:21},()=>Array(21).fill(null));
 const set=(r,c,v)=>{if(r>=0&&r<21&&c>=0&&c<21)m[r][c]=v?1:0};
 for(const [r,c] of [[3,3],[3,17],[17,3]])for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){const d=Math.max(Math.abs(x),Math.abs(y));set(r+y,c+x,d!==2&&d!==4)}
 for(let i=8;i<13;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
 const f=0x77c4,bit=i=>(f>>>i)&1;
 for(let i=0;i<=5;i++)set(i,8,bit(i));set(7,8,bit(6));set(8,8,bit(7));set(8,7,bit(8));
 for(let i=9;i<15;i++)set(8,14-i,bit(i));for(let i=0;i<8;i++)set(8,20-i,bit(i));
 for(let i=8;i<15;i++)set(6+i,8,bit(i));set(13,8,1);
 let k=0,up=true;
 for(let right=20;right>=1;right-=2){if(right===6)right=5;
  for(let v=0;v<21;v++){const r=up?20-v:v;for(let j=0;j<2;j++){const c=right-j;if(m[r][c]===null)set(r,c,(code[k++]||0)^((r+c)%2===0?1:0))}}
  up=!up;
 }
 return m;
}
function QR({value,size=87}){
 const m=qrMatrix(value);
 if(!m)return box("flex h-20 w-20 shrink-0 items-center justify-center rounded border border-dashed border-slate-400 bg-white p-1 text-center text-[10px] font-bold text-slate-600","QR after reservation");
 return h("div",{role:"img","aria-label":"QR "+value,style:{width:size,height:size,display:"grid",gridTemplateColumns:"repeat(29,1fr)",gridTemplateRows:"repeat(29,1fr)",backgroundColor:"#fff",padding:0,flexShrink:0}},
 ...Array.from({length:29*29},(_,i)=>{const r=Math.floor(i/29)-4,c=i%29-4;return h("span",{key:i,style:{backgroundColor:(r>=0&&r<21&&c>=0&&c<21&&m[r][c])?"#000":"#fff"}})}));
}
const fromLabel=p=>({brand:p.brand,karat:p.karat,gross_weight:String(p.gw),less_weight:String(p.lw),stone_charges:String(p.sc),category:p.category||""});
const blank=ctx=>({brand:"Annvi Gold",karat:ctx.kt,club_source_choice:"",category:ctx.category_options.length===1?ctx.category_options[0]:"",gross_weight:"",less_weight:"0.000",stone_charges:"0"});
function net(d){return isWt(d.gross_weight)&&isWt(d.less_weight)&&mg(d.less_weight)<=mg(d.gross_weight)?(mg(d.gross_weight)-mg(d.less_weight))/1000:null}
function validate(ctx,d){
 if(!String(d.brand||"").trim()||String(d.brand).trim().length>80)return "Enter a valid brand.";
 if(!KTS.includes(d.karat))return "Select karat.";
 if(!ctx.category_options.includes(d.category))return "Select the actual jewellery category.";
 if(ctx.production_club){
  if(d.karat!==ctx.kt)return "Use the club karat.";
  if(!d.club_source_choice)return "Select the source line, or Unknown if the actual source cannot be identified.";
  if(d.club_source_choice!=="UNKNOWN"&&!ctx.club_sources?.some(x=>x.id===d.club_source_choice&&x.category===d.category))return "Select a verified source line and category.";
  const src=ctx.club_sources?.find(x=>x.id===d.club_source_choice);
  if(src&&ctx.confirmed_tags.filter(p=>p.club_source_item_id===src.id).length>=n(src.planned_qty))return "Source planned count reached; check the physical piece.";
 }
 if(!isWt(d.gross_weight)||n(d.gross_weight)<=0||n(d.gross_weight)>=1e9)return "Enter positive gross weight (up to 0.001 g).";
 if(!isWt(d.less_weight)||n(d.less_weight)>n(d.gross_weight))return "Less weight cannot exceed gross weight.";
 if(!isMoney(d.stone_charges))return "Enter valid stone charges (0 if none, up to 2 decimals).";
 return "";
}
const labelPayload=(id,d)=>({qr:id,brand:d.brand.trim(),karat:d.karat,gw:fmt(d.gross_weight),lw:fmt(d.less_weight),sc:n(d.stone_charges),nw:fmt(net(d))});
function LabelPreview({tag,d,sample}){
 return box("space-y-2",box("flex items-center justify-between gap-2",e("h3","text-sm font-bold","Tag preview"),txt(ui.subtle,"Illustrative label")),
  box("flex min-h-[85px] w-full max-w-[520px] overflow-hidden rounded-md border border-[#c7cfca] bg-white text-[#111b16]",
    box("flex min-w-0 flex-[1.5] items-stretch p-1.5 max-[660px]:flex-[1.65]",
     box("flex min-w-0 flex-1 items-center gap-1 border-r border-dashed border-[#cdd3ce] pr-1",
      tag?h(QR,{value:tag,size:41}):box("flex h-[41px] w-[41px] shrink-0 items-center justify-center rounded border border-dashed border-[#cdd3ce] text-[9px] text-[#526466]","QR"),
      box("min-w-0 break-all text-[9px] leading-tight",e("strong","block",d.brand||"Annvi Gold"),e("strong","block text-[11px]",d.karat||"—"),txt("mt-1 text-[7px]",tag||"Auto"))),
     box("flex min-w-0 flex-1 flex-col justify-center gap-0.5 pl-1.5 text-[9px] font-bold tabular-nums",
      e("span","","GW "+(isWt(d.gross_weight)?fmt(d.gross_weight):"—")),e("span","","LW "+(isWt(d.less_weight)?fmt(d.less_weight):"—")),
      e("span","","NW "+(net(d)!==null?fmt(net(d)):"—")),e("span","","SC "+(isMoney(d.stone_charges)?n(d.stone_charges).toFixed(2):"—")))),
    box("flex flex-1 items-center justify-center border-l border-dashed border-[#abb6ad] bg-[#f3f4f3] px-1 text-center text-[10px] tracking-wide text-[#64736b] max-[660px]:flex-[.35]","TAG TAIL")));
}
function useScale(sample){
 const [s,setS]=useState({weight:null,ok:false}),[demo,setDemo]=useState("2.345");
 useEffect(()=>{if(sample)return;let alive=true,timer,ctrl,deadline;
  async function read(){ctrl=new AbortController();deadline=setTimeout(()=>ctrl.abort(),2000);
   try{const r=await fetch(SCALE_URL,{cache:"no-store",signal:ctrl.signal});const d=await r.json();
    if(alive){const v=d?.weight;setS(d?.ok&&present(v)&&n(v)>=0?{ok:true,weight:fmt(v)}:{ok:false,weight:null})}
   }catch{if(alive)setS({ok:false,weight:null})}finally{clearTimeout(deadline);if(alive)timer=setTimeout(read,700)}
  }
  read();return()=>{alive=false;clearTimeout(timer);clearTimeout(deadline);ctrl?.abort()}
 },[sample]);
 return sample?{ok:isWt(demo),weight:isWt(demo)?fmt(demo):null,demo,setDemo}:s;
}
function ScaleCard({s,sample}){
 return box(ui.card+" flex items-center justify-between gap-3 px-4 py-4 md:px-5",
  box("min-w-0",box("flex flex-wrap items-center gap-2",e("h2","text-sm font-bold","Live scale"),e("span","rounded-md bg-[#e5f1e8] px-2 py-1 text-xs font-semibold text-[#17634e]",sample?"Demo scale":s.ok?"Connected":"Unavailable")),
   box("mt-1 text-[30px] font-extrabold leading-tight tracking-tight tabular-nums text-[#17634e] md:text-[34px]",s.ok?fmt(s.weight):"—",e("small","ml-1 text-sm font-semibold","g"))),
  sample?box("w-[45%] max-w-[190px]",weight("Simulate scale reading",s.demo,s.setDemo)):!s.ok?txt(ui.subtle,"Enter weight manually."):null);
}
async function loadLive(){
 const [batches,gate]=await Promise.all([
  all(()=>supabase.from("casting_batches").select("*,casting_batch_items(category)").eq("status",STAGE).order("created_at",{ascending:false}).order("id")),
  supabase.rpc("get_tag_print_v2_status").then(unwrap)
 ]);
 if(!gate||!["tag_print_v2_enabled","rhodium_v2_enabled","sale_v2_enabled"].every(k=>typeof gate[k]==="boolean"))throw new Error("Tag Print V2 backend is not installed or available.");
 return {batches,gate,handoff:null};
}
function sampleData(){
 const mk=(id,no,kt,q,w,cats,o,extra={})=>({id,batch_no:no,kt,status:STAGE,current_pieces:q,current_weight:w,order_id:o,
  casting_batch_items:cats.map(category=>({category,order_id:o})),...extra});
 const batches=[mk("t1","CB-DEMO-01","18KT",8,19.8,["Ring","Pendant"],"o1"),mk("t2","CB-DEMO-02","20KT",3,13.25,["Earring","Ring"],"o2"),
  mk("t3","CB-DEMO-03","20KT",7,17.45,["Pendant","Ring"],"o3",{rework_id:"demo-tag-rework",rework_from:"Tag Print"}),
  mk("t4","CB-DEMO-04","18KT",3,7.38,["Ring"],"o1")];
 return {batches,gate:{tag_print_v2_enabled:false,sale_v2_enabled:false},orders:{o1:{status:STAGE},o2:{status:STAGE},o3:{status:STAGE}},
  reservations:[],printed:[],inventory:[],serial:1,handoff:null};
}
function sampleContext(b,data){
 const confirmed=data.reservations.filter(p=>p.batch_id===b.id&&p.state==="CONFIRMED").sort((a,b)=>a.piece_no-b.piece_no);
 const pending=data.reservations.find(p=>p.batch_id===b.id&&p.state==="PRINT_PENDING");
 const sum=k=>confirmed.reduce((a,p)=>a+mg(p[k]),0)/1000;
 const category_options=categories(b);
 return {batch_id:b.id,batch_no:b.batch_no,kt:b.kt,handoff_key:"DEMO:"+b.id,snapshot_key:JSON.stringify([b.id,b.status,b.current_pieces,b.current_weight,b.kt,orderIds(b),category_options]),
  expected_pieces:b.current_pieces,rhodium_received_weight:b.current_weight,category_options:category_options.length?category_options:["Jewellery"],
  confirmed_count:confirmed.length,next_piece_no:confirmed.length+1,confirmed_tags:confirmed,pending_reservation:pending||null,
  gross_weight:sum("gross_weight"),less_weight:sum("less_weight"),net_weight:sum("net_weight"),stone_charges:confirmed.reduce((a,p)=>a+Math.round(n(p.stone_charges)*100),0)/100,
  linked_order_ids_for_status_only:orderIds(b),rework_id:b.rework_id||null,rework_from:b.rework_from||null};
}
function checkContext(c,b){
 if(!c||c.batch_id!==b.id||c.kt!==b.kt||!c.handoff_key||!c.snapshot_key||
  !isQty(c.expected_pieces)||n(c.expected_pieces)<=0||!isWt(c.rhodium_received_weight)||n(c.rhodium_received_weight)<=0||
  !isQty(c.confirmed_count)||n(c.confirmed_count)>=n(c.expected_pieces)||n(c.next_piece_no)!==n(c.confirmed_count)+1||
  !Array.isArray(c.confirmed_tags)||c.confirmed_tags.length!==n(c.confirmed_count)||!Array.isArray(c.category_options)||!c.category_options.length)
  throw new Error("Verified Tag Print handoff is incomplete. Refresh or request supervisor review.");
 if(c.production_club&&(!Array.isArray(c.club_sources)||!c.club_sources.length))
  throw new Error("Club source items unavailable. Refresh before printing.");
 const p=c.pending_reservation;
 if(p&&(!p.reservation_id||!/^AG[0-9A-F]{12}$/.test(p.tag_id)||p.label_payload?.qr!==p.tag_id||n(p.piece_no)!==n(c.next_piece_no)))
  throw new Error("Pending tag data is inconsistent. Do not print; request review.");
 return c;
}
const sampleId=serial=>"AG"+serial.toString(16).toUpperCase().padStart(12,"0");
function applySample(data,b,ctx,action,payload){
 const current=data.batches.find(x=>x.id===b.id);
 if(!current||current.status!==STAGE)return data;
 const latest=sampleContext(current,data);
 if(latest.handoff_key!==ctx.handoff_key||latest.snapshot_key!==ctx.snapshot_key)return data;
 const pending=latest.pending_reservation,slot=latest.next_piece_no;
 // Successful sample print is a single staff action. Still simulate reserve
 // then confirmed physical print in order; never used for live posting.
 if(action==="PRINT_SUCCESS"){
  const reserved=applySample(data,b,ctx,"PREPARE",payload);
  if(reserved===data)return data;
  const fresh=sampleContext(current,reserved),p=fresh.pending_reservation;
  if(!p)return data;
  return applySample(reserved,b,fresh,"CONFIRM",{reservation_id:p.reservation_id,tag_id:p.tag_id,physical_label_confirmed:true});
 }
 if(action==="PREPARE"){
  if(pending||slot!==n(payload.piece_no)||validate(latest,payload))return data;
  const id=sampleId(data.serial),p={reservation_id:"demo-"+data.serial,batch_id:b.id,piece_no:slot,tag_id:id,state:"PRINT_PENDING",brand:payload.brand.trim(),karat:payload.karat,category:payload.category,
   gross_weight:n(payload.gross_weight),less_weight:n(payload.less_weight),net_weight:net(payload),stone_charges:n(payload.stone_charges),print_attempts:1,label_payload:labelPayload(id,payload)};
  return {...data,serial:data.serial+1,reservations:[...data.reservations,p]};
 }
 if(!pending||pending.reservation_id!==payload.reservation_id||pending.tag_id!==payload.tag_id)return data;
 if(action==="RETRY_PRINT"||action==="VOID_PENDING"){
  if(payload.no_usable_label!==true||!String(payload.reason||"").trim())return data;
  return {...data,reservations:data.reservations.map(p=>p.reservation_id===pending.reservation_id?{...p,state:action==="VOID_PENDING"?"VOIDED":"PRINT_PENDING",print_attempts:p.print_attempts+(action==="RETRY_PRINT"?1:0),reason:payload.reason}:p)};
 }
 if(action!=="CONFIRM"||payload.physical_label_confirmed!==true)return data;
 if(data.printed.some(x=>x.tag_id===pending.tag_id)||data.inventory.some(x=>x.tag_id===pending.tag_id))return data;
 const tag={...pending,state:"CONFIRMED",printed_tag_id:"printed-"+pending.reservation_id,finished_inventory_id:"stock-"+pending.reservation_id,order_id:null,order_item_id:null,order_no:null,party_name:null,qr_value:pending.tag_id};
 let next={...data,reservations:data.reservations.map(p=>p.reservation_id===pending.reservation_id?tag:p),printed:[...data.printed,tag],inventory:[...data.inventory,{...tag,status:"IN_STOCK"}]};
 const done=sampleContext(current,next);
 if(n(done.confirmed_count)!==n(done.expected_pieces))return next;
 const batches=next.batches.map(x=>x.id===b.id?{...x,status:NEXT,current_pieces:done.confirmed_count,current_weight:done.gross_weight}:x),orders={...next.orders};let ordersCompleted=0,ordersWaiting=0;
 for(const oid of orderIds(b)){const o=orders[oid];if(!o||terminal(o))continue;
  if(o.status!==STAGE||batches.some(x=>!x.casting_failed&&norm(x.status)!=="CASTING FAILED"&&orderIds(x).includes(oid)&&!["COMPLETED","DELIVERED"].includes(norm(x.status))))ordersWaiting++;
  else{orders[oid]={...o,status:"COMPLETED"};ordersCompleted++}
 }
 return {...next,batches,orders,handoff:{batch_no:b.batch_no,kt:b.kt,...done,ordersCompleted,ordersWaiting,finalGross:done.gross_weight,finalNet:done.net_weight}};
}
function BatchHeader({b,ctx}){
 return box(ui.card+" grid grid-cols-2 md:grid-cols-4 divide-[#d9e4df] md:divide-x",
  ...[["Batch no.",b.batch_no],["Batch karat",b.kt],["Rhodium pieces",count(ctx?.expected_pieces??b.current_pieces)+" pcs"],["Rhodium weight",grams(ctx?.rhodium_received_weight??b.current_weight)]].map(([l,v])=>box("min-w-0 p-4",txt(ui.subtle,l),e("strong","block break-words text-lg",v))));
}
function Progress({ctx}){
 const total=n(ctx.expected_pieces),done=n(ctx.confirmed_count);
 return box(ui.card+" space-y-3 p-4",box("grid grid-cols-2 gap-2 md:grid-cols-4",
  mini("Required tags",total+" pcs"),mini("Printed & stocked",done+" pcs"),mini("Pending",(total-done)+" pcs"),mini("Printed net weight",grams(ctx.net_weight))),
  box("h-2 overflow-hidden rounded-full bg-[#e0e9e3]",h("div",{className:"h-full rounded-full bg-[#23765d]",style:{width:(total?100*done/total:0)+"%"}})));
}
function Pieces({b,ctx,category}){
 const total=n(ctx.expected_pieces),done=n(ctx.confirmed_count),next=n(ctx.next_piece_no),byPiece=new Map(ctx.confirmed_tags.map(p=>[n(p.piece_no),p]));
 return box(ui.card,e("div",ui.head,e("h2","","Pieces"),txt(ui.subtle,done+" / "+total+" done")),
  box("grid max-h-[620px] gap-2 overflow-y-auto p-3 min-[661px]:max-[1000px]:grid-cols-2",
   ...Array.from({length:total},(_,i)=>{
    const no=i+1,p=byPiece.get(no),picked=no===next;
    const cat=p?.category||(picked&&category?category:ctx.category_options.length===1?ctx.category_options[0]:"Jewellery");
    return h("div",{key:no,className:"flex min-w-0 items-center gap-2 rounded-lg border p-2.5 "+(picked?"border-2 border-[#17634e] bg-[#edf7f0] p-2":p?"border-[#dce3e5] bg-[#f7faf8]":"border-[#dce3e5] bg-white")},
     e("span","grid h-[29px] min-w-[29px] shrink-0 place-items-center rounded-md px-1 text-sm font-extrabold "+(picked?"bg-[#17634e] text-white":p?"bg-[#e5f1e8] text-[#17634e]":"bg-[#f0f3f2] text-[#17252e]"),String(no)),
     box("min-w-0 flex-1",e("strong","block break-words text-[13px]",cat),txt("text-[11px] text-[#64727b]",b.batch_no+" · "+(p?.karat||ctx.kt))),
     e("span","shrink-0 text-[10px] "+(p||picked?"font-bold text-[#17634e]":"text-[#64727b]"),p?"✓ Printed":picked?(ctx.pending_reservation?"Verify tag":"Selected"):"Pending"));
   })));
}
function ClubSourceTable({ctx}){
 if(!ctx.production_club)return null;
 const tags=ctx.confirmed_tags||[],sources=ctx.club_sources||[];
 const sum=(rows,k)=>rows.reduce((a,p)=>a+n(p[k]),0);
 const lineRows=sources.map(src=>{
  const actual=tags.filter(p=>p.club_source_item_id===src.id);
  return [src.batch_no,src.party||"—",src.order_no||"—",src.category,src.design_no||src.die_no||"—",count(src.planned_qty),count(actual.length),grams(sum(actual,"gross_weight")),grams(sum(actual,"net_weight"))];
 });
 const unknown=tags.filter(p=>!p.club_source_item_id);
 if(unknown.length)lineRows.push(["Unidentified","—","—","Actual category on tag","—","—",count(unknown.length),grams(sum(unknown,"gross_weight")),grams(sum(unknown,"net_weight"))]);
 return detail("Club source groups · actual tagged pieces",
  txt(ui.notice,"Planned quantities are references only. Select the identifiable source of each physical piece, or Unknown. Actual gross and net weights come only from confirmed individual tags; no estimated per-party allocation."),
  table(["Original casting batch","Party","Order","Category","Design / die","Planned pcs","Actual tags","Gross","Net"],lineRows));
}
function ConfirmedTable({ctx}){
 return detail("Printed tags · "+count(ctx.confirmed_count),
  table(["Tag ID",...(ctx.production_club?["Source batch / order"]:[]),"Category","KT","Gross","Less","Net","Stone charges","Status"],ctx.confirmed_tags.map(p=>{
   const src=ctx.club_sources?.find(x=>x.id===p.club_source_item_id);
   return [p.tag_id,...(ctx.production_club?[src?src.batch_no+" · "+src.order_no:"Unidentified"]:[]),p.category,p.karat,grams(p.gross_weight),grams(p.less_weight),grams(p.net_weight),money(p.stone_charges),"IN_STOCK"];
  })),
  box(ui.calc,line("Total gross",grams(ctx.gross_weight)),line("Total less",grams(ctx.less_weight)),line("Total net",grams(ctx.net_weight),true),line("Stone charges",money(ctx.stone_charges))));
}
function TagForm({b,ctx,sample,scale,onSample,sampleTag,gate,post,refresh}){
 const [d,setD]=useState(()=>blank(ctx)),[review,setReview]=useState(null),[attempt,setAttempt]=useState(false),[checked,setChecked]=useState(false),[noLabel,setNoLabel]=useState(false),[reason,setReason]=useState(""),[notice,setNotice]=useState("");
 const p=ctx.pending_reservation,form=p?{...fromLabel(p.label_payload),category:p.category}:d;
 const set=(k,v)=>setD(old=>({...old,[k]:v}));
 const failure=validate(ctx,d),readyScale=scale.ok&&n(scale.weight)>0,locked=postingLocked(post),enabled=tpEnabled(gate),blocked=locked||(!sample&&!enabled);
 function prepare(){if(locked)return;setNotice("");setAttempt(true);if(failure)return;setReview({title:"Print tag?",confirm:"Confirm print",action:sample?"PRINT_SUCCESS":"PREPARE",payload:{...d,piece_no:ctx.next_piece_no}})}
 function pendingAction(a){if(blocked||!p)return;setNotice("");const payload={reservation_id:p.reservation_id,tag_id:p.tag_id};
  if(a==="CONFIRM"){if(!checked)return;payload.physical_label_confirmed=true}
  else{if(!noLabel||!reason.trim())return;payload.no_usable_label=true;payload.reason=reason.trim()}
  setReview({title:a==="CONFIRM"?"Confirm printed tag?":a==="RETRY_PRINT"?"Retry same QR?":"Void pending QR?",confirm:a==="CONFIRM"?"Confirm & stock":a==="RETRY_PRINT"?(sample?"Simulate retry":"Print same QR"):"Void QR",action:a,payload});
 }
 const doAction=(action,payload)=>{
  if(locked||(!sample&&!enabled))return;
  try{
   if(sample)onSample(b,ctx,action,payload);
   else{
    const args=tpPayload(b,ctx,action,payload);
    const expected=action==="PREPARE"?labelPayload(null,payload):action==="RETRY_PRINT"?p.label_payload:undefined;
    post.submit("post_tag_print_v2",args,refresh,expected);
   }
   setReview(null);setChecked(false);setNoLabel(false);setReason("");
  }catch(x){setNotice(err(x))}
 };
 const tag=p?.tag_id||(sample?sampleTag:null),reviewForm=review&&["PREPARE","PRINT_SUCCESS"].includes(review.action)?review.payload:form;
 const source=ctx.club_sources?.find(x=>x.id===d.club_source_choice);
 const pendingSource=ctx.club_sources?.find(x=>x.id===p?.club_source_item_id);
 const sourceOptions=(ctx.club_sources||[]).map(x=>({value:x.id,label:x.batch_no+" · "+(x.party||"—")+" · "+(x.design_no||x.category)+" · "+x.order_no+" ("+ctx.confirmed_tags.filter(t=>t.club_source_item_id===x.id).length+"/"+x.planned_qty+")"}));
 const inputs=box(ui.body,
  ctx.production_club?field("Actual source · original casting / design",select(d.club_source_choice,v=>{
   const selected=ctx.club_sources.find(x=>x.id===v);
   setD(old=>({...old,club_source_choice:v,category:selected?selected.category:(ctx.category_options.length===1?ctx.category_options[0]:"")}));
  },[...sourceOptions,{value:"UNKNOWN",label:"Unknown / not physically identifiable"}],"Select actual source")):null,
  ctx.category_options.length>1?field("Category",select(d.category,v=>set("category",v),opts(ctx.category_options),"Select category",!!source)):null,
  box("grid grid-cols-2 gap-3",field("Brand",input(d.brand,v=>set("brand",v),{maxLength:80})),field("Karat",select(d.karat,v=>set("karat",v),opts(KTS),null,!!ctx.production_club))),
  box("flex items-end gap-2",box("min-w-0 flex-1",weight("Gross weight",d.gross_weight,v=>set("gross_weight",v))),button("Use Scale",()=>set("gross_weight",fmt(scale.weight)),"primary",!readyScale,{className:ui.primary+" min-h-12 shrink-0 whitespace-nowrap"})),
  box("grid grid-cols-2 gap-3",weight("Less weight",d.less_weight,v=>set("less_weight",v)),
   field("Stone charges",box("relative",input(d.stone_charges,v=>set("stone_charges",v),{type:"number",min:0,step:".01",inputMode:"decimal",className:ui.input+" pr-10"}),e("span","pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-[#526466]","₹")))),
  box(ui.calc+" flex items-center justify-between gap-2 px-4 py-3",box("",txt("text-sm font-bold","Net weight"),box("mt-1 text-[29px] font-extrabold leading-tight tabular-nums text-[#17634e]",net(d)!==null?fmt(net(d)):"—",e("small","ml-1 text-sm font-semibold","g"))),txt(ui.subtle,"Gross − Less")),
  box("rounded-lg border border-[#dce3e5] bg-[#f4f6f5] p-3",txt(ui.subtle,"Tag ID / QR value · Auto"),e("strong","mt-1 block break-all text-sm tracking-wide",tag||"Generated when printing")),
  h(LabelPreview,{tag,d,sample}),attempt&&failure?txt(ui.error,failure):null,
  button("Print Tag →",prepare,"primary",locked,{className:ui.primary+" w-full min-h-[46px]"}));
 const reconcile=p?box(ui.body,
  txt(ui.notice,"Check the printed QR before creating finished stock. Do not retry while the printer is still processing."),
  box("rounded-lg border border-[#dce3e5] bg-[#f4f6f5] p-3",txt(ui.subtle,"Tag ID / QR value"),e("strong","block break-all",p.tag_id)),
  ctx.production_club?line("Source",pendingSource?pendingSource.batch_no+" · "+pendingSource.party+" · "+pendingSource.order_no:"Unidentified"):null,
  h(LabelPreview,{tag:p.tag_id,d:form,sample}),
  line("Gross",grams(form.gross_weight)),line("Net",grams(net(form))),line("Print attempts",count(p.print_attempts)),
  check("I checked the exact QR label and it printed correctly.",checked,setChecked,blocked),
  button("Confirm printed tag",()=>pendingAction("CONFIRM"),"primary",blocked||!checked,{className:ui.primary+" w-full"}),
  e("details","rounded-lg border border-[#d9e4df] p-3",e("summary","cursor-pointer text-sm font-bold","Print failed or uncertain?"),
   box("mt-3 space-y-3",check("No usable copy of this label exists; any earlier label was destroyed.",noLabel,setNoLabel,blocked),
    field("Reason",input(reason,setReason,{placeholder:"Printer jam / damaged label",disabled:blocked})),
    box("flex flex-wrap gap-2",button("Retry same QR",()=>pendingAction("RETRY_PRINT"),"secondary",blocked||!noLabel||!reason.trim()),
     button("Void pending QR",()=>pendingAction("VOID_PENDING"),"danger",blocked||!noLabel||!reason.trim()))))):null;
 return box("space-y-4",h(BatchHeader,{b,ctx}),ctx.rework_id?txt(ui.notice,"Tag Print rework · verified batch"):null,h(Progress,{ctx}),
  h(ClubSourceTable,{ctx}),h(ScaleCard,{s:scale,sample}),
  box("grid items-start gap-4 min-[1001px]:grid-cols-[minmax(250px,.7fr)_minmax(0,1.3fr)]",
   h(Pieces,{b,ctx,category:form.category}),
   box(ui.card,e("div",ui.head,box("min-w-0",e("h2","text-lg","Piece "+count(ctx.next_piece_no)+(form.category?" · "+form.category:"")),txt("mt-1 text-xs font-normal text-[#526466]",b.batch_no+" · "+ctx.kt)),e("span",ui.badge,p?"Verify tag":"Pending")),h("fieldset",{disabled:locked,className:"min-w-0"},p?reconcile:inputs))),
  h(ConfirmedTable,{ctx}),
  notice?txt(ui.error,notice):null,h(Modal,{review,close:()=>setReview(null),sample,enabled,busy:post.busy,disabled:locked,onConfirm:()=>{if(review)doAction(review.action,review.payload)}},
   review?box("space-y-2",e("strong","",b.batch_no+" · Piece "+count(ctx.next_piece_no)+" · "+reviewForm.karat),
    line("Gross / Less",grams(reviewForm.gross_weight)+" / "+grams(reviewForm.less_weight)),line("Net",net(reviewForm)!==null?grams(net(reviewForm)):"—"),line("Stone charges",money(reviewForm.stone_charges)),
    tag?line("QR",tag):null,
    sample&&review.action==="PRINT_SUCCESS"?e("details","rounded-lg border border-[#d9e4df] p-3",e("summary","cursor-pointer text-xs text-[#526466]","Test printer issue (sample only)"),
     box("mt-2",button("Simulate uncertain print",()=>doAction("PREPARE",review.payload),"secondary"))):null):null));
}
function LiveForm({b,epoch,scale,gate,post,refresh}){
 const [ctx,setCtx]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let alive=true;setBusy(true);setCtx(null);setError("");
  (async()=>{try{const c=checkContext(unwrap(await supabase.rpc("get_tag_print_context_v2",{p_batch_id:b.id})),b);if(alive)setCtx(c)}catch(x){if(alive)setError(err(x))}finally{if(alive)setBusy(false)}})();return()=>{alive=false}
 },[b.id,epoch]);
 if(busy)return box(ui.card+" p-4",txt(ui.subtle,"Verifying Rhodium handoff…"));
 if(error||!ctx)return box("space-y-3",h(BatchHeader,{b}),txt(ui.error,error||"Verified handoff unavailable."),txt(ui.subtle,"Legacy batches remain on the existing Tag Print page until cutover."),h("a",{href:href(true),className:ui.secondary},"Try sample preview"));
 return h(TagForm,{key:b.id+"|"+ctx.next_piece_no+"|"+(ctx.pending_reservation?.reservation_id||""),b,ctx,sample:false,scale,gate,post,refresh});
}
function Handoff({r,close}){
 return box(ui.card+" space-y-4 p-5",box(ui.calc,e("strong","text-lg","Batch Complete · Finished stock created"),txt("mt-1 text-sm",r.batch_no+" · "+r.kt)),
  box("grid grid-cols-2 gap-2 md:grid-cols-4",mini("Tags printed",count(r.confirmed_count)+" pcs"),mini("Final gross weight",grams(r.finalGross)),mini("Final net weight",grams(r.finalNet)),mini("Stone charges",money(r.stone_charges))),
  txt(ui.subtle,"All tags are IN_STOCK in the sample. Party allocation happens in Sale."),
  button("Back to Tag Print",close,"primary"));
}
function Workspace({data,setData,sample,busy,error,refresh,epoch,post}){
 const [q,setQ]=useState(""),[active,setActive]=useState(""),init=useRef(false),scale=useScale(sample);
 const waiting=(data?.batches||[]).filter(x=>x.status===STAGE);
 const list=waiting.filter(b=>String(b.batch_no).toLowerCase().includes(q.trim().toLowerCase()));
 useEffect(()=>{if(busy||!data)return;if(!init.current){init.current=true;const p=new URLSearchParams(window.location.search),id=p.get("batch"),target=list.find(b=>b.id===id||b.batch_no===id);setActive(target?.id||(id?"":list[0]?.id)||"")}
  else if(active&&!list.some(b=>b.id===active))setActive(sample?list[0]?.id||"":"")},[data,busy,q,active]);
 const b=list.find(x=>x.id===active),ctx=sample&&b?sampleContext(b,data):null;
 return h(Shell,{sample,refresh,busy,gate:data?.gate,post},error?txt(ui.error,error):null,
  busy?txt(ui.subtle,"Loading Tag Print batches…"):!error?box("space-y-4",
   sample&&data?.handoff?h(Handoff,{r:data.handoff,close:()=>setData(old=>({...old,handoff:null}))}):box("space-y-4",
    box("grid gap-3 min-[661px]:grid-cols-[1fr_1.25fr]",field("Find batch",input(q,setQ,{placeholder:"Search batch no.…"})),
     field("Select batch",select(active,setActive,list.map(x=>({value:x.id,label:x.batch_no+" · "+x.kt+" · "+count(x.current_pieces)+" pcs"})),"Select batch",!list.length||postingLocked(post)))),
    !b?box(ui.card+" space-y-3 p-5",txt("text-sm text-[#526466]",list.length?"Select a batch.":"No matching batches waiting for Tag Print."),!sample?h("a",{href:href(true),className:ui.secondary},"Try sample preview"):null):
    sample?h(TagForm,{key:b.id+"|"+epoch+"|"+ctx.next_piece_no+"|"+(ctx.pending_reservation?.reservation_id||""),b,ctx,sample:true,scale,gate:data.gate,post,refresh,sampleTag:sampleId(data.serial),onSample:(b,c,a,p)=>setData(old=>applySample(old,b,c,a,p))}):h(LiveForm,{key:b.id+"|"+epoch,b,epoch,scale,gate:data.gate,post,refresh}))):null);
}
function Dataset({sample,user}){
 const post=usePosting(user.id,sample);
 const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(true),[epoch,setEpoch]=useState(0),seq=useRef(0);
 const refresh=useCallback(async()=>{const run=++seq.current;setBusy(true);setError("");try{const result=sample?sampleData():await loadLive();if(run===seq.current){setData(result);setEpoch(x=>x+1)}}
  catch(x){if(run===seq.current){setData(null);setError(err(x))}}finally{if(run===seq.current)setBusy(false)}},[sample]);
 useEffect(()=>{refresh();return()=>{seq.current++}},[refresh]);
 return h(Workspace,{data,setData,sample,busy,error,refresh,epoch,post});
}
export default function TagPrintV2(){
 const {user,loading}=useRequireAuth(),[sample,setSample]=useState(null);
 useEffect(()=>{setSample(new URLSearchParams(window.location.search).get("sample")==="1")},[]);
 if(loading||!user||sample===null)return e("main",ui.main,"Checking login…");
 return h(Dataset,{key:user.id+"|"+String(sample),sample,user});
}
