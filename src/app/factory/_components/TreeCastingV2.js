"use client";
import {createElement as h,useEffect,useState,useMemo,useRef,useCallback} from "react";
import Link from "next/link";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";

const ks=["9KT","14KT","18KT","20KT","22KT"];
const statusList=["Casting","Casting Completed","Magnet","Casting Failed"];
const ui={
 card:"overflow-hidden rounded-xl border border-[#d9e4df] bg-white text-[#172d2b] shadow-sm",
 head:"flex items-center justify-between gap-2 border-b border-[#d9e4df] px-4 py-3.5 text-lg font-bold",
 body:"space-y-4 p-4 md:p-5",
 input:"min-h-12 w-full min-w-0 rounded-lg border border-[#becdc6] bg-white px-3 py-2.5 text-base font-semibold text-[#172d2b] placeholder:text-[#64756d] focus:outline-none focus:ring-2 focus:ring-[#78ad97] disabled:bg-[#eef2ef] disabled:text-[#53645c]",
 primary:"inline-flex min-h-12 items-center justify-center rounded-lg bg-[#17634e] px-4 py-3 text-sm font-bold text-white hover:bg-[#10503e] disabled:cursor-not-allowed disabled:bg-[#d4ddd8] disabled:text-[#53645c]",
 secondary:"inline-flex min-h-11 items-center justify-center rounded-lg border border-[#bdcec5] bg-white px-4 py-2.5 text-sm font-bold text-[#224c3b] hover:bg-[#edf5ef] disabled:opacity-50",
 danger:"inline-flex min-h-11 items-center justify-center rounded-lg border border-red-300 bg-white px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50",
 calc:"rounded-lg border border-[#d3e3d9] bg-[#eff6f0] p-3 text-[#184d3c]",
 subtle:"text-xs leading-relaxed text-[#506660]",
 error:"rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800",
 badge:"rounded-md bg-[#e3f1e8] px-2.5 py-1 text-sm font-bold text-[#17634e]"
};
const e=(tag,c,...children)=>h(tag,{className:c},...children);
const box=(c,...children)=>e("div",c,...children);
const txt=(c,t)=>e("p",c,t);
const fmt=v=>v===null||v===undefined||v===""||!Number.isFinite(Number(v))?"—":Number(v).toFixed(3);
const grams=v=>fmt(v)+" g";
const n=v=>Number(v??0);
const norm=v=>String(v||"").trim().toUpperCase();
const pool=k=>k==="9KT"?k:k==="22KT"?k:"14KT / 18KT / 20KT";
const valid=(v,d=3,blank=false)=>v===""&&blank||/^\d+(\.\d+)?$/.test(String(v))&&Number.isFinite(n(v))&&n(v)>=0&&(String(v).split(".")[1]||"").length<=d;
const err=e=>e?.message||"Unable to load data. Refresh and try again.";
const clean=()=>({tree:null,kt:"",groups:[],qty:{},gold:{},weight:"",fine:"",old:[{kt:"",weight:""}],actual:""});
const groupKey=r=>r.order_id+"|"+norm(r.gold_kt);
const button=(t,fn,style="secondary",disabled=false,props={})=>h("button",{type:"button",className:ui[style],onClick:fn,disabled,...props},t);
const link=(t,href,style="secondary")=>h(Link,{href,className:ui[style]},t);
const field=(label,control,hint)=>e("label","block min-w-0",e("span","mb-2 block text-sm font-bold",label),control,hint?txt("mt-1 "+ui.subtle,hint):null);
const input=(value,onChange,props={})=>h("input",{className:ui.input,value:value??"",onChange:x=>onChange(x.target.value),...props});
const select=(value,onChange,options,placeholder,disabled=false)=>h("select",{className:ui.input,value,onChange:x=>onChange(x.target.value),disabled},placeholder?h("option",{value:""},placeholder):null,...options.map(o=>h("option",{key:o.value,value:o.value},o.label)));
const options=xs=>xs.map(x=>({value:x,label:x}));
const weight=(label,value,change,hint="",pcs=false,max,disabled=false,step)=>field(label,box("relative",input(value,change,{type:"number",min:0,max,step:step||(pcs?"1":".001"),inputMode:pcs?"numeric":"decimal",className:ui.input+" pr-14 tabular-nums",placeholder:pcs?"0":"0.000",disabled}),e("span","pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-[#526466]",pcs?"pcs":"g")),hint);
const readout=(l,v,unit="g",hint="")=>box("",box("mb-2 flex justify-between text-sm font-bold",e("span","",l),e("span",ui.subtle,"Auto")),box(ui.calc+" text-xl font-extrabold tabular-nums",v+" ",e("small","text-sm font-normal",unit)),hint?txt("mt-1 "+ui.subtle,hint):null);
const line=(label,value,bold=false)=>box("flex items-center justify-between gap-2 py-2 "+(bold?"border-t border-[#cbded1] font-extrabold":"text-sm"),e("span","",label),e("strong","shrink-0 text-right tabular-nums",value));
const card=(title,...body)=>e("section",ui.card,box(ui.head,e("h2","",title)),box(ui.body,...body));
const detail=(title,...body)=>e("details",ui.card+" p-4",e("summary","cursor-pointer text-sm font-bold",title),box("mt-3 space-y-3",...body));
function unwrap(r){if(r.error)throw r.error;return r.data}
async function all(make){const out=[];for(let start=0;;start+=200){const a=unwrap(await make().range(start,start+199))||[];out.push(...a);if(a.length<200)return out}}
// Request IDs must survive a reload or an ambiguous network response.
// Both Tree/Casting screens share the same per-user pending request.
const pendingKey=id=>"annvi-tree-casting-v2-pending:"+id;
const allowedRpc=new Set(["post_tree_casting_v2","post_casting_action_v2"]);
function isDefinitive(error){
 const code=String(error?.code||"");
 return /^[0-9A-Z]{5}$/.test(code)&&!["08","57","58","XX"].some(x=>code.startsWith(x));
}
function validJob(job){
 return !!job&&allowedRpc.has(job.rpc)&&typeof job.args?.p_request_id==="string"&&
 /^[0-9a-f-]{36}$/i.test(job.args.p_request_id)&&typeof job.args.p_payload==="object"&&job.args.p_payload!==null;
}
function readPending(id){
 const raw=window.localStorage.getItem(pendingKey(id));
 if(!raw)return null;
 const job=JSON.parse(raw);if(!validJob(job))throw Error("Pending request data is invalid. Contact supervisor before posting.");
 return job;
}
function treePayload(p,selected,plans,action){
 const saved=p.tree?plans.find(t=>t.id===p.tree):null;
 if(p.tree&&(!saved||!saved.updated_at))throw Error("Saved tree changed. Refresh before posting.");
 return {p_action:action==="Create Casting Batch"?"CREATE_BATCH":"SAVE_TREE",
  p_payload:{tree_id:p.tree||null,expected_updated_at:saved?.updated_at??null,target_kt:p.kt,tree_weight:n(p.weight),new_fine:n(p.fine),
   old_gold:p.old.filter(x=>n(x.weight)>0).map(x=>({kt:x.kt,weight:n(x.weight)})),
   actual_metal:p.actual===""?null:n(p.actual),
   items:selected.map(r=>({order_item_id:r.id,quantity:n(p.qty[r.id]),gold_weight:n(p.gold[r.id])})),
   save_status:action==="Save Draft"?"Draft":"Planned"}};
}
function castingPayload(b,action,measurements={}){
 if(!b.id||!b.updated_at)throw Error("Refresh batch before posting.");
 return {p_batch_id:b.id,p_action:action,p_payload:{expected_updated_at:b.updated_at,...measurements}};
}
function usePosting(userId){
 const [pending,setPending]=useState(null),[ready,setReady]=useState(false),
  [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[result,setResult]=useState(null);
 const lock=useRef(false);
 useEffect(()=>{
  function sync(){try{setPending(readPending(userId));setReady(true)}catch(x){setReady(false);setError(err(x))}}
  sync();const listener=e=>{if(e.key===pendingKey(userId)||e.key===null)sync()};
  window.addEventListener("storage",listener);return()=>window.removeEventListener("storage",listener);
 },[userId]);
 async function send(job,onSaved,isRetry){
  if(lock.current||!ready||!validJob(job))return;
  lock.current=true;setBusy(true);setMessage("");setError("");setResult(null);
  let stored=false,confirmed=false;
  try{
   const existing=readPending(userId);
   if(existing&&existing.args.p_request_id!==job.args.p_request_id){setPending(existing);throw Error("Resolve the previous pending request first.")}
   if(!existing&&isRetry)throw Error("Pending request already cleared. Refresh and check the saved result.");
   window.localStorage.setItem(pendingKey(userId),JSON.stringify(job));stored=true;setPending(job);
   const response=await supabase.rpc(job.rpc,job.args);
   if(response.error){
    if(isDefinitive(response.error)){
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
   setMessage((data.batch_no||data.tree_no||"Entry")+" · "+(data.status|| (data.action==="CREATE_BATCH"?"Casting batch created":"Tree saved"))+(data.already_posted?" (already saved; no duplicate)":""));
   try{await onSaved?.(data)}catch(x){setError("Saved successfully. Refresh the page: "+err(x))}
  }catch(x){
   setError(confirmed?"Saved successfully; pending request could not be cleared. Retry the same request or contact supervisor.":stored?err(x)+" · Retry the same request to verify the outcome.":err(x));
  }finally{lock.current=false;setBusy(false)}
 }
 function submit(rpc,args,onSaved){
  if(!ready||busy||pending||lock.current)return;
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
function Shell({stage,title,subtitle,refresh,busy,enabled,children}){
 const nav=[["tree","Tree Planning","/factory/tree-planning-v2"],["setup","Casting Setup","/factory/casting-v2"],["casting","Casting Dashboard","/factory/casting-v2/dashboard"]];
 return e("main","min-h-screen bg-[#f1f5f3] px-3 pb-24 pt-5 text-[#172d2b] md:px-6 [color-scheme:light]",
 box("mx-auto max-w-7xl space-y-4",
 box("flex flex-wrap items-center justify-between gap-3",box("",txt("text-xs font-bold tracking-widest text-[#395c4c]","ANNVI GOLD · FACTORY"),e("h1","mt-1 text-2xl font-extrabold text-[#112725] md:text-3xl",title),txt("mt-1 text-sm text-[#526466]",subtitle)),box("flex flex-wrap gap-2",button("Refresh",refresh,"secondary",busy),link("Factory","/factory"))),
 box("flex flex-wrap gap-2 rounded-lg border border-[#d5e2d9] bg-white p-2",...nav.map(([id,label,url])=>h(Link,{key:id,href:url,className:stage===id?ui.primary:ui.secondary},label))),
 !enabled?txt("rounded-lg border border-[#e8d5a0] bg-[#fff8e5] px-4 py-3 text-sm font-semibold text-[#6d511b]","V2 rollout · Live data, posting restricted. Wait for coordinated activation."):null,
 children),h(MobileBottomNav));
}
function Modal({review,close,confirm,enabled,busy,disabled,children}){
 const ref=useRef(null);
 useEffect(()=>{if(review&&!ref.current?.open)ref.current?.showModal();if(!review&&ref.current?.open)ref.current.close()},[review]);
 return h("dialog",{ref,onCancel:x=>{if(busy)x.preventDefault();else close()},onClick:x=>{if(x.target===ref.current&&!busy)close()},className:"m-auto max-h-[85vh] w-[min(94vw,520px)] overflow-auto rounded-2xl border border-[#d2ded6] bg-white p-0 text-[#172d2b] shadow-2xl backdrop:bg-black/45 [color-scheme:light]"},review?box("",e("h2","border-b border-[#d9e4df] p-5 text-xl font-bold text-[#112725]",review.title),box("space-y-3 p-5",children,txt("rounded-lg bg-[#e7f3ed] p-3 text-sm font-semibold text-[#12533f]",enabled?"Confirm only after checking the actual measurements.":"Posting disabled until coordinated rollout.")),box("flex justify-end gap-2 border-t border-[#d9e4df] bg-white p-4",button("Cancel",close,"secondary",busy),button(busy?"Saving…":"Confirm",confirm,"primary",!enabled||busy||disabled))):null)
}
function Stock({stock,kt}){
 const get=(m,k)=>stock.find(x=>x.material===m&&x.karat===k)?.balance_grams;
 return box(ui.card+" grid grid-cols-2 md:grid-cols-3 md:divide-x md:divide-[#d9e4df]",...[["24KT Fine available",get("Gold","24KT"),"995 Fine"],[kt?kt+" Gold available":"Desired Karat Gold",kt?get("Gold",kt):null,"Includes Casting Scrap"],["Alloy available",kt?get("Alloy",pool(kt)):null,kt?pool(kt):"Select an order"]].map(([l,v,sub],i)=>box("p-4 "+(i===2?"col-span-2 border-t border-[#d9e4df] md:col-span-1 md:border-0":""),txt("text-sm font-semibold text-[#435d51]",l),box("my-1 text-2xl font-extrabold tabular-nums text-[#173e31]",fmt(v)+" ",e("small","text-sm font-medium","g")),txt(ui.subtle,sub))));
}
const table=(heads,rows)=>box("overflow-x-auto",e("table","w-full min-w-[370px] text-sm",e("thead","text-left text-xs text-[#506660]",e("tr","",...heads.map(t=>e("th","p-2",t)))),e("tbody","",...rows.map((r,i)=>h("tr",{key:i,className:"border-t border-[#e4ebe6]"},...r.map((c,j)=>h("td",{key:j,className:"p-2 align-middle"},c)))))));
const readItems=id=>all(()=>supabase.rpc("get_tree_planning_items_v2",{p_edit_tree_id:id||null}).order("id"));
function Planner({mode,user}){
 const setup=mode==="setup",post=usePosting(user.id);
 const [p,setP]=useState(clean),[rows,setRows]=useState([]),[plans,setPlans]=useState([]),[stock,setStock]=useState([]),[enabled,setEnabled]=useState(false);
 const [busy,setBusy]=useState(true),[error,setError]=useState(""),[message,setMessage]=useState(""),[pick,setPick]=useState(""),[search,setSearch]=useState(""),[review,setReview]=useState(null),[quote,setQuote]=useState({key:"",data:null,error:""});
 const request=useRef(0),quoteRequest=useRef(0),initialized=useRef(false);
 const set=(k,v)=>setP(x=>({...x,[k]:v}));
 const chooseSaved=useCallback(async(id,list)=>{
  const seq=++request.current;setBusy(true);setError("");setMessage("");
  try{
   const t=list.find(x=>x.id===id),data=await readItems(t?.id);
   if(seq!==request.current)return;
   if(!t){setRows(data);setP(clean());return}
   const selection=t.selected_items||[],saved=t.plan_payload||{};
   const mapped=selection.map(i=>data.find(r=>r.id===i.order_item_id));
   if(mapped.some(x=>!x))throw new Error("Saved tree has unavailable order items. Check legacy Tree Planning.");
   setRows(data);setP({...clean(),tree:t.id,kt:norm(t.kt),groups:[...new Set(mapped.map(groupKey))],qty:Object.fromEntries(selection.map(i=>[i.order_item_id,String(i.selected_quantity)])),gold:Object.fromEntries(selection.map(i=>[i.order_item_id,String(i.gold_weight??"")])),weight:String(t.tree_weight??""),fine:String(saved.new_fine??""),old:saved.old_gold?.length?saved.old_gold.map(i=>({kt:norm(i.kt),weight:String(i.weight??"")})):[{kt:norm(t.kt),weight:""}],actual:String(saved.actual_metal??"")});
  }catch(x){if(seq===request.current){setRows([]);setP(clean());setError(err(x))}}finally{if(seq===request.current)setBusy(false)}
 },[]);
 const refresh=useCallback(async(preferred)=>{
  const seq=++request.current;setBusy(true);setError("");setMessage("");
  try{
   const [t,s,gate]=await Promise.all([all(()=>supabase.rpc("get_saved_tree_plans_v2").order("id")),supabase.from("annvi_inventory_stock_v2").select("*").then(unwrap),supabase.rpc("get_tree_casting_v2_status").then(unwrap)]);
   if(seq!==request.current)return;
   if(typeof gate?.tree_casting_enabled!=="boolean")throw Error("Tree/Casting status unavailable.");
   if(!Array.isArray(s)||s.length!==15||new Set(s.map(r=>r.material+"|"+r.karat)).size!==15)throw Error("All 15 stock pools must be available.");
   setEnabled(gate.tree_casting_enabled);setPlans(t);setStock(s);
   let id=preferred===undefined?p.tree:preferred;
   if(!initialized.current){initialized.current=true;if(preferred===undefined){const param=new URLSearchParams(window.location.search).get("tree");id=t.some(x=>x.id===param)?param:setup?t[0]?.id:null;}}
   if(id&&t.some(x=>x.id===id)){await chooseSaved(id,t);return}
   const data=await readItems(null);if(seq!==request.current)return;setRows(data);
   if(id||preferred===null)setP(clean());
  }catch(x){if(seq===request.current){setEnabled(false);setError(err(x));setStock([]);setRows([])}}finally{if(seq===request.current)setBusy(false)}
 },[p.tree,setup,chooseSaved]);
 useEffect(()=>{if(user?.id)refresh()},[user?.id]); // initial authentication load only
 const groups=useMemo(()=>{const g={};for(const r of rows){const k=groupKey(r);(g[k]??={key:k,kt:norm(r.gold_kt),party:r.customer_name,order:r.order_no,delivery:r.delivery_date,priority:r.priority,items:[]}).items.push(r)}return Object.values(g)},[rows]);
 const selected=rows.filter(r=>p.groups.includes(groupKey(r))&&n(p.qty[r.id])>0);
 const total=selected.reduce((s,r)=>s+n(p.qty[r.id]),0),approx=selected.reduce((s,r)=>s+n(r.approx_weight)*n(p.qty[r.id])/Math.max(1,n(r.quantity)),0);
 const available=groups.filter(g=>ks.includes(g.kt)&&(!p.kt||p.kt===g.kt)&&!p.groups.includes(g.key)&&g.items.some(r=>n(r.remaining_quantity)>0)&&[g.party,g.order,g.kt].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
 const args={p_target_kt:p.kt,p_tree_weight:n(p.weight),p_new_fine:n(p.fine),p_old_gold:p.old.filter(x=>n(x.weight)>0).map(x=>({kt:x.kt,weight:n(x.weight)})),p_actual_metal:p.actual===""?null:n(p.actual)};
 const key=ks.includes(p.kt)&&valid(p.weight,4,true)&&valid(p.fine,3,true)&&valid(p.actual,3,true)&&p.old.every(x=>valid(x.weight,3,true)&&(!n(x.weight)||ks.includes(x.kt)))?JSON.stringify(args):"";
 useEffect(()=>{
  const seq=++quoteRequest.current;if(!key){setQuote({key:"",data:null,error:""});return}
  const timer=setTimeout(async()=>{try{const data=unwrap(await supabase.rpc("quote_tree_casting_v2",JSON.parse(key)));if(seq===quoteRequest.current)setQuote({key,data,error:""})}catch(x){if(seq===quoteRequest.current)setQuote({key,data:null,error:err(x)})}},300);
  return()=>{clearTimeout(timer);quoteRequest.current++}
 },[key]);
 const q=quote.key===key?quote.data:null,qerr=quote.key===key?quote.error:"",locked=busy||!!error||post.busy||!!post.pending||!post.ready;
 const stockAt=k=>stock.find(s=>s.material==="Gold"&&s.karat===k)?.balance_grams;
 const changeOld=(i,patch)=>setP(x=>({...x,old:x.old.map((o,j)=>i===j?{...o,...patch}:o)}));
 function add(){const g=available.find(x=>x.key===pick);if(!g)return;setP(x=>({...x,kt:g.kt,groups:[...x.groups,g.key],old:x.kt?x.old:x.old.map(o=>({...o,kt:g.kt})),qty:{...x.qty,...Object.fromEntries(g.items.map(r=>[r.id,"0"]))}}));setPick("");setSearch("")}
 function remove(g){setP(x=>{const groups=x.groups.filter(k=>k!==g.key),qty={...x.qty},gold={...x.gold};for(const r of g.items){delete qty[r.id];delete gold[r.id]}return {...x,groups,qty,gold,kt:groups.length?x.kt:""}})}
 function check(action){
  setMessage("");if(!total){setMessage("Select actual pieces on the tree.");return}
  if(rows.filter(r=>p.groups.includes(groupKey(r))).some(r=>!Number.isInteger(n(p.qty[r.id]))||n(p.qty[r.id])<0||n(p.qty[r.id])>n(r.remaining_quantity)||!valid(p.gold[r.id]??"",3,true))){setMessage("Check piece counts against available quantities and item weights.");return}
  if(!q){setMessage(qerr||"Enter valid weights and wait for server calculation.");return}
  if(action!=="Save Draft"&&n(p.weight)<=0){setMessage("Enter actual tree weight.");return}
  if(action==="Create Casting Batch"&&!q.can_issue){setMessage("Check stock shortages and enter actual metal within total issued weight.");return}
  try{const request=treePayload(p,selected,plans,action);setReview({title:action,args:request,quote:q,pieces:total})}
  catch(x){setMessage(err(x))}
 }
 async function onSaved(result){
  setReview(null);
  if(result.action==="CREATE_BATCH"){setP(clean());setPick("");setSearch("");await refresh(null)}
  else if(result.action==="SAVE_TREE")await refresh(result.tree_id);
  else await refresh();
 }
 function submitReview(){
  if(!review?.args||!enabled||locked)return;
  const args=review.args;setReview(null);
  post.submit("post_tree_casting_v2",args,onSaved);
 }
 const orderCards=groups.filter(g=>p.groups.includes(g.key)).map(g=>box("overflow-hidden rounded-lg border border-[#d9e4df]",
 box("flex flex-wrap items-center justify-between gap-2 bg-[#f3f7f4] p-3",box("",e("strong","text-sm",g.party+" · "+g.order),txt(ui.subtle,g.kt+" · Delivery "+(g.delivery||"—")+" · "+(g.priority||"Normal"))),!setup?box("flex flex-wrap gap-2",button("All remaining",()=>setP(x=>({...x,qty:{...x.qty,...Object.fromEntries(g.items.map(r=>[r.id,String(r.remaining_quantity)]))}})),"secondary",locked),button("Remove",()=>remove(g),"danger",locked)):null),
 table(["Item / Design","Ordered","Remaining","Pieces on tree"],g.items.filter(r=>!setup||n(p.qty[r.id])>0).map(r=>[box("",e("b","",r.category||"Item"),txt(ui.subtle,[r.sample_unique_id,r.die_no,r.size].filter(Boolean).join(" · ")||"—")),r.quantity,r.remaining_quantity,setup?n(p.qty[r.id]):input(p.qty[r.id]??"0",v=>setP(x=>({...x,qty:{...x.qty,[r.id]:v}})),{type:"number",min:0,max:r.remaining_quantity,step:1,inputMode:"numeric",className:ui.input+" max-w-24",disabled:locked,"aria-label":"Pieces for "+r.order_no+" "+r.category})]))));
 const orderPanel=card("Tree Details",
 !setup?field("Find party / order",input(search,v=>{setSearch(v);setPick("")},{placeholder:"Search party or order number",disabled:locked})):null,
 !setup?box("flex flex-wrap items-end gap-2",box("min-w-[180px] flex-1",field("Select orders used in this tree",select(pick,setPick,available.map(g=>({value:g.key,label:g.order+" · "+g.party+" · "+g.kt})),"Select order or party",locked))),button("+ Add order",add,"secondary",locked||!pick)):null,
 ...orderCards,!p.groups.length&&!busy?txt(ui.subtle,setup?"Select a saved tree to view its items.":"Select an order to view its items."):null,
 box("grid grid-cols-2 gap-2",readout("Selected pieces",total,"pcs"),readout("Approx. item weight",fmt(approx))),
 selected.length?detail("Selected item gold weight & details",...selected.map(r=>box("grid grid-cols-[1fr_115px] items-center gap-2 border-b border-[#d9e4df] py-2",txt("text-sm",r.category+" · "+r.customer_name+" · "+p.qty[r.id]+" pcs"),weight("Actual gold",p.gold[r.id]??"",v=>setP(x=>({...x,gold:{...x.gold,[r.id]:v}})),"",false,undefined,locked)))):null);
 const metalPanel=card("Metal details",
 weight("Tree weight",p.weight,v=>set("weight",v),q?"Multiplier "+q.tree_multiplier:"Enter measured tree weight.",false,undefined,locked,".0001"),
 readout("Suggested casting metal",fmt(q?.suggested_metal)),e("hr","border-[#d9e4df]"),
 weight("New gold · 995 Fine",p.fine,v=>set("fine",v),"Fine Gold issued by weight.",false,undefined,locked),
 box("flex justify-between items-center gap-2",e("strong","text-sm","Old gold / Scrap"),button("+ Add source",()=>set("old",[...p.old,{kt:p.kt,weight:""}]),"secondary",locked||!p.kt||p.old.length>=20)),
 ...p.old.map((r,i)=>{
 const source=q?.old_gold?.find(x=>x.kt===r.kt),ratio=n(r.weight)/n(source?.weight||1);
 return box("rounded-lg border border-[#d9e4df] p-3 space-y-2",box("grid grid-cols-2 gap-2",field("Karat",select(r.kt,v=>changeOld(i,{kt:v}),options(ks),"Select KT",locked)),weight("Weight",r.weight,v=>changeOld(i,{weight:v}),"",false,undefined,locked)),r.kt?txt(ui.subtle,"Available "+grams(stockAt(r.kt))):null,source&&r.kt!==p.kt&&n(r.weight)>0?box(ui.calc,n(source.extra_fine)>0?line("Additional 995 Fine",grams(n(source.extra_fine)*ratio)):line("Additional alloy",grams(n(source.extra_alloy)*ratio))):null,p.old.length>1?button("Remove",()=>set("old",p.old.filter((_,j)=>i!==j)),"danger",locked):null)
 }),
 box(ui.calc,line("Total 995 Fine to issue",grams(q?.fine_issued)),line("Alloy to add",grams(q?.alloy_issued)),line("Expected casting metal",grams(q?.expected_metal),true)),
 weight("Total gold · Actual metal",p.actual,v=>set("actual",v),"Enter actual weighed metal ready for casting.",false,undefined,locked),
 q&&p.actual!==""?box(ui.calc,line("Difference vs suggested",grams(n(p.actual)-n(q.suggested_metal))),line("Input minus actual",grams(q.input_output_difference))):null,
 qerr?txt(ui.error,qerr):key&&!q?txt(ui.subtle,"Calculating metal…"):null,
 q?.shortages?.length?box(ui.error,...q.shortages.map(s=>txt("",s.karat+" "+s.material+": required "+grams(s.required)+" · available "+grams(s.available)))):null);
 const savedSelector=(setup||plans.length>0)?box(ui.card+" p-4",field(setup?"Select saved tree":"Resume saved tree (optional)",select(p.tree||"",v=>chooseSaved(v,plans),plans.map(t=>({value:t.id,label:t.tree_no+" · "+t.kt+" · "+t.tree_status})),setup?"Select tree":"New tree",locked)),setup&&!plans.length&&!busy?txt("mt-2 "+ui.subtle,"No unissued trees. Use Tree Planning to review a new batch."):null):null;
 return h(Shell,{stage:mode,title:setup?"Casting Setup":"Tree Planning",subtitle:setup?"Review tree and metal issue.":"Enter only orders and pieces physically placed on the tree.",refresh:()=>refresh(),busy:busy||post.busy,enabled},
 h(Stock,{stock,kt:p.kt}),h(PostingStatus,{post,onSaved}),post.result?.action==="CREATE_BATCH"&&post.result?.batch_id?box("flex justify-end",link("Open created Casting Batch →","/factory/casting-v2/dashboard?batch="+encodeURIComponent(post.result.batch_id),"primary")):null,error?txt(ui.error,error):null,busy?txt(ui.subtle,"Loading live orders and stock…"):null,savedSelector,
 box("grid items-start gap-4 lg:grid-cols-[minmax(0,1.23fr)_minmax(0,1fr)]",orderPanel,metalPanel),message?txt(ui.error,message):null,
 box("flex flex-wrap justify-end gap-2",button("Reset",()=>{if(window.confirm("Reset the form? No saved record is deleted.")){if(p.tree)chooseSaved(p.tree,plans);else setP(clean());setMessage("")}},"secondary",locked),button("Save Draft",()=>check("Save Draft"),"secondary",locked),!setup?button("Save Tree",()=>check("Save Tree"),"secondary",locked):null,button("Review & Create Casting Batch →",()=>check("Create Casting Batch"),"primary",locked||!total)),
 txt("text-right "+ui.subtle,"Stock is issued only when a casting batch is created."),
 h(Modal,{review,close:()=>setReview(null),confirm:submitReview,enabled,busy:post.busy,disabled:locked},review?box("",e("strong","",review.args.p_payload.target_kt+" · "+review.pieces+" pcs"),line("Tree weight",grams(review.args.p_payload.tree_weight)),review.title==="Create Casting Batch"?box("",line("24KT Fine stock out",grams(review.quote?.fine_issued)),...(review.quote?.old_gold||[]).map(r=>line(r.kt+" Gold stock out",grams(r.weight))),line("Alloy stock out",grams(review.quote?.alloy_issued)),line("Actual metal issued",grams(review.quote?.actual_metal),true)):txt(ui.subtle,"Saving a tree reserves pieces without issuing metal.")):null));
}
const batchPieces=b=>(b.casting_batch_items||[]).reduce((s,r)=>s+n(r.selected_quantity),0);
const batchParties=b=>[...new Set((b.casting_batch_items||[]).map(r=>r.orders?.customer_name).filter(Boolean))].join(", ")||"—";
const batchOrders=b=>[...new Set((b.casting_batch_items||[]).map(r=>r.orders?.order_no).filter(Boolean))].join(", ")||"—";
function Casting({user}){
 const post=usePosting(user.id),[enabled,setEnabled]=useState(false);
 const [batches,setBatches]=useState([]),[active,setActive]=useState(""),[filter,setFilter]=useState("All"),[search,setSearch]=useState(""),[busy,setBusy]=useState(true),[error,setError]=useState("");
 const seq=useRef(0),loaded=useRef(false);
 const refresh=useCallback(async()=>{
  const run=++seq.current;setBusy(true);setError("");
  try{
   const [data,gate]=await Promise.all([all(()=>supabase.from("casting_batches").select("*,casting_batch_items(*,orders(order_no,customer_name)),casting_batch_metal_inputs(*)").in("status",statusList).order("created_at",{ascending:false}).order("id")),supabase.rpc("get_tree_casting_v2_status").then(unwrap)]);
   if(typeof gate?.tree_casting_enabled!=="boolean")throw Error("Tree/Casting status unavailable.");
   const reworks=[],ids=data.map(b=>b.id);
   for(let i=0;i<ids.length;i+=75){const chunk=ids.slice(i,i+75);reworks.push(...await all(()=>supabase.from("process_reworks").select("id,casting_batch_id,from_process,to_process,reason,status,requested_at").in("casting_batch_id",chunk).in("status",["OPEN","IN_PROGRESS"]).order("requested_at",{ascending:false}).order("id")))}
   if(run!==seq.current)return;
   setEnabled(gate.tree_casting_enabled);setBatches(data.map(b=>({...b,rework:reworks.find(r=>r.casting_batch_id===b.id)||null})));
   const requested=!loaded.current?new URLSearchParams(window.location.search).get("batch"):null;loaded.current=true;
   setActive(a=>data.find(b=>b.id===requested||b.batch_no===requested)?.id||(data.some(b=>b.id===a)?a:data.find(b=>b.status==="Casting")?.id||data.find(b=>b.status==="Casting Completed")?.id||""));
  }catch(x){if(run===seq.current){setEnabled(false);setBatches([]);setError(err(x))}}finally{if(run===seq.current)setBusy(false)}
 },[]);
 useEffect(()=>{if(user?.id)refresh()},[user?.id,refresh]);
 const list=batches.filter(b=>(filter==="All"||b.status===filter)&&[b.batch_no,b.kt,batchParties(b),batchOrders(b),b.status].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
 const current=list.find(b=>b.id===active),locked=busy||!!error||post.busy||!!post.pending||!post.ready;
 async function onSaved(result){await refresh();if(result.batch_id)setActive(result.batch_id)}
 function submit(args){if(enabled&&!locked)post.submit("post_casting_action_v2",args,onSaved)}
 return h(Shell,{stage:"casting",title:"Casting Dashboard",subtitle:"Enter casting output and move completed batches to Magnet.",refresh,busy:busy||post.busy,enabled},
 h(PostingStatus,{post,onSaved}),post.result?.action==="MOVE_MAGNET"?box("flex justify-end",link("Open Magnet Dashboard →","/factory/magnet-v2/dashboard","primary")):null,error?txt(ui.error,error):null,box(ui.card+" grid gap-3 p-4 md:grid-cols-[1fr_180px_1.3fr]",field("Find batch / customer",input(search,setSearch,{placeholder:"Batch, party, order…"})),field("Status",select(filter,setFilter,options(["All",...statusList]))),field("Select casting batch",select(current?.id||"",setActive,list.map(b=>({value:b.id,label:b.batch_no+" · "+batchParties(b)+" · "+b.kt})),"Select batch",busy||!!error))),
 busy?txt(ui.subtle,"Loading casting batches…"):current?h(CastingResult,{key:current.id+"|"+current.status+"|"+current.updated_at,b:current,enabled,locked,posting:post.busy,submit}):box(ui.card+" p-5",list.length?"Select a batch to review details.":"No matching casting batches."));
}
function CastingResult({b,enabled,locked,posting,submit}){
 const open=b.status==="Casting",done=b.status==="Casting Completed",pieces=batchPieces(b),issued=n(b.actual_metal_weight);
 const [r,setR]=useState(()=>({received:open?"":String(b.received_weight??""),scrap:open?"":String(b.scrap_weight??""),bad:open?"":String(b.bad_pieces??""),good:open?"":String(b.good_pieces??"")}));
 const [override,setOverride]=useState(false),[review,setReview]=useState(null),[recovered,setRecovered]=useState(""),[message,setMessage]=useState("");
 const put=(k,v)=>setR(x=>({...x,[k]:v}));
 const rec=n(r.received),scrap=n(r.scrap),bad=n(r.bad),good=open?(override?n(r.good):pieces-bad):n(r.good),entered=r.received!==""&&r.scrap!==""&&r.bad!=="",loss=open?issued-rec-scrap:n(b.casting_loss??issued-rec-scrap),rw=b.rework,castingRework=rw&&String(rw.to_process).toLowerCase()==="casting";
 function reviewDone(){
  if(!entered||!valid(r.received)||!valid(r.scrap)||!valid(r.bad,0)||override&&!valid(r.good,0)||!Number.isInteger(good)||good<=0||rec<=0||good+bad>pieces||issued<=0||rec+scrap>issued+.0005){setMessage("Enter actual received weight, scrap and bad pieces. Counts must not exceed issued pieces; actual good pieces and received weight must be positive. Full failure uses Casting Fail.");return}
  try{setMessage("");setReview({title:"Casting Done",action:"done",
   args:castingPayload(b,"DONE",{good_pieces:good,bad_pieces:bad,received_weight:rec,scrap_weight:scrap})})}
  catch(x){setMessage(err(x))}
 }
 const failValid=recovered!==""&&valid(recovered)&&n(recovered)<=issued&&issued>0;
 function submitReview(){
  if(!review||!enabled||locked)return;
  try{
   const args=review.action==="fail"?(failValid?castingPayload(b,"FAIL",{recovered_weight:n(recovered)}):null):
    review.action==="move"?castingPayload(b,"MOVE_MAGNET"):review.args;
   if(!args){setMessage("Enter measured recovered weight.");return}
   setReview(null);submit(args);
  }catch(x){setMessage(err(x))}
 }
 const details=box(ui.card+" grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-[#d9e4df]",...[["Batch details",b.batch_no],["Customer",batchParties(b)],["Karat",b.kt],["Pieces",pieces+" pcs"]].map(([l,v])=>box("min-w-0 p-4",txt(ui.subtle,l),e("strong","block break-words text-lg",v))));
 const receivedPanel=box("",box(ui.head+" bg-[#e7f3ea]",e("h2","","↙ Received")),box(ui.body,
 open?weight("Items received weight",r.received,v=>put("received",v),"",false,undefined,locked):readout("Items received weight",fmt(b.received_weight)),
 open?weight("Casting scrap weight",r.scrap,v=>put("scrap",v),castingRework?"Enter cumulative scrap including previously recovered metal.":"Recovered scrap will be credited immediately to same-karat Gold stock.",false,undefined,locked):readout("Casting scrap",fmt(b.scrap_weight)),
 open?weight("Bad pieces",r.bad,v=>put("bad",v),"",true,pieces,locked):readout("Bad pieces",b.bad_pieces??"—","pcs"),
 box(ui.calc,line("Good pieces",(open&&r.bad===""&&!override?"—":open?good:b.good_pieces??"—")+" pcs"),line("Casting loss",open&&!entered?"—":grams(loss)),line(open?"New scrap credit · "+b.kt+" Gold":"Recorded casting scrap · "+b.kt,open?castingRework?"Verified on posting":grams(r.scrap):grams(b.scrap_weight),true)),
 open&&entered&&loss<-.0005?txt(ui.error,"Received weight + scrap exceeds issued metal."):null));
 return box("space-y-4",details,box("flex flex-wrap items-center gap-2",e("span",ui.badge,b.status),txt(ui.subtle,batchOrders(b))),
 rw?box("rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900",e("strong","","Rework · "+rw.from_process+" → "+rw.to_process),txt("",rw.reason||"")):null,
 box(ui.card+" grid md:grid-cols-2 md:divide-x md:divide-[#d9e4df]",box("",box(ui.head+" bg-[#f3f7f4]",e("h2","","↗ Issued")),box(ui.body,readout("Total gold issued",fmt(issued),"g","Automatically from casting batch."),readout("Tree weight",fmt(b.tree_weight)),readout("Selected pieces",pieces,"pcs"))),receivedPanel),
 detail("Batch details & item summary",table(["Item / Party","Sample / Die","Qty"],(b.casting_batch_items||[]).map(i=>[box("",e("strong","",i.category||"Item"),txt(ui.subtle,i.orders?.customer_name||"—")),(i.sample_unique_id||"—")+" · "+(i.die_no||"—"),i.selected_quantity])),(b.casting_batch_metal_inputs||[]).length?box(ui.calc,...b.casting_batch_metal_inputs.map(i=>line((i.source_name||i.source_type)+" · "+(i.source_kt||""),grams(i.weight)))):null,
 open?e("label","flex items-center gap-2 text-sm font-semibold",h("input",{type:"checkbox",className:"size-4 accent-[#17634e]",checked:override,disabled:locked,onChange:x=>{setOverride(x.target.checked);put("good",r.bad===""?"":String(Math.max(0,pieces-bad)))}}),"Good pieces override (optional)"):null,open&&override?weight("Actual good pieces",r.good,v=>put("good",v),"",true,undefined,locked):null),
 message?txt(ui.error,message):null,
 open?box("flex justify-between gap-3",button("Casting Fail",()=>{setRecovered("");setReview({title:"Casting Fail",action:"fail"})},"danger",!!rw||locked),button("Casting Done →",reviewDone,"primary",locked)):done?box("flex justify-end",button("Move to Magnet →",()=>setReview({title:"Move to Magnet",action:"move"}),"primary",locked)):null,
 h(Modal,{review,close:()=>setReview(null),confirm:submitReview,enabled,busy:posting,disabled:locked||(review?.action==="fail"&&!failValid)},review?box("",e("strong","",""+b.batch_no+" · "+b.kt),review.action==="done"?box("",line("Good pieces",good+" pcs"),line("Bad pieces",bad+" pcs"),line("Received",grams(rec)),line("Casting scrap",grams(scrap)),line("Casting loss",grams(loss),true)):review.action==="fail"?box("space-y-2",weight("Actual recovered metal",recovered,setRecovered,"",false,issued,locked),recovered!==""&&(!valid(recovered)||n(recovered)>issued)?txt(ui.error,"Recovered weight must be within issued weight."):line("Casting loss",recovered===""?"—":grams(issued-n(recovered))),txt(ui.subtle,"Recovered metal returns to same-karat stock and the order is released. Rework/history must be reconciled.")):txt("text-sm","Completed casting batch will move to Magnet.")):null));
}
export default function TreeCastingV2({mode}){
 const {user,loading}=useRequireAuth();
 if(loading||!user)return e("main","min-h-screen bg-[#f1f5f3] p-6 text-[#172d2b]","Checking login…");
 return mode==="casting"?h(Casting,{user}):h(Planner,{mode,user});
}
