"use client";

import {createElement as h,useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import {FACTORY_GROUPS,ACTIVE_BATCH_STATUSES,currentFactoryItem,workspaceHref,countActiveBatches,countTreeOrders,currentPending,canShowCorrection} from "./factoryWorkspaceNav";

import ErpOrderOverview from "./ErpOrderOverview";
import ErpWorkspaceTools from "./ErpWorkspaceTools";

const PAGE_SIZE=200;
const POLL_MS=10000;

async function readAll(makeQuery) {
  const rows=[];
  let expected=null;
  for(let page=0,start=0;page<250;page++) {
    const result=await makeQuery().range(start,start+PAGE_SIZE-1);
    if(result.error) throw result.error;
    if(!Array.isArray(result.data)||result.data.length>PAGE_SIZE) throw Error("Queue response unavailable.");
    if(Number.isInteger(result.count)&&result.count>=0){
      if(expected!==null&&expected!==result.count)throw Error("Queue changed during refresh.");
      expected=result.count;
    }
    rows.push(...result.data);
    if(expected!==null){
      if(rows.length===expected)return rows;
      if(rows.length>expected||!result.data.length)throw Error("Queue read incomplete.");
    }else if(result.data.length<PAGE_SIZE)return rows;
    start+=result.data.length;
  }
  throw Error("Queue read limit reached; refresh counts.");
}
async function batchCount() {
  const rows=await readAll(()=>supabase.from("casting_batches")
    .select("id,status",{count:"exact"}).in("status",ACTIVE_BATCH_STATUSES).order("id"));
  return countActiveBatches(rows);
}
async function treeCount() {
  const rows=await readAll(()=>supabase.rpc("get_tree_planning_items_v2",{p_edit_tree_id:null},{count:"exact"}).order("id"));
  return countTreeOrders(rows);
}
async function saleCount() {
  const result=await supabase.rpc("get_sale_v2_status");
  if(result.error)throw result.error;
  const raw=result.data?.in_stock_pieces;
  const count=Number(raw);
  if(raw===null||raw===undefined||raw===""||!Number.isSafeInteger(count)||count<0)
    throw Error("Sale stock count unavailable.");
  return count;
}
const blank=(owner=null)=>({owner,value:{},loading:false,unavailable:false,at:null});

function useQueueCounts(userId,sample,pathname) {
  const [state,setState]=useState(()=>blank());
  const [refreshVersion,setRefreshVersion]=useState(0);
  const refresh=useCallback(()=>setRefreshVersion(i=>i+1),[]);
  useEffect(()=>{
    if(!userId||sample){setState(blank(userId));return}
    let stopped=false,running=false;
    async function load(){
      if(stopped||running)return;
      running=true;
      setState(prev=>({...((prev.owner===userId)?prev:blank(userId)),loading:true}));
      try{
        const [batches,tree,sale]=await Promise.allSettled([batchCount(),treeCount(),saleCount()]);
        if(stopped)return;
        const unavailable=[batches,tree,sale].some(item=>item.status!=="fulfilled");
        const value={...(batches.status==="fulfilled"?batches.value:{}),...(tree.status==="fulfilled"?{tree:tree.value}:{}),...(sale.status==="fulfilled"?{sale:sale.value}:{})};
        setState({owner:userId,value,loading:false,unavailable,at:new Date()});
      }finally{running=false}
    }
    void load();
    const interval=setInterval(()=>{if(document.visibilityState!=="hidden")void load()},POLL_MS);
    const focus=()=>{if(document.visibilityState!=="hidden")void load()};
    window.addEventListener("focus",focus);
    document.addEventListener("visibilitychange",focus);
    return()=>{stopped=true;clearInterval(interval);window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",focus)};
  },[userId,sample,pathname,refreshVersion]);
  const visible=(!sample&&state.owner===userId)?state:blank(userId);
  return {...visible,refresh};
}

function QueueNav({current,pathname,counts,sample,onNavigate,canCorrect,onCorrection,mobile=false}) {
  return h("nav",{className:"afw-nav", "aria-label":mobile?"ERP workspace (mobile)":"ERP workspace"},
    ...FACTORY_GROUPS.map(group=>h("div",{className:"afw-navgroup",key:group.label},
      h("p",{className:"afw-groupname"},group.label),
      ...group.items.map(item=>{
        const selected=item.id===current.id,
          href=workspaceHref(item,sample),
          value=counts.value[item.id],
          available=Number.isInteger(value)&&value>=0&&!sample,
          hasQueue=!!item.queue,
          badge=hasQueue?h("span",{key:"count",className:"afw-badge"+(available&&value>0?" afw-waiting":""),title:available?value+" "+item.queue+" waiting":"Waiting count unavailable","aria-label":available?value+" "+item.queue+" waiting":"Waiting count unavailable"},available?String(value):"—"):null,
          content=[h("span",{className:"afw-icon",key:"icon","aria-hidden":"true"},item.icon),h("span",{className:"afw-navlabel",key:"label"},item.label),badge],
          cl="afw-navitem"+(selected?" afw-selected":"")+(item.child?" afw-child":"");
        if(!href)return h("span",{key:item.id,className:cl+" afw-disabled","aria-disabled":"true",title:"Available in live mode only"},...content);
        // Selected page acts as a normal link. Same-page clicks preserve its
        // current batch or mode query rather than clearing in-process selection.
        if(selected&&pathname===item.url)return h("button",{type:"button",key:item.id,className:cl,"aria-current":"page",onClick:()=>onNavigate(null,item)},...content);
        // A detail screen (e.g. Magnet Process) can still use its highlighted
        // Magnet button to return directly to the module dashboard.
        return h(Link,{key:item.id,href,prefetch:false,className:cl,"aria-current":selected?"page":undefined,onClick:e=>onNavigate(e,item)},...content);
      })
    )),
    canCorrect&&!sample?h("button",{type:"button",className:"afw-navitem afw-correction",onClick:onCorrection},h("span",{className:"afw-icon","aria-hidden":"true"},"↶"),h("span",{className:"afw-navlabel"},"Manufacturing Correction")):null,
    h("div",{className:"afw-navfoot"},
      sample?h("p",null,"Sample mode · Live queues hidden."):h("div",null,
        h("p",null,"Waiting batches · Tree Planning counts orders · Sale counts finished pieces."),
        h("div",{className:"afw-refreshrow"},
          h("span",{role:"status",className:counts.unavailable?"afw-warning":""},
            counts.loading?"Updating…":counts.unavailable?"Some counts unavailable":counts.at?"Counts updated "+counts.at.toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Kolkata"}):"Loading counts…"),
          h("button",{className:"afw-refresh",type:"button",onClick:counts.refresh,disabled:counts.loading,"aria-label":"Refresh process counts",title:"Refresh process counts"},"↻")
        )
      )
    )
  );
}

function WorkspaceShell({children,current,pathname}) {
  const {user,loading}=useRequireAuth();
  const query=useSearchParams();
  // Only existing routes with supported demo mode may claim to be sample.
  const sample=!!current.sample&&query?.get("sample")==="1";
  const userId=user?.id||null;
  const counts=useQueueCounts(userId, sample, pathname);
  const [menuOpen,setMenuOpen]=useState(false);
  const [tool,setTool]=useState(null);
  const menuButton=useRef(null), headerRef=useRef(null), workspaceRef=useRef(null);
  useEffect(()=>{setMenuOpen(false);setTool(null)},[pathname,query?.toString(),userId]);
  const canCorrect=canShowCorrection(user);
  const onCorrection=()=>{if(canCorrect&&!sample){setMenuOpen(false);setTool("correction")}};
  useEffect(()=>{
    const header=headerRef.current,workspace=workspaceRef.current;
    if(!header||!workspace)return;
    const measure=()=>workspace.style.setProperty("--afw-header-height",Math.ceil(header.getBoundingClientRect().height)+"px");
    measure();
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;
    observer?.observe(header);
    window.addEventListener("resize",measure);
    return()=>{observer?.disconnect();window.removeEventListener("resize",measure)};
  },[userId,loading,sample]);
  useEffect(()=>{
    if(!menuOpen)return;
    const keydown=e=>{if(e.key==="Escape"){setMenuOpen(false);menuButton.current?.focus()}};
    window.addEventListener("keydown",keydown);
    return()=>window.removeEventListener("keydown",keydown);
  },[menuOpen]);

  function allowLeave() {
    if(!sample&&userId) {
      let pending=false;
      try{pending=currentPending(current.id,userId,window.localStorage,window.sessionStorage)}catch{}
      if(pending&&!window.confirm("A posting confirmation is still pending in "+current.label+". Use Retry same request here to verify it. Leave this process anyway?"))return false;
    }
    return true;
  }
  function navigate(event,item) {
    if(!event){setMenuOpen(false);return}
    if(!allowLeave()){event.preventDefault();return}
    setMenuOpen(false);
  }
  function goHome(event){
    if(sample&&!window.confirm("Leave sample mode and open the live Dashboard?")){event.preventDefault();return}
    navigate(event,null);
  }
  if(loading||!user)return h("div",{className:"afw-auth",role:"status"},"Checking login…");
  return h("div",{ref:workspaceRef,className:"afw-workspace"},
    h("header",{ref:headerRef,className:"afw-header"},
      h(Link,{href:"/factory/manufacturing-dashboard",prefetch:false,onClick:goHome,className:"afw-brand afw-brand-link"},h("div",{className:"afw-monogram","aria-hidden":"true"},"AG"),
        h("div",null,h("div",{className:"afw-brandtitle"},"ANNVI GOLD"),h("div",{className:"afw-brandcaption"},"ERP workspace"))),
      h("div",{className:"afw-header-right"},
        h("div",{className:"afw-current"},h("span",null,"Current page"),h("strong",null,current.label)),
        sample?h("div",{className:"afw-sample"},h("span",null,"Sample preview"),h(Link,{href:"/factory/manufacturing-dashboard",prefetch:false,onClick:()=>setMenuOpen(false)},"Go to live workspace")):null,
        h(ErpWorkspaceTools,{key:userId,user,sample,tool,setTool,allowLeave}),
        h("button",{type:"button",ref:menuButton,className:"afw-menu-toggle","aria-expanded":menuOpen,"aria-controls":"afw-mobile-menu",onClick:()=>setMenuOpen(v=>!v)},menuOpen?"Close menu":"☰ Menu")
      ),
      menuOpen?h("div",{className:"afw-mobile-wrap",id:"afw-mobile-menu"},
        h(QueueNav,{current,pathname,counts,sample,onNavigate:navigate,canCorrect,onCorrection,mobile:true})):null
    ),
    menuOpen?h("button",{className:"afw-scrim",type:"button","aria-label":"Close process menu",onClick:()=>{setMenuOpen(false);menuButton.current?.focus()}}):null,
    h("div",{className:"afw-body"},
      h("aside",{className:"afw-sidebar"},h(QueueNav,{current,pathname,counts,sample,onNavigate:navigate,canCorrect,onCorrection})),
      h("div",{className:"afw-content"},h(ErpOrderOverview,{userId,sample,active:current.id==="dashboard"},children))
    )
  );
}

export default function FactoryWorkspace({children}) {
  const pathname=usePathname();
  const current=currentFactoryItem(pathname);
  // Do NOT change Process Control or any unknown route's existing
  // authentication, layout, access checks or behavior.
  if(!current)return children;
  return h(WorkspaceShell,{current,pathname},children);
}
