"use client";
import {createElement as h,useEffect,useState,useCallback} from "react";
import Link from "next/link";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import {bookingStatus} from "./customerOrderApi";
import {QTY_KEYS,QTY_LABELS,numberLabel,errorMessage} from "./customerOrderModel";
import "../customerOrders.css";

export const el=h;
export function Button({children,primary=false,small=false,className="",type="button",...props}){
  return h("button",{type,...props,className:"co-button "+(primary?"co-primary ":"")+(small?"co-small ":"")+className},children);
}
export function ActionLink({href,children,primary=false,...props}){
  return h(Link,{href,prefetch:false,...props,className:"co-button "+(primary?"co-primary":"")},children);
}
export function Field({label,children,className="",id}){
  return h("div",{className:"co-field "+className},h("label",{htmlFor:id},label),children);
}
export function Input({onValue,...props}){
  return h("input",{...props,onChange:onValue?e=>onValue(e.target.value):undefined});
}
export function Select({options,onValue,placeholder,...props}){
  return h("select",{...props,onChange:e=>onValue(e.target.value)},placeholder!==undefined?h("option",{value:""},placeholder):null,
    ...options.map(o=>typeof o==="string"?h("option",{key:o,value:o},o):h("option",{key:o.value,value:o.value},o.label)));
}
export function Textarea({onValue,...props}){return h("textarea",{...props,onChange:e=>onValue(e.target.value)})}
export function ErrorBox({message,children}){return message?h("div",{className:"co-error",role:"alert"},h("span",null,message),children):null}
export function Head({title,description,children}){
  return h("div",{className:"co-heading"},h("div",null,h("h1",null,title),description?h("p",null,description):null),h("div",{className:"co-actions"},children));
}
export function StatusTag({value}){const cls=value==="Delivered"?"done":value==="Ready for delivery"?"ready":value==="Pending production"?"pending":"progress";return h("span",{className:"co-tag "+cls},value)}
export function QuantityCards({p,bar=false}){
  const colors=["#dce5df","#d4ac46","#7bb594","#15614e"];
  const segments=["pending","production","ready","delivered"];
  return h("div",null,h("div",{className:"co-qtycards"},...QTY_KEYS.map((k,i)=>h("div",{key:k},h("span",null,QTY_LABELS[i]),h("strong",null,numberLabel(p[k]))))),
    bar?h("div",{className:"co-progressbar","aria-label":"Order quantity breakdown"},...segments.map((k,i)=>p[k]>0?h("div",{key:k,title:k+": "+p[k],style:{width:100*p[k]/p.ordered+"%",background:colors[i]}}):null)):null);
}
export function QuantityHeaders(){return QTY_KEYS.map((k,i)=>h("th",{key:k,className:"co-num",scope:"col"},QTY_LABELS[i]))}
export function QuantityCells({p}){return QTY_KEYS.map(k=>h("td",{key:k,className:"co-num"},numberLabel(p[k])))}

// Fail closed on auth/status errors. A disabled rollout allows reading and drafting
// only; every write still goes through the independently guarded server RPC.
export default function CustomerOrderGate({children}){
  const {user,loading}=useRequireAuth();
  const userId=user?.id||null;
  const [state,setState]=useState({owner:null,loading:true,error:"",data:null});
  const [revision,setRevision]=useState(0);
  const refresh=useCallback(()=>setRevision(i=>i+1),[]);
  useEffect(()=>{
    if(!userId)return;
    let cancelled=false;
    setState({owner:userId,loading:true,error:"",data:null});
    bookingStatus().then(data=>{if(!cancelled)setState({owner:userId,loading:false,error:"",data})},
      e=>{if(!cancelled)setState({owner:userId,loading:false,error:errorMessage(e),data:null})});
    return()=>{cancelled=true};
  },[userId,revision]);
  if(loading||!userId||state.owner!==userId||state.loading)return h("main",{className:"co-page"},h("p",{role:"status"},"Checking Customer Orders access…"));
  if(!state.data)return h("main",{className:"co-page"},h(ErrorBox,{message:state.error||"Access unavailable."},h(Button,{onClick:refresh},"Retry")));
  return h("main",{className:"co-page"},children({userId,status:state.data,refreshStatus:refresh}));
}
