"use client";

import {createElement as h,useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import {KARATS,ALLOYS,STAGE_LABELS,numberOrNull,grams,count,percent,dateLabel,timeLabel,validateDashboard,stockBalance,trackedRows,alertItems,lossRows} from "./dashboardModel";
import "./manufacturingDashboard.css";
import {useErpOrders} from "../_components/ErpOrderOverview";
import {ORDER_LINKS,orderTotals} from "../_components/erpOrdersModel";
import {useLanguage} from "../../../context/LanguageContext";

const REFRESH_MS=30000;
const errorMessage=e=>e?.message||"Unable to load the manufacturing dashboard.";
const initial=(owner=null)=>({owner,snapshot:null,error:"",loading:false});

function useDashboard(userId) {
  const [state,setState]=useState(()=>initial());
  const [refreshKey,setRefreshKey]=useState(0);
  useEffect(()=>{
    if(!userId){setState(initial());return}
    let cancelled=false,busy=false;
    async function load(){
      if(cancelled||busy)return;
      busy=true;
      setState(prev=>({...((prev.owner===userId)?prev:initial(userId)),loading:true}));
      try{
        // MD-02 is the sole data source: authenticated, read-only reporting.
        const {data,error}=await supabase.rpc("get_manufacturing_dashboard_v2");
        if(error)throw error;
        const snapshot=validateDashboard(data);
        if(!cancelled)setState({owner:userId,snapshot,error:"",loading:false});
      }catch(e){
        if(!cancelled)setState(prev=>({owner:userId,snapshot:prev.owner===userId?prev.snapshot:null,error:errorMessage(e),loading:false}));
      }finally{busy=false}
    }
    void load();
    const focus=()=>{if(document.visibilityState!=="hidden")void load()};
    const interval=setInterval(focus,REFRESH_MS);
    window.addEventListener("focus",focus);
    document.addEventListener("visibilitychange",focus);
    return()=>{cancelled=true;clearInterval(interval);window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",focus)};
  },[userId,refreshKey]);
  const current=state.owner===userId?state:initial(userId);
  return {...current,refresh:()=>setRefreshKey(k=>k+1)};
}

function Button({children,onClick,disabled=false,className="",title,ariaLabel}) {
  return h("button",{type:"button",className:"md-button "+className,onClick,disabled,title,"aria-label":ariaLabel},children);
}
function Panel({title,action,children,className=""}) {
  return h("section",{className:"md-panel "+className},
    h("div",{className:"md-panelhead"},h("h2",null,title),action||null),
    children);
}
function Metric({label,value,unit,title}) {
  return h("div",{className:"md-panel md-metric",title},
    h("div",{className:"md-label"},label),
    h("div",{className:"md-large"},value,unit&&value!=="—"?h("span",{className:"md-unit"}," "+unit):null));
}
function Row({label,value,muted=false,warning=false}) {
  return h("div",{className:"md-row"},
    h("span",{className:muted?"md-muted":""},label),
    h("strong",{className:warning?"md-warntext":""},value));
}
function DetailsButton({label="Details",onClick}) {
  return h(Button,{className:"md-link",onClick,ariaLabel:label},label+" ›");
}
function SmallBadge({children,warning=false}) {
  return h("span",{className:"md-badge"+(warning?" md-badge-warning":"")},children);
}
function DataTable({headers,rows,empty="No records",className=""}) {
  return h("div",{className:"md-table-scroll "+className},h("table",{className:"md-table"},
    h("thead",null,h("tr",null,...headers.map((x,i)=>h("th",{key:i,scope:"col",className:x.numeric?"md-r":""},x.label)))),
    h("tbody",null,rows.length?rows.map(r=>h("tr",{key:r.key},...r.cells.map((x,i)=>h("td",{key:i,className:headers[i]?.numeric?"md-r":""},x)))):h("tr",null,h("td",{colSpan:headers.length,className:"md-empty"},empty)))));
}
const head=(label,numeric=false)=>({label,numeric});
const fixed=(s)=>h("span",{className:"md-clip",title:s||""},s||"—");
const noData="No recorded values";

function Tracking({snapshot,query,setQuery,filter,setFilter,tabs}) {
  const rows=useMemo(()=>trackedRows(snapshot,query,filter),[snapshot,query,filter]);
  const countBatches=rows.reduce((a,r)=>a+Number(r.member_count),0);
  const headers=[head("Batch / Order"),head("Party"),head("KT"),head("Pcs",true),head("Wt (g)",true),head("Process"),head("Age")];
  const body=rows.map(r=>{
    const age=numberOrNull(r.age_days);
    return {key:r.row_key,cells:[
      h("div",{className:"md-track-id"},h("b",{title:r.batch_no||""},r.club?"Club · "+count(r.member_count)+" batches":r.batch_no||"—"),
        r.club?h("span",{className:"md-muted md-batch-members",title:r.batch_no||""},r.batch_no||"—"):null,
        h("span",{className:"md-muted",title:r.order_no||""},r.order_no||"—")),
      fixed(r.party),r.kt||"—",count(r.pieces),grams(r.weight,false),
      h(SmallBadge,null,STAGE_LABELS[r.status]||r.status||"—"),
      h("span",{className:age!==null&&age>3?"md-age-stuck":"md-muted"},age===null?"—":age===0?"Today":count(age)+"d")
    ]};
  });
  return h(Panel,{title:"Production tracking",className:"md-tracking",action:h(SmallBadge,null,count(countBatches)+" batches")},
    tabs,
    h("div",{className:"md-filters"},
      h("input",{type:"search",placeholder:"Batch / order / party",value:query,onChange:e=>setQuery(e.target.value),"aria-label":"Search batch, order or party"}),
      h("select",{"aria-label":"Filter orders",value:filter,onChange:e=>setFilter(e.target.value)},
        h("option",{value:"all"},"All batches"),h("option",{value:"stuck"},"Stuck > 3 days"),h("option",{value:"priority"},"Priority"))),
    h(DataTable,{headers,rows:body,empty:"No matching active batches.",className:"md-track-table"}));
}

function TrackingTabs({value,onChange}) {
  return h("div",{className:"md-track-tabs",role:"group","aria-label":"Order tracking view"},
    ...[["batches","Production batches"],["recent","Recent production orders"]].map(([k,label])=>
      h("button",{key:k,type:"button",className:value===k?"md-tab-active":"","aria-pressed":value===k,onClick:()=>onChange(k)},label)));
}

function OrderSummary({orders}) {
  const {t}=useLanguage();
  return h("div",{className:"md-order-summary","aria-label":"Production order summary"},
    ...ORDER_LINKS.map(([key,label,url])=>h(Link,{key,href:url,
      className:"md-order-stat"+((key==="delayed"||key==="urgent")&&Number(orders?.stats?.[key])>0?" md-order-warning":""),
      title:key==="total"?"Total production orders":t(label)},h("span",null,key==="total"?"Production orders":t(label)),h("b",null,count(orders?.stats?.[key])))));
}

function RecentOrders({orders,tabs}) {
  const {t}=useLanguage();
  const rows=(orders?.orders||[]).slice(0,8).map(o=>{
    const totals=orderTotals(o);
    return {key:o.id,cells:[
      h("b",null,o.order_no||"—"),
      h("div",{className:"md-track-id"},h("b",{title:o.customer_name||""},o.customer_name||"—"),
        h("span",{className:"md-muted"},o.customer_mobile||"")),
      o.delivery_date||"—",count(totals.pieces),grams(totals.weight,false),
      h(SmallBadge,{warning:["urgent","super urgent"].includes(String(o.priority||"").toLowerCase())},o.priority||"—"),
      h(SmallBadge,null,o.status||"—"),
      h(Link,{className:"md-view-order",href:"/orders/"+encodeURIComponent(o.id)},"View")
    ]};
  });
  return h(Panel,{title:"Production tracking",className:"md-tracking",action:h(Link,{className:"md-link",href:"/orders"},t("view_all")+" ›")},
    tabs,h(DataTable,{headers:[head(t("order_no")),head(t("customer")),head(t("delivery")),head(t("pieces"),true),head("Wt (g)",true),head(t("priority")),head(t("status")),head(t("action"))],
      rows,empty:!orders?.orders?(orders?.error?"Order data unavailable.":"Loading orders…"):"No recent production orders.",className:"md-track-table"}));
}

function Inventory({snapshot,onDetails}) {
  const rows=KARATS.map(kt=>{
    const gold=stockBalance(snapshot,"Gold",kt),cad=kt==="24KT"?null:stockBalance(snapshot,"Cadmium",kt);
    return {key:kt,cells:[h("b",null,kt==="24KT"?"24KT · 995":kt),
      h("b",{className:gold!==null&&gold<0?"md-warntext":"md-green"},grams(gold,false)),
      h("span",{className:cad!==null&&cad<0?"md-warntext":""},grams(cad,false))]};
  });
  return h(Panel,{title:"Inventory",className:"md-inventory",action:h(DetailsButton,{label:"Alloy & stones",onClick:onDetails})},
    h(DataTable,{headers:[head("Karat"),head("Gold (g)",true),head("Cadmium (g)",true)],rows}),
    h("div",{className:"md-note"+(!snapshot.integrity.stock_valid?" md-warntext":"")},snapshot.integrity.stock_valid?"Casting scrap included in karat gold.":"Stock pool validation failed. Balances unavailable."));
}

const currentBag=s=>s?.buff?.active_count===1||Number(s?.buff?.active_count)===1?s.buff.bag:null;
function Production({snapshot,onDetails}) {
  const p=snapshot.production;
  return h(Panel,{title:"Production",action:h(DetailsButton,{label:"Details",onClick:onDetails})},
    h(Row,{label:"Completed today",value:count(p.today_completed)}),
    h(Row,{label:"Production orders this month",value:count(p.month_orders)}),
    h(Row,{label:"Completed this month",value:count(p.month_completed)}),
    h(Row,{label:"Tag printed weight",value:grams(p.month_tag_gross_weight)}));
}
function Materials({snapshot,onDetails}) {
  const m=snapshot.material;
  return h(Panel,{title:"Ghis & challan",action:h(DetailsButton,{label:"Details",onClick:onDetails})},
    h(Row,{label:"Ghis",value:grams(m.ghis_weight)}),
    h(Row,{label:"Stone setting challan",value:grams(m.chillan_weight)}),
    h("div",{className:"md-highlight"},h("span",null,"Recorded weight"),h("strong",null,grams(m.recorded_weight))));
}
function Buff({snapshot,onDetails}) {
  const b=snapshot.buff, bag=currentBag(snapshot), noBag=Number(b.active_count)===0;
  return h(Panel,{title:"Buff recovery",action:h(DetailsButton,{label:"Details",onClick:onDetails})},
    h(Row,{label:"Active bag",value:bag?.bag_no||(noBag?"Not installed":"Review bags"),warning:!bag}),
    h(Row,{label:"Expected fine",value:grams(bag?.expected_fine_gold)}),
    h(Row,{label:"Recovered fine",value:grams(bag?.recovered_fine_gold)}),
    h(Row,{label:"Recovery %",value:percent(bag?.recovery_percent)}));
}
function Electro({snapshot,onDetails}) {
  const e=snapshot.electro;
  return h(Panel,{title:"Electro recovery",action:h(DetailsButton,{label:"Details",onClick:onDetails})},
    h(Row,{label:"Expected fine",value: snapshot.integrity.formulas_valid?grams(e.expected_fine_gold):"—"}),
    h(Row,{label:"Recovered fine",value:grams(e.recovered_fine_gold)}),
    h(Row,{label:"Pending records",value:count(e.pending_records)}),
    h(Row,{label:"Recovery %",value:snapshot.integrity.formulas_valid?percent(e.recovery_percent):"—"}));
}
function Loss({snapshot,onDetails}) {
  const loss=snapshot.loss;
  return h("section",{className:"md-panel md-lossstrip"},
    h("h2",null,"Manufacturing loss"),
    ...[["Casting loss",loss.casting_loss,true],["Buff / 2C loss",loss.buff_loss,false],["Electro loss",loss.electro_loss,false]].map(([label,value,warning])=>
      h("div",{className:"md-lossvalue",key:label},h("div",{className:"md-label"},label),h("b",{className:warning?"md-lossnum":""},grams(value)))),
    h(Button,{onClick:onDetails},"Full breakdown ›"));
}
function Alerts({snapshot,onDetails}) {
  const alerts=alertItems(snapshot),items=alerts.filter(a=>a.active);
  const parts=[];
  if(Number(snapshot.alerts.stuck_batches)>0)parts.push(count(snapshot.alerts.stuck_batches)+" stuck "+(Number(snapshot.alerts.stuck_batches)===1?"batch":"batches"));
  if(Number(snapshot.alerts.negative_stock_pools)>0)parts.push(count(snapshot.alerts.negative_stock_pools)+" negative stock pools");
  if(Number(snapshot.buff.active_count)===0)parts.push("No active Buff Bag installed");
  else if(Number(snapshot.buff.active_count)>1)parts.push("Multiple active Buff Bags");
  if(Number(snapshot.buff.pending_records)>0)parts.push(count(snapshot.buff.pending_records)+" pending Buff recovery records");
  if(Number(snapshot.electro.pending_records)>0)parts.push(count(snapshot.electro.pending_records)+" pending Electro recovery records");
  if(snapshot.alerts.buff_recovery_below_80)parts.push("Buff recovery below 80%");
  if(!snapshot.integrity.wip_valid||!snapshot.integrity.stock_valid||!snapshot.integrity.formulas_valid)parts.push("Data validation needs review");
  return h("div",{className:"md-alert"+(items.length?" md-alert-warn":"")},
    h("span",null,h("b",null,items.length?"Attention: ":"Factory status: "),parts.length?parts.join(" · "):"No alerts"),
    h(Button,{className:"md-alert-button",onClick:onDetails},"View alerts"+(items.length?" ("+items.length+")":"")));
}
const listRows=(entries,render)=>entries.map((x,i)=>h(Row,{key:i,...render(x)}));

function DetailContent({name,snapshot}) {
  const s=snapshot, p=s.production,b=s.buff,bag=currentBag(s),el=s.electro,l=s.loss,m=s.material;
  if(name==="inventory")return h("div",null,
    ...ALLOYS.map(kt=>h(Row,{key:kt,label:"Alloy · "+kt,value:grams(stockBalance(s,"Alloy",kt))})),
    h(Row,{label:"Stones · common stock",value:grams(stockBalance(s,"Stones","Common"))}),
    h(Link,{className:"md-route",href:"/factory/inventory-v2"},"Open inventory ›"));
  if(name==="production")return h("div",null,
    h(Row,{label:"Production orders completed today",value:count(p.today_completed)}),
    h(Row,{label:"Production orders created this month",value:count(p.month_orders)}),
    h(Row,{label:"Production orders completed this month",value:count(p.month_completed)}),
    h(Row,{label:"Closed Tag Print batches this month",value:count(p.month_tag_runs)}),
    h(Row,{label:"Final tag gross weight this month",value:grams(p.month_tag_gross_weight)}),
    h(Row,{label:"Active batches",value:count(s.metrics.active_batches)}),
    h(Row,{label:"Current handoff weight",value:s.integrity.wip_valid?grams(s.metrics.wip_weight):"—"}),
    h("p",{className:"md-detailnote"},"Completion counts use the V2 Tag Print completion audit, in India time. Final gross weight comes from closed Tag Print runs. No per-order average is calculated from clubbed batch weight."));
  if(name==="ghis")return h("div",null,
    h(Row,{label:"Ghis — recorded",value:grams(m.ghis_weight)}),
    h(Row,{label:"Stone setting challan — recorded",value:grams(m.chillan_weight)}),
    h(Row,{label:"Recorded material weight",value:grams(m.recorded_weight)}),
    h("h3",null,"Karat-wise ghis"),
    h(DataTable,{headers:[head("Karat"),head("Recorded (g)",true),head("Pending (g)",true)],rows:m.ghis_by_kt.map((r,i)=>({key:i,cells:[r.kt||"—",grams(r.weight,false),grams(r.pending_weight,false)]})),empty:noData}),
    h("p",{className:"md-detailnote"},"Recorded ghis and challan are material weights, not current fine gold inventory. Pending ghis is shown separately."));
  if(name==="buff")return h("div",null,
    h(Row,{label:"Active bag",value:bag?.bag_no||(Number(b.active_count)===0?"Not installed":"Review active bags")}),
    h(Row,{label:"Installed date",value:dateLabel(bag?.installed_date)}),
    h(Row,{label:"Expected fine",value:grams(bag?.expected_fine_gold)}),
    h(Row,{label:"Recovered fine",value:grams(bag?.recovered_fine_gold)}),
    h(Row,{label:"Recovery rate",value:percent(bag?.recovery_percent)}),
    h(Row,{label:"All pending Buff recovery records",value:count(b.pending_records)}),
    h("h3",null,"Active bag · party / group recovery"),
    h(DataTable,{headers:[head("Party / group"),head("Loss (g)",true),head("Expected fine (g)",true)],rows:b.party_groups.map((r,i)=>({key:i,cells:[r.party||"—",grams(r.loss_weight,false),grams(r.expected_fine_gold,false)]})),empty:noData}),
    h("p",{className:"md-detailnote"},"Combined-party losses remain grouped. No extra purity conversion is applied to posted expected fine."),
    h(Link,{className:"md-route",href:"/factory/buff-bag"},"Open Buff Bag ›"));
  if(name==="electro")return h("div",null,
    h(Row,{label:"Total recorded electro loss",value:grams(el.total_loss)}),
    h(Row,{label:"Expected fine",value:s.integrity.formulas_valid?grams(el.expected_fine_gold):"—"}),
    h(Row,{label:"Recovered fine",value:grams(el.recovered_fine_gold)}),
    h(Row,{label:"Pending recovery records",value:count(el.pending_records)}),
    h(Row,{label:"Recovery rate",value:s.integrity.formulas_valid?percent(el.recovery_percent):"—"}),
    h("h3",null,"Karat-wise electro records"),
    h(DataTable,{headers:[head("Karat"),head("Loss (g)",true),head("Expected fine (g)",true)],rows:el.by_kt.map((r,i)=>({key:i,cells:[r.kt||"—",grams(r.weight,false),s.integrity.formulas_valid?grams(r.expected_fine_gold,false):"—"]})),empty:noData}),
    h("p",{className:"md-detailnote"},"Expected values use the active recovery karat master. Recovery is shown only when measurement exists."));
  if(name==="loss")return h("div",null,
    h(Row,{label:"Net casting loss",value:grams(l.casting_loss)}),
    h(Row,{label:"Recorded Buff / 2C loss",value:grams(l.buff_loss)}),
    h(Row,{label:"Recorded electro loss",value:grams(l.electro_loss)}),
    h(Row,{label:"Recorded ghis",value:grams(m.ghis_weight)}),
    h("h3",null,"Karat-wise breakdown (grams)"),
    h(DataTable,{headers:[head("KT"),head("Casting",true),head("Buff / 2C",true),head("Electro",true),head("Ghis",true)],
      rows:lossRows(s).map((r,i)=>({key:i,cells:[r.kt||"—",grams(r.casting_loss,false),grams(r.buff_loss,false),grams(r.electro_loss,false),grams(r.ghis,false)]})),empty:noData}),
    h("h3",null,"Process-wise breakdown"),
    h(DataTable,{headers:[head("Type"),head("Process"),head("Weight (g)",true)],rows:l.by_process.map((r,i)=>({key:i,cells:[r.type,r.process,grams(r.weight,false)]})),empty:noData}),
    h("p",{className:"md-detailnote"},"Signed casting adjustments and weight gains are preserved. Recoverable losses are not treated as permanent casting loss."));
  if(name==="alerts")return h("div",null,...listRows(alertItems(s),a=>({label:a.label,value:a.value,warning:a.active})));
  return null;
}
const TITLES={inventory:"Alloy & stones stock",production:"Production summary",ghis:"Ghis & stone setting challan",buff:"Buff recovery details",electro:"Electro polishing recovery",loss:"Manufacturing loss breakdown",alerts:"Factory alerts"};

function DetailsDialog({detail,onClose,snapshot}) {
  const dialog=useRef(null);
  useEffect(()=>{
    const el=dialog.current;
    if(!el)return;
    if(detail&&!el.open)el.showModal();
    else if(!detail&&el.open)el.close();
  },[detail]);
  return h("dialog",{ref:dialog,className:"md-dialog","aria-labelledby":"md-dialog-title",
      onCancel:e=>{e.preventDefault();onClose()},onClose,onClick:e=>{if(e.target===e.currentTarget)onClose()}},
    detail?h("div",{className:"md-dialogbody"},
      h("div",{className:"md-dialoghead"},h("h2",{id:"md-dialog-title"},TITLES[detail]||"Details"),
        h(Button,{onClick:onClose,ariaLabel:"Close details"},"Close ×")),
      h(DetailContent,{name:detail,snapshot})):null);
}
export default function ManufacturingDashboardPage() {
  const {user,loading:authLoading}=useRequireAuth();
  const userId=authLoading?null:user?.id||null;
  const {snapshot,error,loading,refresh}=useDashboard(userId);
  const orders=useErpOrders();
  const [trackingTab,setTrackingTab]=useState("batches");
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("all");
  const [detail,setDetail]=useState(null);
  useEffect(()=>{setDetail(null);setQuery("");setFilter("all");setTrackingTab("batches")},[userId]);
  if(authLoading||!userId)return h("main",{className:"md-root"},h("p",{role:"status"},"Checking login…"));

  const header=h("header",{className:"md-heading"},
    h("div",null,h("h1",null,"Dashboard")),
    h("div",{className:"md-head-actions"},h("span",{className:"md-last-updated",role:"status"},
      loading?"Refreshing…":error&&snapshot?"Last successful read "+timeLabel(snapshot.as_of):snapshot?"Updated "+timeLabel(snapshot.as_of):""),
      h(Button,{onClick:()=>{refresh();orders?.refresh()},disabled:loading||!!orders?.loading},"Refresh")));
  if(!snapshot) return h("main",{className:"md-root"},header,
    h("section",{className:"md-panel md-load","role":error?"alert":"status"},
      error?h("div",null,h("b",null,"Dashboard data unavailable"),h("p",null,error),h(Button,{onClick:refresh,disabled:loading},"Retry")):"Loading manufacturing dashboard…"));

  const s=snapshot, v=s.integrity, m=s.metrics;
  const open=name=>()=>setDetail(name);
  const partial=Number(m.partial_tag_confirmed)>0;
  const tabs=h(TrackingTabs,{value:trackingTab,onChange:setTrackingTab});
  return h("main",{className:"md-root"},header,
    error?h("div",{className:"md-alert md-alert-error",role:"alert"},h("span",null,h("b",null,"Refresh failed — showing last successful read. "),error),h(Button,{onClick:refresh,disabled:loading},"Retry")):null,
    h("div",{className:"md-metrics"},
      h(Metric,{label:"Active production orders",value:count(m.active_orders),title:"Unique non-terminal orders linked to active casting batches. Tree Planning queue is separate."}),
      h(Metric,{label:"Active batches",value:count(m.active_batches),title:"Includes individual members of combined Magnet batches."}),
      h(Metric,{label:"Pieces in production",value:v.wip_valid?count(m.wip_pieces):"—",title:"Latest reported batch handoff quantities, including pending Final Repair and measured club totals once."}),
      h(Metric,{label:"WIP weight",value:v.wip_valid?grams(m.wip_weight,false):"—",unit:"g",title:"Latest measured handoff weight; may include stones and partial Tag Print batches until final close."}),
      h(Metric,{label:"Ready for sale",value:count(m.ready_for_sale),unit:"pcs",title:"Current finished inventory with IN_STOCK status."})),
    h(OrderSummary,{orders}),
    orders?.error?h("div",{className:"md-alert md-alert-error",role:"alert"},
      h("span",null,h("b",null,orders.orders?"Order data may be stale. ":"Order data unavailable. "),orders.error),
      h(Button,{onClick:orders.refresh,disabled:orders.loading},"Retry")):null,
    h(Alerts,{snapshot:s,onDetails:open("alerts")}),
    partial?h("div",{className:"md-note md-partial"},count(m.partial_tag_confirmed)+" confirmed tags from open batches may already be in finished stock. WIP uses measured batch handoffs, not an exclusive physical stock balance."):null,
    h("div",{className:"md-middle"},
      (trackingTab==="batches"?h(Tracking,{snapshot:s,query,setQuery,filter,setFilter,tabs}):h(RecentOrders,{orders,tabs})),h(Inventory,{snapshot:s,onDetails:open("inventory")})),
    h("div",{className:"md-bottom"},
      h(Production,{snapshot:s,onDetails:open("production")}),h(Materials,{snapshot:s,onDetails:open("ghis")}),
      h(Buff,{snapshot:s,onDetails:open("buff")}),h(Electro,{snapshot:s,onDetails:open("electro")})),
    h(Loss,{snapshot:s,onDetails:open("loss")}),
    h(DetailsDialog,{detail,onClose:()=>setDetail(null),snapshot:s}));
}
