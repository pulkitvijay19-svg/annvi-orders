"use client";

import { createElement as h, Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";
import { useRequireAuth } from "../../lib/useRequireAuth";
import { useLanguage } from "../../context/LanguageContext";
import { useErpOrders } from "../factory/_components/ErpOrderOverview";
import {
  indiaDate, orderTotals, isDelayedProductionOrder, filterProductionOrders,
  productionFiltersFromParams, PRODUCTION_STATUS_OPTIONS,
  PRODUCTION_PRIORITY_OPTIONS, PRODUCTION_DATE_OPTIONS,
} from "../factory/_components/erpOrdersModel";
import "./productionOrders.css";

const PAGE_SIZE=200;
const empty=(owner=null)=>({owner,rows:null,loading:true,error:""});

async function readProductionOrders() {
  const rows=[],seen=new Set();
  let expected=null;
  for (let page=0;page<500;page++) {
    const {data,error,count}=await supabase.from("orders")
      .select("id,order_no,customer_name,customer_mobile,delivery_date,priority,status,created_at,order_items(id,category,quantity,approx_weight),order_images(id,image_url)",{count:"exact"})
      .order("created_at",{ascending:false}).order("id",{ascending:false})
      .range(rows.length,rows.length+PAGE_SIZE-1);
    if(error) throw error;
    if(!Array.isArray(data)||data.length>PAGE_SIZE) throw new Error("Production order list unavailable.");
    if(Number.isInteger(count)&&count>=0){
      if(expected!==null&&expected!==count) throw new Error("Production orders changed during refresh. Please retry.");
      expected=count;
    }
    for(const row of data){
      if(!row?.id||seen.has(row.id)||!Array.isArray(row.order_items)||!Array.isArray(row.order_images))
        throw new Error("Incomplete or changed production order list. Please retry.");
      seen.add(row.id);rows.push(row);
    }
    if(expected!==null){
      if(rows.length===expected)return rows;
      if(rows.length>expected||!data.length)throw new Error("Production order list incomplete.");
    }else if(data.length<PAGE_SIZE)return rows;
  }
  throw new Error("Production order read limit reached.");
}

function useProductionOrders(userId,revision) {
  const [state,setState]=useState(()=>empty());
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    if(!userId)return;
    let disposed=false,running=false;
    async function load(){
      if(disposed||running)return;
      running=true;
      setState(prev=>({...((prev.owner===userId)?prev:empty(userId)),loading:true}));
      try{
        const rows=await readProductionOrders();
        if(!disposed)setState({owner:userId,rows,loading:false,error:""});
      }catch(error){
        if(!disposed)setState(prev=>({...((prev.owner===userId)?prev:empty(userId)),loading:false,
          error:error?.message||"Unable to load production orders."}));
      }finally{running=false;}
    }
    const poll=()=>{if(document.visibilityState!=="hidden")void load();};
    void load();
    const timer=setInterval(poll,10000);
    window.addEventListener("focus",poll);
    document.addEventListener("visibilitychange",poll);
    return()=>{disposed=true;clearInterval(timer);window.removeEventListener("focus",poll);document.removeEventListener("visibilitychange",poll);};
  },[userId,revision,reload]);
  return {...(state.owner===userId?state:empty(userId)),refresh:()=>setReload(v=>v+1)};
}

const norm=value=>String(value||"").trim().toLowerCase();
function statusClass(value){
  const status=norm(value);
  if(status==="new")return "po-new";
  if(status==="ready")return "po-ready";
  if(status==="delivered"||status==="dispatched")return "po-delivered";
  if(status==="hold")return "po-hold";
  if(status==="cancelled"||status==="canceled")return "po-cancelled";
  if(["approved","in production","stone setting","polish/qc"].includes(status))return "po-production";
  return "";
}
function priorityClass(value){
  return norm(value)==="super urgent"?"po-super":norm(value)==="urgent"?"po-urgent":"";
}
function Badge({value,kind}){
  return h("span",{className:"po-badge "+(kind==="priority"?priorityClass(value):statusClass(value))},value||"—");
}
function formatDate(value){
  if(!value)return "—";
  const match=String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match?match[3]+"-"+match[2]+"-"+match[1]:String(value);
}
function Delivery({order,today}){
  const late=isDelayedProductionOrder(order,today),dueToday=order.delivery_date===today;
  return h("div",{className:late?"po-overdue":dueToday?"po-today":""},
    h("span",null,formatDate(order.delivery_date)),
    late?h("small",null,"Delayed"):dueToday?h("small",null,"Today"):null);
}
function OrderImage({url,noImage}){
  const [failed,setFailed]=useState(false);
  return url&&!failed
    ?h("img",{src:url,alt:"Design",className:"po-image",loading:"lazy",onError:()=>setFailed(true)})
    :h("span",{className:"po-image po-no-image",title:noImage,"aria-label":noImage},"—");
}
function designImage(order,t){
  const url=order.order_images?.[0]?.image_url;
  return h(OrderImage,{key:url||"no-image",url,noImage:t("no_image")});
}
function totalsDisplay(order){
  const totals=orderTotals(order);
  return {pieces:totals.pieces===null?"—":String(totals.pieces),weight:totals.weight===null?"—":totals.weight.toFixed(3)+" g"};
}
function ViewLink({order,t}){
  return h(Link,{href:"/orders/"+encodeURIComponent(order.id),className:"po-button po-small",prefetch:false},t("view")," ›");
}
function FilterField({id,label,children}){
  return h("div",{className:"po-field"},h("label",{htmlFor:id},label),children);
}
function FilterSelect({id,label,value,onChange,options}){
  return h(FilterField,{id,label},
    h("select",{id,value,onChange:e=>onChange(e.target.value)},
      ...options.map(option=>h("option",{key:option,value:option},
        option==="Pending"?"Pending (all open)":option))));
}
function OrderTable({orders,today,t}){
  const headers=[t("image"),t("order_no"),"Party / Customer",t("pieces"),"Approx. wt.",t("delivery"),t("priority"),t("status"),t("action")];
  return h("div",{className:"po-table-wrap"},
    h("table",{className:"po-table","aria-label":"Production orders"},
      h("thead",null,h("tr",null,...headers.map((label,index)=>h("th",{key:index,scope:"col",className:index===3||index===4?"po-number":""},label)))),
      h("tbody",null,...orders.map(order=>{
        const totals=totalsDisplay(order);
        return h("tr",{key:order.id},
          h("td",null,designImage(order,t)),
          h("td",{className:"po-order-id"},order.order_no||"—"),
          h("td",{className:"po-party"},h("strong",null,order.customer_name||"—"),h("small",null,order.customer_mobile||"—")),
          h("td",{className:"po-number"},totals.pieces),
          h("td",{className:"po-number"},totals.weight),
          h("td",null,h(Delivery,{order,today})),
          h("td",null,h(Badge,{value:order.priority,kind:"priority"})),
          h("td",null,h(Badge,{value:order.status,kind:"status"})),
          h("td",null,h(ViewLink,{order,t})));
      }))));
}
function OrderCards({orders,today,t}){
  return h("div",{className:"po-cards"},...orders.map(order=>{
    const totals=totalsDisplay(order);
    return h("article",{className:"po-card",key:order.id},
      h("div",{className:"po-card-top"},
        designImage(order,t),
        h("div",{className:"po-card-party"},h("strong",{className:"po-order-id"},order.order_no||"—"),
          h("strong",null,order.customer_name||"—"),h("small",null,order.customer_mobile||"—")),
        h(ViewLink,{order,t})),
      h("div",{className:"po-card-stats"},
        h("div",null,h("small",null,t("pieces")),h("strong",null,totals.pieces)),
        h("div",null,h("small",null,"Approx. wt."),h("strong",null,totals.weight)),
        h("div",null,h("small",null,t("delivery")),h(Delivery,{order,today}))),
      h("div",{className:"po-card-labels"},h(Badge,{kind:"priority",value:order.priority}),h(Badge,{kind:"status",value:order.status})));
  }));
}
function ProductionOrdersContent(){
  const router=useRouter(),params=useSearchParams();
  const {user,loading:authLoading}=useRequireAuth();
  const {t}=useLanguage();
  const orderContext=useErpOrders();
  const data=useProductionOrders(user?.id||null,orderContext?.revision||0);
  const [filters,setFilters]=useState(()=>productionFiltersFromParams(params));
  const [search,setSearch]=useState("");
  const paramKey=params?.toString()||"";
  useEffect(()=>{setFilters(productionFiltersFromParams(new URLSearchParams(paramKey)));},[paramKey]);
  const today=indiaDate();
  const filtered=useMemo(()=>filterProductionOrders(data.rows||[],{...filters,search},today),[data.rows,filters,search,today]);
  const change=(field,value)=>setFilters(prev=>({...prev,[field]:value}));
  function reset(){
    setSearch("");setFilters({status:"All",priority:"All",date:"All"});
    if(paramKey)router.replace("/orders",{scroll:false});
  }
  if(authLoading||!user)return h("main",{className:"po-page"},h("p",{role:"status"},"Checking login…"));
  return h("main",{className:"po-page"},
    h("div",{className:"po-heading"},
      h("h1",null,"View Production Orders"),
      h("div",{className:"po-actions"},
        h("button",{className:"po-button",type:"button",onClick:data.refresh,disabled:data.loading},data.loading?"Updating…":"↻ Refresh"),
        h(Link,{className:"po-button po-primary",href:"/orders/add"},"+ Add Production Order"))),
    h("section",{className:"po-panel"},
      h("div",{className:"po-filters"},
        h(FilterField,{id:"po-search",label:"Search order / party / mobile"},
          h("input",{id:"po-search",type:"search",value:search,onChange:e=>setSearch(e.target.value),placeholder:t("search_orders")})),
        h(FilterSelect,{id:"po-status",label:t("status"),value:filters.status,onChange:v=>change("status",v),options:PRODUCTION_STATUS_OPTIONS}),
        h(FilterSelect,{id:"po-priority",label:t("priority"),value:filters.priority,onChange:v=>change("priority",v),options:PRODUCTION_PRIORITY_OPTIONS}),
        h(FilterSelect,{id:"po-date",label:t("delivery"),value:filters.date,onChange:v=>change("date",v),options:PRODUCTION_DATE_OPTIONS})),
      h("div",{className:"po-bar"},
        h("span",{className:"po-muted",role:"status"},data.rows?t("showing")+" "+filtered.length+" "+t("of")+" "+data.rows.length+" production orders":data.loading?t("loading_orders"):"Production order count unavailable"),
        h("button",{type:"button",className:"po-button po-small",onClick:reset},t("reset")))),
    data.error?h("div",{className:"po-error",role:"alert"},
      h("span",null,data.rows?"Production order data may be stale. ":"Unable to load production orders. ",data.error),
      h("button",{type:"button",className:"po-button",onClick:data.refresh,disabled:data.loading},"Retry")):null,
    h("section",{className:"po-panel po-results","aria-busy":data.loading},
      !data.rows?h("p",{className:"po-empty"},data.loading?t("loading_orders"):"Production orders unavailable. Use Refresh to retry."):
        filtered.length?h("div",null,h(OrderTable,{orders:filtered,today,t}),h(OrderCards,{orders:filtered,today,t})):
        h("p",{className:"po-empty"},data.rows.length?"No matching production orders.":"No production orders found.")));
}
export default function ProductionOrdersPage(){
  return h(Suspense,{fallback:h("main",{className:"po-page"},h("p",{role:"status"},"Loading production orders…"))},h(ProductionOrdersContent));
}
