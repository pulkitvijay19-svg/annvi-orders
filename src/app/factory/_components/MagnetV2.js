"use client";
import {createElement as h,useState,useEffect,useCallback,useRef} from "react";
import Link from "next/link";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";

const KTS=["9KT","14KT","18KT","20KT","22KT"];
const ROOT="/factory/magnet-v2";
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
const sum=(xs,fn)=>xs.every(x=>present(fn(x)))?xs.reduce((s,x)=>s+n(fn(x)),0):null;
const err=x=>x?.message||"Could not load Magnet data. Refresh and try again.";
const button=(t,fn,style="secondary",disabled=false,extra={})=>h("button",{type:"button",className:ui[style],onClick:fn,disabled,...extra},t);
const link=(t,href,style="secondary")=>h(Link,{href,className:ui[style]},t);
const href=(stage,sample=false,g)=>ROOT+"/"+stage+(g?"?batch="+encodeURIComponent(g.id)+"&mode="+g.mode+(sample?"&sample=1":""):sample?"?sample=1":"");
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
// Request IDs must survive a reload or an ambiguous network response.
// Both Magnet screens share the same per-user pending request.
const pendingKey=id=>"annvi-magnet-v3-pending:"+id;
const allowedRpc=new Set(["post_magnet_club_v3","post_magnet_checked_v3"]);
function isDefinitive(error){
 const code=String(error?.code||"");
 return /^[0-9A-Z]{5}$/.test(code)&&!["08","57","58","XX"].some(x=>code.startsWith(x));
}
function validJob(job){
 return !!job&&allowedRpc.has(job.rpc)&&typeof job.args?.p_request_id==="string"&&
 /^[0-9a-f-]{36}$/i.test(job.args.p_request_id)&&(job.rpc==="post_magnet_club_v3"
   ? ["CREATE","REMOVE","DELETE"].includes(job.args.p_action)&&!!job.args.p_payload
   : ["Single","Club"].includes(job.args.p_mode)&&!!job.args.p_id&&!!job.args.p_expected_baseline&&
     [job.args.p_pieces,job.args.p_received,job.args.p_bad,job.args.p_bad_weight].every(x=>typeof x==="number"&&Number.isFinite(x)));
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
   if(existing&&existing.args.p_request_id!==job.args.p_request_id){setPending(existing);throw Error("Resolve the previous pending request first.")}
   if(!existing&&isRetry)throw Error("Pending request already cleared. Refresh and check the saved result.");
   window.localStorage.setItem(pendingKey(userId),JSON.stringify(job));stored=true;setPending(job);
   const response=await supabase.rpc(job.rpc,job.args);
   if(response.error){
    if(isDefinitive(response.error)&&!/request ID already used|pending request belongs/i.test(response.error.message||"")){
     // SQL rejected the request. The transaction was rolled back.
     if(readPending(userId)?.args.p_request_id===job.args.p_request_id)window.localStorage.removeItem(pendingKey(userId));
     setPending(null);stored=false;
    }
    throw response.error;
   }
   const data=response.data;
   if(data?.success!==true)throw Error("Posting outcome not confirmed. Retry the same request ID.");
   confirmed=true;
   if(readPending(userId)?.args.p_request_id===job.args.p_request_id)window.localStorage.removeItem(pendingKey(userId));
   setPending(null);stored=false;setResult(data);
   setMessage((data.club_no||job.args.p_expected_baseline?.batch_no||"Magnet")+" · "+(data.status||(data.mode==="Single"?"Moved to Filing":"Saved"))+(data.already_posted?" (already saved; no duplicate)":""));
   try{await onSaved?.(data)}catch(x){setError("Saved successfully. Refresh the page: "+err(x))}
  }catch(x){
   setError(confirmed?"Saved successfully; pending request could not be cleared. Retry the same request or contact supervisor.":stored?err(x)+" · Retry the same request to verify the outcome.":err(x));
  }finally{lock.current=false;setBusy(false)}
 }
 function submit(rpc,args,onSaved){
  if(sample||!ready||busy||pending||lock.current)return;
  try{if(!globalThis.crypto?.randomUUID)throw Error("Secure browser context required for posting.");
   return send({rpc,args:{...args,p_request_id:globalThis.crypto.randomUUID()}},onSaved,false)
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

function gateEnabled(gate,mode){
 return gate?.magnet_v3_enabled===true&&gate?.filing_v2_enabled===true&&
   (mode==="Single"||gate?.magnet_filing_reconcile_enabled===true);
}
function clubPayload(review){
 if(review.action==="create"){
  if(review.groups.length<2||review.groups.length>100||unique(review.groups.map(g=>g.kt)).length!==1||
     review.groups.some(g=>g.mode!=="Single"||g.invalid||!g.id||!g.updated_at))throw Error("Refresh and select 2–100 verified same-karat batches.");
  return {p_action:"CREATE",p_payload:{members:review.groups.map(g=>({id:g.id,updated_at:g.updated_at}))}};
 }
 const g=review.g;
 if(!g||g.mode!=="Club"||g.invalid||!g.updated_at||!g.id||!g.members.length)throw Error("Refresh club before editing.");
 if(review.action!=="remove"&&review.action!=="delete")throw Error("Invalid club action.");
 const p={club_id:g.id,expected_updated_at:g.updated_at,member_ids:g.members.map(m=>m.id)};
 if(review.action==="remove"){
  if(!g.members.some(m=>m.id===review.m?.id))throw Error("Member changed. Refresh the club.");
  p.casting_batch_id=review.m.id;
 }
 return {p_action:review.action.toUpperCase(),p_payload:p};
}
function measurementPayload(g,base,r){
 const issue=validate(base,r);
 if(issue)throw Error(issue);
 if(base.id!==g.id||base.mode!==g.mode)throw Error("Verified Magnet selection changed. Refresh.");
 return {p_mode:g.mode,p_id:g.id,p_expected_baseline:base,p_pieces:n(r.pieces),p_received:n(r.received),p_bad:n(r.bad),p_bad_weight:n(r.badWeight)};
}

function Shell({stage,sample,refresh,busy,enabled,post,onSaved,children}){
 const title=stage==="dashboard"?"Magnet Dashboard":"Magnet Process";
 return e("main",ui.main,box("mx-auto max-w-7xl space-y-4",
  box("flex flex-wrap items-center justify-between gap-3",box("",txt("text-xs font-bold tracking-widest text-[#395c4c]","ANNVI GOLD · FACTORY"),e("h1","mt-1 text-2xl font-extrabold text-[#112725] md:text-3xl",title),txt("mt-1 text-sm text-[#526466]",stage==="dashboard"?"Process single casting batches or create a Magnet club.":"Enter the measured Magnet output.")),
   box("flex flex-wrap gap-2",button("Refresh",refresh,"secondary",busy||post.busy),link("Factory","/factory"))),
  box("flex flex-wrap gap-2 rounded-lg border border-[#d5e2d9] bg-white p-2",link("Magnet Dashboard",href("dashboard",sample),stage==="dashboard"?"primary":"secondary"),link("Magnet Process",href("process",sample),stage==="process"?"primary":"secondary"),link("Casting V2","/factory/casting-v2/dashboard")),
  box((sample||!enabled?ui.notice:ui.calc)+" flex flex-wrap items-center justify-between gap-2",e("strong","",sample?"SAMPLE PREVIEW · Fictional values; no live data or posting.":enabled?"Magnet · Live posting":"V2 rollout · Live data, posting restricted. Wait for coordinated activation."),h("a",{className:"font-bold underline",href:href(stage,!sample)},sample?"Return to live data":"Try sample preview")),
  !sample?h(PostingStatus,{post,onSaved}):null,
  !sample&&post.result?.received_pieces!==undefined?box("flex justify-end",link(post.result.needs_filing_reconciliation?"Open Filing reconciliation →":"Open Filing →","/factory/filing-v2/dashboard","primary")):null,
  children),h(MobileBottomNav));
}
function Modal({review,close,confirm,enabled,sample,busy,disabled,children}){
 const ref=useRef(null);
 useEffect(()=>{if(review&&!ref.current?.open)ref.current?.showModal();if(!review&&ref.current?.open)ref.current.close()},[review]);
 return h("dialog",{ref,onCancel:x=>{if(busy)x.preventDefault();else close()},onClick:x=>{if(x.target===ref.current&&!busy)close()},className:"m-auto max-h-[85vh] w-[min(94vw,520px)] overflow-auto rounded-2xl border border-[#d2ded6] bg-white p-0 text-[#172d2b] shadow-2xl backdrop:bg-black/45 [color-scheme:light]"},
 review?box("",e("h2","border-b border-[#d9e4df] p-5 text-xl font-bold text-[#112725]",review.title),box("space-y-3 p-5",children,
 txt("rounded-lg bg-[#e7f3ed] p-3 text-sm font-semibold text-[#12533f]",sample?"Sample only. No database or stock changes.":enabled?"Confirm after checking the actual details.":"Posting disabled until coordinated rollout.")),
 box("flex flex-wrap justify-end gap-2 border-t border-[#d9e4df] bg-white p-4",button("Cancel",close,"secondary",busy),button(busy?"Saving…":review.confirm||"Confirm",confirm,"primary",!enabled||sample||busy||disabled))):null)
}
const partyNames=b=>unique((b.casting_batch_items||[]).map(i=>i.orders?.customer_name)).join(", ")||"—";
const orderNos=b=>unique((b.casting_batch_items||[]).map(i=>i.orders?.order_no)).join(", ")||"—";
function member(b,reworks=[]){
 const rw=reworks.filter(r=>r.casting_batch_id===b.id),magnetRW=rw.length===1&&String(rw[0].to_process).toLowerCase().trim()==="magnet";
 return {id:b.id,updated_at:b.updated_at,no:b.batch_no,kt:b.kt,party:partyNames(b),order:orderNos(b),status:b.status,
  pieces:magnetRW?b.current_pieces:b.good_pieces,magnetIssued:magnetRW?b.current_weight:b.received_weight,
  originalIssued:b.actual_metal_weight,reportedScrap:b.scrap_weight,items:b.casting_batch_items||[],
  reworks:rw,invalid:rw.length>1||rw.length===1&&!magnetRW||b.casting_failed===true};
}
function group(mode,b,bs){
 const isClub=mode==="Club",id=b.id,kt=b.kt,no=isClub?b.magnet_batch_no:b.batch_no;
 return {key:mode+":"+id,id,updated_at:b.updated_at,mode,no,kt,members:bs,party:unique(bs.flatMap(x=>x.party.split(", "))).join(", ")||"—",order:unique(bs.flatMap(x=>x.order.split(", "))).join(", ")||"—",
  pieces:sum(bs,x=>x.pieces),magnetIssued:sum(bs,x=>x.magnetIssued),originalIssued:sum(bs,x=>x.originalIssued),reportedScrap:sum(bs,x=>x.reportedScrap),
  invalid:!bs.length||bs.some(x=>x.invalid||x.kt!==kt||x.status!==(isClub?"Clubbed In Magnet":"Magnet"))||new Set(bs.map(x=>x.id)).size!==bs.length||bs.some(x=>!present(x.pieces)||!present(x.magnetIssued)||!present(x.originalIssued)||!present(x.reportedScrap)),
  reworks:bs.flatMap(x=>x.reworks.map(r=>({...r,batch_no:x.no})))};
}
function samples(){
 const fixture=(id,no,kt,party,ord,issued,weight,scrap,pieces,status)=>({id,batch_no:no,kt,actual_metal_weight:issued,received_weight:weight,scrap_weight:scrap,good_pieces:pieces,status,casting_batch_items:[{id:id+"-item",category:"Ring",sample_unique_id:"RG-DEMO",die_no:"D-DEMO",selected_quantity:pieces,orders:{customer_name:party,order_no:ord}}]});
 const a=fixture("demo-single-1","CB-DEMO-01","18KT","Demo Jewels","ORD-DEMO-01",20,15.7,4,7,"Magnet"),b=fixture("demo-single-2","CB-DEMO-02","20KT","Sample Gold","ORD-DEMO-02",18,13.4,4.5,6,"Magnet"),
 extra=fixture("demo-single-3","CB-DEMO-05","18KT","Demo Gold","ORD-DEMO-05",19,14,4.8,5,"Magnet"),
 c=fixture("demo-club-member-1","CB-DEMO-03","18KT","Demo Jewels","ORD-DEMO-03",20,15.7,4,7,"Clubbed In Magnet"),d=fixture("demo-club-member-2","CB-DEMO-04","18KT","Sample Gold","ORD-DEMO-04",18,13.4,4.5,7,"Clubbed In Magnet");
 return [group("Single",a,[member(a)]),group("Single",b,[member(b)]),group("Single",extra,[member(extra)]),group("Club",{id:"demo-club-1",magnet_batch_no:"MB-DEMO-01",kt:"18KT"},[member(c),member(d)])]
}
async function loadGroups(){
 const [singles,clubs]=await Promise.all([
  all(()=>supabase.from("casting_batches").select("*,casting_batch_items(*,orders(order_no,customer_name))").eq("status","Magnet").order("created_at",{ascending:false}).order("id")),
  all(()=>supabase.from("magnet_batches").select("*,magnet_batch_castings(*,casting_batches(*,casting_batch_items(*,orders(order_no,customer_name))))").eq("status","In Magnet").order("created_at",{ascending:false}).order("id"))
 ]);
 const activeLinks=c=>(c.magnet_batch_castings||[]).filter(r=>r.removed_at===null||r.removed_at===undefined);
 const ids=unique([...singles.map(b=>b.id),...clubs.flatMap(c=>activeLinks(c).map(r=>r.casting_batch_id))]),reworks=[];
 for(let i=0;i<ids.length;i+=75){reworks.push(...await all(()=>supabase.from("process_reworks").select("id,casting_batch_id,from_process,to_process,status").in("casting_batch_id",ids.slice(i,i+75)).in("status",["OPEN","IN_PROGRESS"]).order("id")))}
 return [...singles.map(b=>group("Single",b,[member(b,reworks)])),...clubs.map(c=>{
  const links=activeLinks(c),g=group("Club",c,links.map(r=>r.casting_batches).filter(Boolean).map(b=>member(b,reworks)));
  if(links.length!==g.members.length)g.invalid=true;
  return g
 })]
}
function Rework({g}){return g.reworks.length?box(ui.notice,e("strong","","Rework · Magnet"),txt("mt-1",g.reworks.map(r=>r.batch_no+" · "+(r.from_process||"—")+" → "+(r.to_process||"—")).join(", "))):null}
function membersTable(g,onRemove){
 return table(["Batch / Party","Pieces","Items wt","Reported scrap",...(onRemove?["Action"]:[])],g.members.map(m=>[
  box("",e("strong","",m.no),txt(ui.subtle,m.party+" · "+m.order)),count(m.pieces),grams(m.magnetIssued),grams(m.reportedScrap),
  ...(onRemove?[button("Remove",()=>onRemove(g,m),"danger")]:[])
 ]));
}
function Dashboard({groups,sample,refresh,busy,error,gate,post}){
 const [query,setQuery]=useState(""),[kt,setKt]=useState("All"),[mode,setMode]=useState("All");
 const [selection,setSelection]=useState(false),[selected,setSelected]=useState([]),[expanded,setExpanded]=useState([]),[review,setReview]=useState(null),[msg,setMsg]=useState("");
 const singles=groups.filter(g=>g.mode==="Single"),clubs=groups.filter(g=>g.mode==="Club");
 const enabled=!sample&&gateEnabled(gate,"Club"),blocked=busy||!!error||post.busy||!!post.pending||!post.ready;
 const onSaved=async()=>{setReview(null);setSelected([]);setSelection(false);setMode("All");await refresh()};
 function confirmClub(){
  if(!enabled||blocked||!review)return;
  try{const args=clubPayload(review);setReview(null);post.submit("post_magnet_club_v3",args,onSaved)}
  catch(x){setMsg(err(x))}
 }
 const picked=singles.filter(g=>selected.includes(g.id)&&!g.invalid),selectedKT=picked[0]?.kt;
 const filtered=groups.filter(g=>(kt==="All"||g.kt===kt)&&(mode==="All"||g.mode===mode)&&[g.no,g.party,g.order,...g.members.map(m=>m.no)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 const visibleSingles=filtered.filter(g=>g.mode==="Single"),visibleClubs=filtered.filter(g=>g.mode==="Club");
 useEffect(()=>{setSelected(old=>old.filter(id=>groups.some(g=>g.mode==="Single"&&!g.invalid&&g.id===id)));setReview(null)},[groups]);
 function selectMode(){
  setSelection(!selection);setSelected([]);setMode(selection?"All":"Single");setMsg("");
 }
 function toggle(g){
  if(g.invalid)return;
  if(selected.includes(g.id)){setSelected(xs=>xs.filter(id=>id!==g.id));return}
  if(selected.length>=100){setMsg("Select at most 100 batches per club.");return}
  if(selectedKT&&selectedKT!==g.kt){setMsg("Only same-karat batches can be clubbed.");return}
  setMsg("");setSelected(xs=>unique([...xs,g.id]))
 }
 function create(){
  if(picked.length<2||picked.length>100||unique(picked.map(g=>g.kt)).length!==1){setMsg("Select at least two casting batches of the same karat.");return}
  setReview({title:"Create Magnet club?",confirm:"Club these batches",action:"create",groups:picked});
 }
 function renderCard(g){
  const checked=selected.includes(g.id),open=expanded.includes(g.key),isClub=g.mode==="Club";
  return h("section",{key:g.key,className:ui.card+(selection&&checked?" ring-2 ring-[#68a78b]":"")},
   box(ui.body,h(Rework,{g}),
    box("flex flex-wrap items-start justify-between gap-3",box("flex min-w-0 flex-1 items-start gap-2",
      selection&&!isClub?h("input",{type:"checkbox",className:"mt-1 size-5 shrink-0 accent-[#17634e]",checked,disabled:blocked||g.invalid||!!selectedKT&&selectedKT!==g.kt,onChange:()=>toggle(g),"aria-label":"Select "+g.no,title:selectedKT&&selectedKT!==g.kt?"Only same karat can be selected":""}):null,
      box("min-w-0",box("flex flex-wrap items-center gap-2",e("strong","text-lg",g.no),e("span",ui.badge,g.kt)),txt("mt-1 text-sm text-[#435d51]",g.party),txt(ui.subtle,g.order))),
     g.invalid?e("span","text-sm font-bold text-red-700","Review required"):link("Process →",href("process",sample,g),"primary")),
    box("grid grid-cols-2 gap-2 sm:grid-cols-3",isClub?mini("Casting batches",g.members.length):null,mini("Pieces",count(g.pieces)+" pcs"),mini("Items weight",grams(g.magnetIssued)),mini("Casting scrap (recorded)",grams(g.reportedScrap))),
    g.invalid?txt(ui.error,"Missing or inconsistent member/weight data. Refresh or contact the supervisor before proceeding."):null,
    isClub?box("flex flex-wrap items-center justify-between gap-2",button(open?"Hide batches":"View batches",()=>setExpanded(xs=>open?xs.filter(x=>x!==g.key):[...xs,g.key])),
      button("Delete club",()=>setReview({title:"Delete Magnet club?",confirm:"Delete club",action:"delete",g}),"danger",blocked||g.invalid)):null,
    isClub&&open?membersTable(g,blocked||g.invalid?null:(group,m)=>setReview({title:"Remove casting from club?",confirm:"Remove",action:"remove",g:group,m})):null));
 }
 const empty=t=>box(ui.card+" p-5 text-sm text-[#526466]",t);
 return h(Shell,{stage:"dashboard",sample,refresh,busy,enabled,post,onSaved},
  error?txt(ui.error,error):null,
  box("grid grid-cols-1 gap-2 sm:grid-cols-3",mini("Single batches",singles.length),mini("Active Magnet clubs",clubs.length),mini("Pieces waiting",count(sum(groups,g=>g.pieces)))),
  box(ui.card+" grid gap-3 p-4 md:grid-cols-[1.3fr_160px_1fr]",
   field("Find batch / party / order",input(query,setQuery,{placeholder:"Search batch / party / order…"})),
   field("Karat",select(kt,setKt,opts(["All",...KTS]))),
   box("flex flex-wrap items-end gap-1",...["All","Single","Club"].map(m=>button(m,()=>setMode(m),mode===m?"primary":"secondary",selection&&m!=="Single",{key:m})))),
  box("flex flex-wrap items-center justify-between gap-2",txt(ui.subtle,filtered.length+" batches / clubs"),button(selection?"Cancel club selection":"+ Club batches",selectMode,selection?"secondary":"primary",blocked||!singles.length)),
  selection?box(ui.calc+" flex flex-wrap items-center justify-between gap-3",box("",e("strong","",picked.length+" selected"),txt(ui.subtle,picked.length?selectedKT+" · "+count(sum(picked,g=>g.pieces))+" pcs · "+grams(sum(picked,g=>g.magnetIssued))+" items":"Select at least two casting batches of the same karat.")),button("Club these batches",create,"primary",blocked||picked.length<2)):null,
  msg?txt(ui.error,msg):null,
  busy?txt(ui.subtle,"Loading live Magnet queue…"):!error?box("space-y-4",
   mode!=="Single"?box("space-y-2",box("flex items-center justify-between",e("h2","font-bold text-lg","Active Magnet clubs"),txt(ui.subtle,String(visibleClubs.length))),
    visibleClubs.length?box("grid gap-3 lg:grid-cols-2",...visibleClubs.map(renderCard)):empty("No active clubs.")):null,
   mode!=="Club"?box("space-y-2",box("flex items-center justify-between",e("h2","font-bold text-lg","Single casting batches"),txt(ui.subtle,String(visibleSingles.length))),
    visibleSingles.length?box("grid gap-3 lg:grid-cols-2",...visibleSingles.map(renderCard)):empty("No single batches found.")):null):null,
  !busy&&!error&&!groups.length&&!sample?box(ui.card+" flex flex-wrap items-center justify-between gap-3 p-4",txt("text-sm text-[#526466]","The live Magnet queue is empty. You can review the process with fictional sample data."),h("a",{href:href("process",true),className:ui.secondary},"Try sample process")):null,
  h(Modal,{review,close:()=>setReview(null),confirm:confirmClub,enabled,sample,busy:post.busy,disabled:blocked},review?review.action==="create"?box("",
   txt("font-bold",review.groups.length+" batches · "+review.groups[0].kt+" · "+count(sum(review.groups,g=>g.pieces))+" pcs"),line("Items weight",grams(sum(review.groups,g=>g.magnetIssued))),line("Recorded casting scrap",grams(sum(review.groups,g=>g.reportedScrap))),...review.groups.map(g=>txt(ui.subtle,g.no+" · "+g.party))):
   review.action==="remove"?txt("text-sm",review.g.members.length<=2?"Both batches will return to Single Magnet and the unused club will be dissolved. No gold movement.":review.m.no+" will return to Single Magnet. No gold movement."):
   txt("text-sm",review.g.no+" · All "+review.g.members.length+" members will return to Single Magnet. No gold movement."):null));
}
const emptyEntry=()=>({pieces:"",received:"",bad:"",badWeight:""});
const validCount=x=>/^\d+$/.test(String(x))&&Number.isSafeInteger(n(x))&&n(x)>=0;
const validWeight=x=>/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(String(x))&&Number.isFinite(n(x))&&n(x)>=0;
const normalizedLoss=x=>Math.abs(x)<.0005?0:x;
function validate(base,r){
 if(!base)return "Verified starting quantities are unavailable.";
 if([r.pieces,r.received,r.bad,r.badWeight].some(x=>x===""))return "Enter all four measured values. Enter 0 if none.";
 if(!validCount(r.pieces)||!validCount(r.bad)||!validWeight(r.received)||!validWeight(r.badWeight))return "Enter non-negative whole pieces and weights to 0.001 g.";
 const p=n(r.pieces),bad=n(r.bad),wt=n(r.received),bw=n(r.badWeight);
 if(p+bad!==n(base.pieces))return "Received pieces + bad pieces must match the issued count.";
 if(p===0&&wt!==0||p>0&&wt===0)return "Received piece count and weight do not agree.";
 if(bad===0&&bw!==0||bad>0&&bw<=0)return "Enter actual bad pieces weight, or 0 if no bad pieces.";
 if(wt+bw>n(base.magnet_issued)+.000500001)return "Received weight + bad pieces weight cannot exceed weight issued to Magnet.";
 if(wt+bw+n(base.prior_credit)>n(base.issued)+.000500001)return "Original casting metal balance does not reconcile. Check previous credit and measurements.";
 return "";
}
function sampleBaseline(g){
 return {mode:g.mode,id:g.id,kt:g.kt,batch_no:g.no,issued:g.originalIssued,magnet_issued:g.magnetIssued,pieces:g.pieces,prior_credit:g.reportedScrap,
  members:g.members.map(m=>({id:m.id,batch_no:m.no,kt:m.kt,good:m.pieces,received:m.magnetIssued,prior_credit:m.reportedScrap,issued:m.originalIssued,rework_id:null}))}
}
function ProcessForm({g,sample,gate,post,refresh}){
 const [base,setBase]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState(""),[r,setR]=useState(()=>sample&&g.mode==="Club"?{pieces:"12",received:"25",bad:"2",badWeight:"4.100"}:emptyEntry()),[review,setReview]=useState(null),[attempt,setAttempt]=useState(false);
 useEffect(()=>{
  let alive=true;setBusy(true);setError("");setBase(null);
  async function load(){
   try{
    if(g.invalid)throw new Error("Batch membership or recorded quantities need review.");
    const v=sample?sampleBaseline(g):unwrap(await supabase.rpc("get_magnet_baseline_v3",{p_mode:g.mode,p_id:g.id}));
    if(!v||v.mode!==g.mode||String(v.id)!==String(g.id)||v.kt!==g.kt||
       ![v.issued,v.magnet_issued,v.pieces,v.prior_credit].every(present)||n(v.issued)<=0||
       n(v.magnet_issued)<0||!Number.isSafeInteger(n(v.pieces))||n(v.pieces)<0||n(v.prior_credit)<0||
       !Array.isArray(v.members)||v.members.length!==g.members.length||
       !g.members.every(m=>v.members.some(x=>String(x.id)===String(m.id))))
       throw new Error("Verified baseline changed or is incomplete. Refresh before reviewing output.");
    if(alive)setBase(v);
   }catch(x){if(alive)setError(err(x))}finally{if(alive)setBusy(false)}
  }
  load();return()=>{alive=false};
 },[g,sample]);
 const club=g.mode==="Club",enabled=!sample&&gateEnabled(gate,g.mode),locked=busy||!base||!!error||post.busy||!!post.pending||!post.ready;
 function change(key,value){
  setR(old=>{const next={...old,[key]:value};
   if(base&&(key==="pieces"||key==="bad"))next[key==="pieces"?"bad":"pieces"]=value===""||!validCount(value)?"":String(n(base.pieces)-n(value));
   return next;
  });
 }
 const complete=Object.values(r).every(v=>v!==""),inputError=base&&(attempt||complete)?validate(base,r):"";
 const delta=base&&validWeight(r.badWeight)?n(r.badWeight):null;
 const loss=base&&validWeight(r.received)&&validWeight(r.badWeight)?normalizedLoss(n(base.issued)-n(base.prior_credit)-n(r.received)-n(r.badWeight)):null;
 function reviewDone(){
  setAttempt(true);
  if(!locked&&!validate(base,r))setReview({title:"Magnet Done?",confirm:"Save & move",base,r:{...r}});
 }
 function confirmDone(){
  if(!enabled||locked||!review)return;
  try{const args=measurementPayload(g,review.base,review.r);setReview(null);post.submit("post_magnet_checked_v3",args,refresh)}
  catch(x){setError(err(x))}
 }
 const details=box(ui.card+" grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-[#d9e4df]",...[ [club?"Magnet club":"Batch no.",g.no],["Customer",g.party],["Karat",g.kt],["Pieces",count(base?.pieces)+" pcs"]].map(([l,v])=>box("min-w-0 p-4",txt(ui.subtle,l),e("strong","block break-words text-lg",v))));
 const issued=box("",box(ui.head+" bg-[#f3f7f4]",e("h2","","↗ Issued")),box(ui.body,
   readout("Total weight",fmt(base?.magnet_issued),"g",g.reworks.length?"Verified rework handoff weight.":"Automatically from Casting received weight."),
   readout("Pieces issued",count(base?.pieces),"pcs","Casting good pieces; bad Casting pieces excluded."),
   detail("Casting details",mini("Original casting metal",grams(base?.issued)),mini(g.reworks.length?"Previously credited scrap":"Casting scrap already credited",grams(base?.prior_credit)))));
 const received=box("",box(ui.head+" bg-[#e7f3ea]",e("h2","","↙ Received"+(club?" · Combined":""))),box(ui.body,
   weight(club?"Combined pieces received":"Pieces received",r.pieces,v=>change("pieces",v),"pcs","",locked),
   weight(club?"Combined received weight":"Received weight",r.received,v=>change("received",v),"g","",locked),
   weight(club?"Combined bad pieces":"Bad pieces",r.bad,v=>change("bad",v),"pcs","",locked),
   weight(club?"Combined bad pieces weight":"Bad pieces weight",r.badWeight,v=>change("badWeight",v),"g","Only weigh the bad pieces removed in Magnet. Casting scrap is already in stock.",locked),
   box(ui.calc,line("Scrap stock in · "+g.kt+" Gold",grams(delta),true),line("Final casting loss",grams(loss))),
   inputError?txt(ui.error,inputError):null));
 const itemDetails=club?membersTable(base?{...g,members:g.members.map(m=>{const v=base.members.find(x=>String(x.id)===String(m.id));return {...m,pieces:v.good,magnetIssued:v.received,reportedScrap:v.prior_credit}})}:g):box("",txt(ui.subtle,g.order),table(["Item","Sample / Die","Tree qty"],g.members[0]?.items.map(i=>[i.category||"—",(i.sample_unique_id||"—")+" · "+(i.die_no||"—"),i.selected_quantity??"—"])||[]));
 return box("space-y-4",details,h(Rework,{g}),club?txt(ui.notice,"Club Magnet · "+g.members.length+" casting batches. Enter combined output and bad pieces. This combined club will continue through Filing, Pre Polish, Final Repair, Stone Setting, Buff, Final QC and Rhodium. Individual pieces are weighed at Tag Print."):null,
   busy?txt(ui.subtle,sample?"Loading sample baseline…":"Verifying starting pieces, weight and previously credited scrap…"):null,
   error?txt(ui.error,error):null,box(ui.card+" grid md:grid-cols-2 md:divide-x md:divide-[#d9e4df]",issued,received),
   detail(club?"Included casting batches":"Item details",itemDetails),
   box("flex flex-wrap justify-between gap-2",link("Back",href("dashboard",sample)),button("Magnet Done · Move to Filing →",reviewDone,"primary",locked)),
   h(Modal,{review,close:()=>setReview(null),confirm:confirmDone,enabled,sample,busy:post.busy,disabled:locked},review?box("",e("strong","",g.no+" · "+g.kt),line("Pieces received",r.pieces+" pcs"),line("Received weight",grams(r.received)),line("Bad pieces",r.bad+" pcs"),line("New scrap to "+g.kt+" Gold",grams(delta),true),line("Final casting loss",grams(loss)),club?txt(ui.notice,"Combined measurement will be saved once and the same club will move to Filing. Original casting members stay linked."):txt(ui.subtle,"The measured single casting batch will move to Filing.")):null));
}
function Process({groups,sample,refresh,busy,error,epoch,gate,post}){
 const [active,setActive]=useState(""),initialized=useRef(false);
 useEffect(()=>{
  if(busy)return;
  if(!initialized.current){
   initialized.current=true;
   const q=new URLSearchParams(window.location.search),id=q.get("batch"),mode=q.get("mode");
   const target=groups.find(g=>(g.id===id||g.no===id)&&(!mode||g.mode.toLowerCase()===mode.toLowerCase()));
   setActive(target?.key||(id?"":sample?groups.find(g=>g.mode==="Club")?.key:groups[0]?.key)||"");
  }else setActive(old=>groups.some(g=>g.key===old)?old:"");
 },[groups,busy,sample]);
 const g=groups.find(x=>x.key===active);
 return h(Shell,{stage:"process",sample,refresh,busy,enabled:!sample&&gateEnabled(gate,g?.mode||"Club"),post,onSaved:refresh},
  error?txt(ui.error,error):null,
  box(ui.card+" flex flex-wrap items-end gap-2 p-4",link("← Dashboard",href("dashboard",sample)),box("min-w-[200px] flex-1",field("Select batch / club",select(active,setActive,groups.map(x=>({value:x.key,label:x.no+" · "+x.kt+" · "+x.party+" · "+x.mode})),"Select batch",busy||!!error||post.busy||!!post.pending)))),
  busy?txt(ui.subtle,"Loading Magnet queue…"):g&&!error?h(ProcessForm,{key:g.key+"|"+epoch,g,sample,gate,post,refresh}):!error?box(ui.card+" space-y-3 p-5",txt("text-sm text-[#526466]",groups.length?"Select a batch to enter measured output.":"No batches waiting for Magnet."),!groups.length&&!sample?h("a",{className:ui.secondary,href:href("process",true)},"Try sample preview"):null):null);
}
function Dataset({stage,sample,user}){
 const post=usePosting(user.id,sample);
 const [state,setState]=useState({groups:[],gate:null,busy:true,error:"",epoch:0}),seq=useRef(0);
 const refresh=useCallback(async()=>{
  const run=++seq.current;setState(old=>({...old,busy:true,error:""}));
  try{
   const [data,gate]=sample?[samples(),null]:await Promise.all([loadGroups(),supabase.rpc("get_magnet_v3_status").then(unwrap)]);
   if(!sample&&(!gate||!["magnet_v3_enabled","magnet_filing_reconcile_enabled","filing_v2_enabled"].every(k=>typeof gate[k]==="boolean")))throw Error("Magnet rollout status unavailable.");
   if(run===seq.current)setState(old=>({groups:data,gate,busy:false,error:"",epoch:old.epoch+1}));
  }catch(x){if(run===seq.current)setState(old=>({groups:[],gate:null,busy:false,error:err(x),epoch:old.epoch+1}))}
 },[sample]);
 useEffect(()=>{refresh();return()=>{seq.current++}},[refresh]);
 return stage==="dashboard"?h(Dashboard,{...state,sample,refresh,post}):h(Process,{...state,sample,refresh,post});
}
export default function MagnetV2({stage}){
 const {user,loading}=useRequireAuth(),[sample,setSample]=useState(null);
 useEffect(()=>{setSample(new URLSearchParams(window.location.search).get("sample")==="1")},[]);
 if(loading||!user||sample===null)return e("main",ui.main,"Checking login…");
 return h(Dataset,{key:user.id+"|"+String(sample),stage,sample,user});
}
