"use client";

import {createElement as h,useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {supabase} from "../../../lib/supabaseClient";
import {enablePushNotifications} from "../../../lib/pushNotifications";
import {useLanguage} from "../../../context/LanguageContext";
import {canShowCorrection} from "./factoryWorkspaceNav";

const BASE="http://localhost:5058";
function Btn({children,onClick,disabled=false,className=""}){
  return h("button",{type:"button",className:"afw-tool-button "+className,onClick,disabled},children);
}
export default function ErpWorkspaceTools({user,sample,tool,setTool,allowLeave}){
  const {t}=useLanguage(),router=useRouter();
  const [status,setStatus]=useState(null);
  const [hardwareError,setHardwareError]=useState("");
  const [hardwareBusy,setHardwareBusy]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const [password,setPassword]=useState("");
  const [accessError,setAccessError]=useState("");
  const [accessBusy,setAccessBusy]=useState(false);
  const [accountBusy,setAccountBusy]=useState(false);
  const [accountError,setAccountError]=useState("");
  const dialog=useRef(null),owner=useRef("");
  owner.current=user?.id||"";
  const correction=tool==="correction"&&canShowCorrection(user)&&!sample;
  const hardware=tool==="hardware"&&!sample;
  const account=tool==="account";
  const close=()=>{if(!accessBusy&&!hardwareBusy&&!accountBusy)setTool(null)};
  useEffect(()=>{
    setPassword("");setAccessError("");setAccountError("");
    const el=dialog.current;
    if(!el)return;
    if((hardware||correction||account)&&!el.open)el.showModal();
    else if(!(hardware||correction||account)&&el.open)el.close();
  },[hardware,correction,account]);
  // The existing localhost hardware bridge contract is unchanged.
  useEffect(()=>{
    if(!hardware)return;
    let stopped=false,running=false;
    setStatus(null);setHardwareError("");
    async function read(){
      if(stopped||running)return;
      running=true;
      try{
        const res=await fetch(BASE+"/status",{cache:"no-store"});
        if(!res.ok)throw Error("Hardware manager unavailable");
        const data=await res.json();
        if(!data||!("print" in data)||!("scale" in data))throw Error("Invalid hardware response");
        if(!stopped){setStatus({print:!!data.print,scale:!!data.scale});setHardwareError("")}
      }catch{if(!stopped){setStatus(null);setHardwareError(t("hardware_not_running"))}}
      finally{running=false}
    }
    void read();const timer=setInterval(read,3000);
    return()=>{stopped=true;clearInterval(timer)};
  },[hardware,refresh]);
  async function action(type,verb){
    if(!hardware||hardwareBusy||!["print","scale"].includes(type)||!["start","stop"].includes(verb))return;
    const id=owner.current;setHardwareBusy(true);setHardwareError("");
    try{
      const res=await fetch(BASE+"/"+verb+"/"+type,{method:"POST"});
      if(!res.ok)throw Error("Hardware bridge command failed (HTTP "+res.status+")");
      if(owner.current===id)setRefresh(v=>v+1);
    }catch(e){if(owner.current===id)setHardwareError(e?.message||t("hardware_not_running"))}
    finally{if(owner.current===id)setHardwareBusy(false)}
  }
  async function unlock(){
    if(!correction||accessBusy)return;
    if(!password.trim()){setAccessError("Password is required.");return}
    if(!allowLeave())return;
    const id=owner.current;
    setAccessBusy(true);setAccessError("");
    try{
      const res=await fetch("/api/process-control-access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
      const data=await res.json().catch(()=>({}));
      if(owner.current!==id)return;
      if(!res.ok||!data.ok){setAccessError(data.error||(res.status===404?"Password service route not found.":"Unable to unlock (HTTP "+res.status+")."));return}
      setPassword("");setTool(null);router.push("/factory/process-control");
    }catch{if(owner.current===id)setAccessError("Unable to verify password.")}
    finally{if(owner.current===id)setAccessBusy(false)}
  }
  async function logout(){
    if(accountBusy||!allowLeave())return;
    setAccountBusy(true);setAccountError("");
    try{
      const {error}=await supabase.auth.signOut();
      if(error)throw error;
      setTool(null);router.replace("/login");
    }catch(e){setAccountError(e?.message||"Logout failed.")}
    finally{setAccountBusy(false)}
  }
  async function notify(){
    if(sample||accountBusy)return;
    setAccountBusy(true);setAccountError("");
    try{await enablePushNotifications(user)}
    catch(e){setAccountError(e?.message||"Unable to enable notifications.")}
    finally{setAccountBusy(false)}
  }
  function device(label,type){
    return h("section",{className:"afw-device",key:type},h("b",null,label),
      h("div",{className:"afw-device-status "+(status?.[type]?"afw-connected":"")},status===null?"Status unavailable":status[type]?t("connected"):t("disconnected")),
      h("div",{className:"afw-tool-row"},
        h(Btn,{disabled:hardwareBusy,onClick:()=>action(type,"start"),className:"afw-tool-primary"},t("start")),
        h(Btn,{disabled:hardwareBusy,onClick:()=>action(type,"stop")},t("stop"))));
  }
  return h("div",{className:"afw-tools"},
    !sample?h(Btn,{onClick:()=>setTool("hardware")},"Hardware Manager"):null,
    h(Btn,{onClick:()=>setTool("account")},"Account"),
    h("dialog",{ref:dialog,className:"afw-tool-dialog","aria-labelledby":"afw-tool-title",
      onCancel:e=>{e.preventDefault();close()},onClick:e=>{if(e.target===e.currentTarget)close()}},
      h("div",{className:"afw-tool-dialogbody"},
        h("div",{className:"afw-modal-head"},h("h2",{id:"afw-tool-title"},hardware?t("hardware_manager"):correction?"Manufacturing Correction":"Account"),
          h(Btn,{disabled:accessBusy||hardwareBusy||accountBusy,onClick:close},"Close ×")),
        hardware?h("div",null,
          h("p",{className:"afw-tool-note"},t("hardware_status")),
          h(Btn,{onClick:()=>setRefresh(v=>v+1),disabled:hardwareBusy},t("refresh")),
          hardwareError?h("p",{role:"alert",className:"afw-tool-error"},hardwareError):null,
          device("Print Bridge","print"),device("Scale Bridge","scale")):null,
        correction?h("form",{onSubmit:e=>{e.preventDefault();void unlock()}},
          h("p",{className:"afw-tool-note"},"This area can move batches back to an earlier process. Enter the supervisor password to continue."),
          h("label",{className:"afw-password-label"}, "Supervisor Password",
            h("input",{type:"password",autoComplete:"off",value:password,onChange:e=>setPassword(e.target.value),placeholder:"Enter password",disabled:accessBusy,required:true})),
          accessError?h("p",{role:"alert",className:"afw-tool-error"},accessError):null,
          h("div",{className:"afw-tool-row"},h(Btn,{onClick:close,disabled:accessBusy},"Cancel"),
            h("button",{type:"submit",className:"afw-tool-button afw-tool-primary",disabled:accessBusy},accessBusy?"Checking…":"Unlock"))):null,
        account?h("div",null,h("p",{className:"afw-tool-note"},user?.email||"Signed in"),
          accountError?h("p",{role:"alert",className:"afw-tool-error"},accountError):null,
          h("div",{className:"afw-tool-row"},
            !sample?h(Btn,{onClick:notify,disabled:accountBusy},t("enable_notifications")):null,
            h(Btn,{onClick:logout,disabled:accountBusy},t("logout")))):null)));
}
