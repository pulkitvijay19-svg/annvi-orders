"use client";
import {createElement as h,useEffect,useState} from "react";
import Gate,{Head,Button,ActionLink,Field,Input,Select,ErrorBox,StatusTag,QuantityHeaders,QuantityCells} from "./_components/CustomerOrderUI";
import {readOrders} from "./_components/customerOrderApi";
import {QTY_KEYS,QTY_LABELS,STATUSES,dateLabel,delayed,matches,indiaToday,numberLabel,errorMessage} from "./_components/customerOrderModel";
function OrderList({status}){
  const [state,setState]=useState({loading:true,error:"",orders:[],trackingEnabled:null});
  const [version,setVersion]=useState(0);
  const [q,setQ]=useState(""),[type,setType]=useState("All"),[stage,setStage]=useState("All"),[date,setDate]=useState("All");
  const [today,setToday]=useState(()=>indiaToday());
  useEffect(()=>{
    let stopped=false,running=false;
    async function load(){
      if(stopped||running)return;running=true;
      setState(s=>({...s,loading:true,error:""}));setToday(indiaToday());
      try{const d=await readOrders();if(!stopped)setState({loading:false,error:"",...d})}
      catch(e){if(!stopped)setState(s=>({...s,loading:false,error:errorMessage(e)}))}
      finally{running=false}
    }
    void load();
    const refresh=()=>{if(document.visibilityState!=="hidden")void load()};
    const interval=setInterval(refresh,20000);
    window.addEventListener("focus",refresh);
    return()=>{stopped=true;clearInterval(interval);window.removeEventListener("focus",refresh)};
  },[version]);
  const orders=state.orders.filter(o=>matches(o,q,type,stage,date,today));
  function orderCell(o){
    return h("div",null,h("strong",{className:"co-orderno"},o.order_no),h("div",null,o.party_name),o.customer_mobile?h("small",{className:"co-muted"},o.customer_mobile):null,o.priority!=="Normal"?h("div",{className:"co-urgent"},o.priority):null);
  }
  const link=o=>h(ActionLink,{href:"/customer-orders/"+o.id},"View ›");
  const empty=state.loading?"Loading customer orders…":state.error?"Customer orders unavailable.":"No matching customer orders.";
  return h("div",null,
    h(Head,{title:"Customer Orders",description:status.visibility==="own"?"Customer orders booked by your login.":"Track booked requirements and their production progress."},
      h(Button,{disabled:state.loading,onClick:()=>setVersion(v=>v+1)},state.loading?"Refreshing…":"Refresh"),h(ActionLink,{href:"/customer-orders/add",primary:true},"+ Add Customer Order")),
    h(ErrorBox,{message:state.error?(state.orders.length?"Refresh failed. Showing last successful results: ":"")+state.error:""}),
    state.trackingEnabled===false?h("div",{className:"co-banner"},"Live Ready / Delivered tracking is not activated. Showing recorded quantities."):null,
    h("section",{className:"co-panel"},
      h("div",{className:"co-filters"},
        h(Field,{id:"co-q",label:"Search order / party"},h(Input,{id:"co-q",value:q,onValue:setQ,placeholder:"Order no, party, mobile, reference…"})),
        h(Field,{id:"co-type-filter",label:"Order type"},h(Select,{id:"co-type-filter",value:type,onValue:setType,options:["All","Single","Bulk"]})),
        h(Field,{id:"co-status-filter",label:"Status"},h(Select,{id:"co-status-filter",value:stage,onValue:setStage,options:["All",...STATUSES]})),
        h(Field,{id:"co-date-filter",label:"Delivery"},h(Select,{id:"co-date-filter",value:date,onValue:setDate,options:["All","Today","Delayed"]}))),
      h("div",{className:"co-filterbar"},h("span",{className:"co-muted"},state.loading&&!state.orders.length?"Loading…":"Showing "+orders.length+" of "+state.orders.length+" customer orders"),h(Button,{small:true,onClick:()=>{setQ("");setType("All");setStage("All");setDate("All")}},"Reset"))),
    h("section",{className:"co-panel co-listpanel"},
      h("div",{className:"co-table-wrap co-desktop-list"},h("table",{className:"co-table"},
        h("thead",null,h("tr",null,h("th",{scope:"col"},"Order / Party"),h("th",{scope:"col"},"Type"),h("th",{scope:"col"},"Delivery"),h(QuantityHeaders),h("th",{scope:"col"},"Status"),h("th",{scope:"col"},"Action"))),
        h("tbody",null,orders.length?orders.map(o=>h("tr",{key:o.id},h("td",{className:"co-ordercell"},orderCell(o)),h("td",null,o.order_type),h("td",{className:delayed(o,today)?"co-late":""},dateLabel(o.delivery_date)),h(QuantityCells,{p:o.totals}),h("td",null,h(StatusTag,{value:o.status})),h("td",null,link(o)))):h("tr",null,h("td",{colSpan:10,className:"co-empty"},empty))))),
      h("div",{className:"co-mobile-list"},orders.length?orders.map(o=>h("article",{key:o.id,className:"co-mobilecard"},h("div",{className:"co-cardtop"},orderCell(o),link(o)),h("p",{className:delayed(o,today)?"co-muted co-late":"co-muted"},o.order_type+" · "+dateLabel(o.delivery_date)+" · "+numberLabel(o.totals.ordered)+" pcs ordered"),
        h("div",{className:"co-cardqty"},...QTY_KEYS.slice(1).map((k,i)=>h("div",{key:k},h("span",null,QTY_LABELS[i+1]),h("strong",null,numberLabel(o.totals[k]))))),h(StatusTag,{value:o.status}))):h("p",{className:"co-empty"},empty)))
  );
}
export default function ViewCustomerOrders(){return h(Gate,null,props=>h(OrderList,{key:props.userId,...props}))}
