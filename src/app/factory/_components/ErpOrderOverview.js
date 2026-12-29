"use client";

import {createElement as h,createContext,useContext,useEffect,useMemo,useState} from "react";
import {usePathname} from "next/navigation";
import {supabase} from "../../../lib/supabaseClient";
import {orderStats} from "./erpOrdersModel";

const Context=createContext(null);
const empty=(owner=null)=>({owner,orders:null,error:"",loading:false});
export const useErpOrders=()=>useContext(Context);
const PAGE_SIZE=200;
let notificationSequence=0;
function notificationTopic(){
  // A new topic per subscription prevents an asynchronous removeChannel
  // during Strict Mode/route changes from reusing an already joined channel.
  return "annvi-erp-notify-"+Date.now().toString(36)+"-"+(++notificationSequence).toString(36)+"-"+Math.random().toString(36).slice(2);
}

export async function readOrders() {
  const rows=[],ids=new Set();let expected=null;
  for(let start=0,i=0;i<500;i++){
    const {data,error,count}=await supabase.from("orders")
      .select("id,order_no,customer_name,customer_mobile,delivery_date,priority,status,created_at,order_items(id,quantity,approx_weight)",{count:"exact"})
      .order("created_at",{ascending:false}).order("id",{ascending:false}).range(start,start+PAGE_SIZE-1);
    if(error)throw error;
    if(!Array.isArray(data))throw Error("Order response unavailable.");
    if(Number.isInteger(count)&&count>=0){
      if(expected!==null&&expected!==count)throw Error("Orders changed during refresh. Retry.");
      expected=count;
    }
    for(const row of data){
      if(!row?.id||ids.has(row.id)||!Array.isArray(row.order_items))throw Error("Incomplete or changed order list. Retry.");
      ids.add(row.id);rows.push(row);
    }
    if(expected!==null){
      if(rows.length===expected)return rows;
      if(rows.length>expected||!data.length)throw Error("Order list incomplete.");
    }else if(data.length<PAGE_SIZE)return rows;
    start+=data.length;
  }
  throw Error("Order read limit reached.");
}
function playBeep(){
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    const ctx=new Audio(),osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.connect(gain);gain.connect(ctx.destination);osc.frequency.value=700;gain.gain.value=0.08;
    osc.onended=()=>{void ctx.close().catch(()=>{})};
    osc.start();osc.stop(ctx.currentTime+0.25);
  }catch{/* Browser may block sound without a gesture. */}
}

export default function ErpOrderOverview({userId,sample,active,children}){
  const pathname=usePathname();
  // The rewritten list and Add Production Order have no local channel.
  // Keep the earlier exclusion only on untouched legacy detail/success routes.
  const legacyOrdersPage=String(pathname||"").startsWith("/orders/")&&pathname!=="/orders/add";
  const [state,setState]=useState(()=>empty());
  const [version,setVersion]=useState(0);
  const [notice,setNotice]=useState(null);
  useEffect(()=>{
    if(!userId||sample||!active)return;
    let done=false,running=false;
    async function load(){
      if(done||running)return;
      running=true;setState(prev=>({...((prev.owner===userId)?prev:empty(userId)),loading:true}));
      try{
        const orders=await readOrders();
        if(!done){setState({owner:userId,orders,error:"",loading:false})}
      }catch(e){
        if(!done)setState(prev=>({owner:userId,orders:prev.owner===userId?prev.orders:null,error:e?.message||"Order status unavailable.",loading:false}));
      }finally{running=false}
    }
    void load();
    const poll=()=>{if(document.visibilityState!=="hidden")void load()};
    const timer=setInterval(poll,10000);
    window.addEventListener("focus",poll);
    return()=>{done=true;clearInterval(timer);window.removeEventListener("focus",poll)};
  },[userId,sample,active,version]);
  // Single workspace subscription on the redesigned list and form, with a
  // fresh topic per mount. Notify the order list through context revision.
  useEffect(()=>{
    setNotice(null);
    if(!userId||sample||legacyOrdersPage)return;
    let disposed=false,timeout=null,channel=null;
    try{
      channel=supabase.channel(notificationTopic());
      channel.on("postgres_changes",{event:"INSERT",schema:"public",table:"orders"},payload=>{
        if(disposed)return;
        const row=payload.new;
        if(!row?.id)return;
        setNotice({owner:userId,order_no:row.order_no,customer_name:row.customer_name});
        playBeep();setVersion(v=>v+1);
        clearTimeout(timeout);timeout=setTimeout(()=>{if(!disposed)setNotice(null)},8000);
      }).subscribe();
    }catch(e){
      // Notification subscription failure must not crash the workspace.
      // The separate order-status polling remains available.
      console.warn("ERP order notification subscription unavailable",e?.message||e);
    }
    return()=>{
      disposed=true;clearTimeout(timeout);
      if(channel){try{void Promise.resolve(supabase.removeChannel(channel)).catch(()=>{})}catch{}}
    };
  },[userId,sample,legacyOrdersPage]);
  const value=state.owner===userId&&!sample?state:empty(userId);
  const stats=useMemo(()=>value.orders?orderStats(value.orders):null,[value.orders]);
  const context={...value,stats,revision:version,refresh:()=>setVersion(i=>i+1)};
  return h(Context.Provider,{value:context},children,
    !sample&&!legacyOrdersPage&&notice?.owner===userId?h("aside",{className:"afw-order-toast",role:"status"},
      h("b",null,"New production order"),h("div",null,notice.order_no||"—"),h("div",null,notice.customer_name||"—")):null);
}
