"use client";
import {createElement as h,useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import Gate,{Head,Button,ActionLink,Field,Input,Select,Textarea,ErrorBox} from "../_components/CustomerOrderUI";
import {CATEGORIES,KARATS,PRIORITIES,SOURCES,ACCEPT,blankHeader,blankLine,validLine,summary,prepareBooking,fileExt,pendingKey,errorMessage,numberLabel} from "../_components/customerOrderModel";
import {readMasters,addParty,uploadImage,postBooking,lookupBooking} from "../_components/customerOrderApi";

const blankParty=()=>({name:"",mobile:"",city:"",address:"",gst:""});
const uuid=()=>{if(!globalThis.crypto?.randomUUID)throw Error("Secure browser connection required. Use localhost or HTTPS.");return globalThis.crypto.randomUUID()};
function OrderLine({line,index,bulk,samples,update,remove,canRemove,onFiles}){
  const id="co-line-"+line.id,q=line.design_reference.trim().toLowerCase();
  const picked=samples.find(s=>s.id===line.sample_item_id);
  const suggestions=!picked&&q?samples.filter(s=>s.category===line.category&&[s.unique_id,s.search_code].some(v=>String(v||"").toLowerCase().includes(q))).slice(0,8):[];
  const fileInput=useRef(null);
  function field(key,label,props={}){
    return h(Field,{id:id+"-"+key,label},h(Input,{id:id+"-"+key,value:line[key],onValue:v=>update({[key]:v}),...props}));
  }
  return h("article",{className:"co-line"},
    h("div",{className:"co-linehead"},h("h3",null,(bulk?"Category ":"Design ")+(index+1)),canRemove?h(Button,{small:true,onClick:remove,className:"co-remove"},"Remove"):null),
    h("div",{className:"co-linefields"},
      h(Field,{label:"Category *",id:id+"-category"},h(Select,{id:id+"-category",value:line.category,options:CATEGORIES,placeholder:"Select category",required:true,onValue:v=>update({category:v,sample_item_id:"",design_reference:""})})),
      h(Field,{label:bulk?"Design / Sample ID (optional)":"Design / Sample ID",id:id+"-design",className:"co-samplefield"},
        h(Input,{id:id+"-design",placeholder:bulk?"Optional":"Sample ID or design reference",value:picked?picked.unique_id:line.design_reference,maxLength:300,onValue:v=>update({sample_item_id:"",design_reference:v})}),
        picked?h("div",{className:"co-samplepicked"},h("span",null,"Catalogue: "+picked.unique_id+(picked.weight_18kt!=null?" · 18KT ref. "+picked.weight_18kt+" g":"")),h(Button,{small:true,onClick:()=>update({sample_item_id:"",design_reference:""})},"Clear")):null,
        suggestions.length?h("div",{className:"co-samples","aria-label":"Catalogue matches"},...suggestions.map(s=>h("button",{type:"button",key:s.id,onClick:()=>update({sample_item_id:s.id,design_reference:""})},s.unique_id+(s.die_no?" · "+s.die_no:"")))):null),
      field("quantity","Quantity *",{type:"number",min:1,max:1000000,step:1,required:true}),
      h(Field,{label:"Karat",id:id+"-kt"},h(Select,{id:id+"-kt",value:line.gold_kt,options:KARATS,onValue:v=>update({gold_kt:v})})),
      field("approx_weight_g","Approx. wt. (g)",{type:"number",min:0,max:1000000000,step:0.001,placeholder:"0.000"})
    ),
    h("div",{className:"co-linebottom "+(bulk?"bulk":"")},bulk?null:field("size","Size",{maxLength:100,placeholder:"Optional"}),field("remarks","Item remarks",{maxLength:2000,placeholder:"Optional instructions"})),
    h("div",{className:"co-linefoot"},
      h("span",{className:"co-file-list"},line.files.length?line.files.map(f=>f.name).join(", "):"No design images selected"),
      h("input",{ref:fileInput,type:"file",multiple:true,hidden:true,accept:ACCEPT,onChange:e=>{onFiles(Array.from(e.target.files||[]));e.target.value=""}}),
      h(Button,{small:true,onClick:()=>fileInput.current?.click()},"Attach images"),
      line.files.length?h(Button,{small:true,className:"co-remove",onClick:()=>update({files:[]})},"Clear"):null));
}
function BookingForm({userId,status,refreshStatus}){
  const router=useRouter(),active=useRef(true),working=useRef(false),counter=useRef(1);
  const [header,setHeader]=useState(blankHeader);
  const [lines,setLines]=useState(()=>[blankLine(1)]);
  const [masters,setMasters]=useState({loading:true,error:"",parties:[],samples:[]});
  const [revision,setRevision]=useState(0);
  const [partyOpen,setPartyOpen]=useState(false),[party,setParty]=useState(blankParty),[partyError,setPartyError]=useState(""),[partyNotice,setPartyNotice]=useState("");
  const [busy,setBusy]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [pending,setPending]=useState(null),[storageReady,setStorageReady]=useState(false),[storageError,setStorageError]=useState("");
  const key=pendingKey(userId),bulk=header.order_type==="Bulk";
  const s=summary(lines);
  const selected=masters.parties.find(p=>p.id===header.party_id);

  useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
  useEffect(()=>{
    let stopped=false;
    setMasters(m=>({...m,loading:true,error:""}));
    readMasters().then(([parties,samples])=>{if(!stopped)setMasters({loading:false,error:"",parties,samples})},
      e=>{if(!stopped)setMasters(m=>({...m,loading:false,error:errorMessage(e)}))});
    return()=>{stopped=true};
  },[revision]);
  useEffect(()=>{
    function read(){
      try{
        const raw=localStorage.getItem(key);
        const p=raw?JSON.parse(raw):null;
        if(p&&(!p.requestId||!p.payload||p.owner!==userId))throw Error("Pending request record is invalid. Contact administrator before entering another order.");
        setPending(p);setStorageError("");setStorageReady(true);
      }catch(e){setStorageReady(false);setStorageError(errorMessage(e));}
    }
    read();
    const listener=e=>{if(e.key===key||e.key===null)read()};
    window.addEventListener("storage",listener);
    return()=>window.removeEventListener("storage",listener);
  },[key,userId]);
  useEffect(()=>{
    const warn=e=>{if(working.current){e.preventDefault();e.returnValue=""}};
    window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);
  },[]);
  const setHeaderValue=(name,value)=>setHeader(h=>({...h,[name]:value}));
  const update=(id,patch)=>setLines(prev=>prev.map(l=>l.id===id?{...l,...patch}:l));
  function onFiles(id,files){
    try{
      const current=lines.find(l=>l.id===id);
      if(!current)return;
      if(current.files.length+files.length>20||s.images+files.length>100)throw Error("Maximum 20 images per line and 100 per order.");
      files.forEach(fileExt);
      update(id,{files:[...current.files,...files]});setError("");
    }catch(e){setError(errorMessage(e))}
  }
  function confirmRecord(p){
    const current=JSON.parse(localStorage.getItem(key)||"null");
    if(current?.requestId!==p.requestId)throw Error("Pending request changed in another tab. Reload before retrying.");
  }
  function clearRecord(p){
    confirmRecord(p);localStorage.removeItem(key);if(active.current)setPending(null);
  }
  function finish(p,d){
    clearRecord(p);
    if(active.current){setNotice("Saved "+d.order_no+".");router.push("/customer-orders/"+d.customer_order_id);}
  }
  async function saveParty(){
    if(working.current||!status.can_book||pending||masters.loading||masters.error||!party.name.trim())return;
    working.current=true;setBusy("Saving party…");setPartyError("");setPartyNotice("");
    try{
      const d=await addParty(userId,party);
      if(!active.current)return;
      setMasters(m=>({...m,parties:[...m.parties.filter(p=>p.id!==d.id),d].sort((a,b)=>a.party_name.localeCompare(b.party_name))}));
      setHeaderValue("party_id",d.id);setParty(blankParty());setPartyOpen(false);setPartyNotice(d.reused?"Existing party selected.":"New party saved & selected.");
    }catch(e){if(active.current)setPartyError(errorMessage(e))}
    finally{working.current=false;if(active.current)setBusy("")}
  }
  async function handleSave(e){
    e.preventDefault();
    if(working.current||!status.can_book||!storageReady||pending||masters.loading||masters.error||partyOpen)return;
    working.current=true;setBusy("Validating order…");setError("");setNotice("");
    let p=null;let postedAttempt=false;
    try{
      if(localStorage.getItem(key))throw Error("Another save is pending. Reload this page to verify it.");
      const requestId=uuid();
      const prepared=prepareBooking(header,lines,masters.parties,masters.samples,userId,requestId,uuid);
      for(let i=0;i<prepared.uploads.length;i++){
        if(!active.current)return;
        setBusy("Uploading image "+(i+1)+" of "+prepared.uploads.length+"…");
        await uploadImage(userId,prepared.uploads[i]);
      }
      if(!active.current)return;
      if(localStorage.getItem(key))throw Error("Another save is pending. Reload this page to verify it.");
      p={owner:userId,requestId,payload:prepared.payload};
      localStorage.setItem(key,JSON.stringify(p));
      confirmRecord(p);setPending(p);
      setBusy("Saving customer order…");postedAttempt=true;
      const d=await postBooking(userId,p);
      finish(p,d);
    }catch(e){
      if(active.current)setError(errorMessage(e)+(postedAttempt?" — confirmation is pending. Check or retry the same request below.":""));
      // A response from the guarded SQL that definitively rolled back this first
      // attempt permits editing; ambiguous transport/network failures never do.
      if(p&&postedAttempt&&["P0001","22007","22008","22P02","23503","23514"].includes(e?.code)){
        try{clearRecord(p);if(active.current)setError(errorMessage(e)+" — order was rejected; correct the form and save again.")}catch{}
      }
    }finally{working.current=false;if(active.current)setBusy("")}
  }
  async function recover(retry){
    if(working.current||!pending)return;
    working.current=true;setBusy(retry?"Retrying same booking…":"Checking booking…");setError("");setNotice("");
    const p=pending;
    try{
      confirmRecord(p);
      const d=await lookupBooking(userId,p.requestId);
      if(d.posted){finish(p,d);return}
      if(retry){
        // The very same UUID + JSON payload only; never re-upload or create new IDs.
        const saved=await postBooking(userId,p);finish(p,saved);
      }else if(active.current)setNotice("No committed order found yet. Retry the same request; do not enter it again as a new order.");
    }catch(e){if(active.current)setError(errorMessage(e)+" — pending request retained.")}
    finally{working.current=false;if(active.current)setBusy("")}
  }
  function headerField(key,label,props={}){
    return h(Field,{id:"co-"+key,label},h(Input,{id:"co-"+key,value:header[key],onValue:v=>setHeaderValue(key,v),...props}));
  }
  function partyField(key,label,maxLength,placeholder){
    return h(Field,{id:"co-party-"+key,label},h(Input,{id:"co-party-"+key,value:party[key],onValue:v=>setParty(p=>({...p,[key]:v})),maxLength,placeholder}));
  }
  return h("div",null,
    h(Head,{title:"Add Customer Order",description:"Book the complete customer requirement before production."},h(ActionLink,{href:"/customer-orders"},"View orders ›")),
    !status.booking_enabled?h("div",{className:"co-banner"},h("div",null,h("strong",null,"Customer order booking is not activated."),h("p",null,"Review the form. Saving orders and adding parties will be enabled separately.")),h(Button,{small:true,disabled:!!busy||!!pending,onClick:()=>{if(window.confirm("Reload the page and discard unsaved draft fields?"))refreshStatus()}},"Refresh status")):null,
    h(ErrorBox,{message:storageError}),h(ErrorBox,{message:error}),
    notice?h("div",{className:"co-notice",role:"status"},notice):null,
    pending?h("section",{className:"co-panel co-pending"},h("h2",null,"Booking confirmation pending"),h("p",null,"A previous customer order may have been saved. Verify or safely retry its original request before creating another."),h("p",{className:"co-muted"},pending.payload.items?.length+" lines · "+pending.payload.items?.reduce((n,l)=>n+Number(l.quantity||0),0)+" pieces"),
      h("div",{className:"co-actions"},h(Button,{disabled:!!busy,onClick:()=>recover(false)},"Check saved order"),h(Button,{primary:true,disabled:!!busy,onClick:()=>recover(true)},"Retry same request")),busy?h("p",{role:"status"},busy):null):null,
    h("form",{onSubmit:handleSave},
      h("fieldset",{className:"co-formset",disabled:!!busy||!!pending},
        h("section",{className:"co-panel"},
          h("div",{className:"co-sectionhead"},h("h2",null,"Customer details"),h("div",{className:"co-segment","aria-label":"Order type"},...["Single","Bulk"].map(type=>h("button",{type:"button",key:type,"aria-pressed":header.order_type===type,onClick:()=>setHeaderValue("order_type",type)},type)))),
          h(ErrorBox,{message:masters.error},h(Button,{small:true,onClick:()=>setRevision(i=>i+1)},"Reload masters")),
          h("div",{className:"co-customergrid"},
            h(Field,{label:"Party / Customer *",id:"co-party"},h("div",{className:"co-partyselect"},h(Select,{id:"co-party",required:true,value:header.party_id,placeholder:masters.loading?"Loading parties…":"Select party",options:masters.parties.map(p=>({value:p.id,label:p.party_name+(p.mobile?" · "+p.mobile:"")})),onValue:v=>{setHeaderValue("party_id",v);setPartyNotice("")}}),
              h(Button,{small:true,onClick:()=>{setPartyOpen(v=>!v);setPartyError("");setPartyNotice("")}},partyOpen?"Close":"+ Add Party"))),
            h(Field,{label:"Mobile number",id:"co-mobile"},h(Input,{id:"co-mobile",value:selected?.mobile||"",placeholder:"Auto-filled",readOnly:true})),
            headerField("delivery_date","Delivery date",{type:"date"}),
            h(Field,{label:"Priority",id:"co-priority"},h(Select,{id:"co-priority",value:header.priority,options:PRIORITIES,onValue:v=>setHeaderValue("priority",v)})),
            h(Field,{label:"Received via",id:"co-source"},h(Select,{id:"co-source",value:header.received_via,placeholder:"Optional",options:SOURCES,onValue:v=>setHeaderValue("received_via",v)})),
            h("div",{className:"co-ref"},headerField("customer_reference","Customer reference",{maxLength:200,placeholder:"PO / WhatsApp reference (optional)"})),
            h(Field,{label:"Order remarks",id:"co-remarks",className:"co-wide"},h(Textarea,{id:"co-remarks",value:header.remarks,onValue:v=>setHeaderValue("remarks",v),maxLength:3000,rows:2,placeholder:"Special instructions (optional)"}))
          ),
          partyNotice?h("p",{className:"co-notice",role:"status"},partyNotice):null,
          partyOpen?h("section",{className:"co-addparty", "aria-label":"New Party"},
            h("h3",null,"New Party"),h("div",{className:"co-partygrid"},partyField("name","Party name *",150,"Party name"),partyField("mobile","Mobile number",40,"Optional"),partyField("city","City",100,"Optional"),partyField("gst","GST number",30,"Optional"),
              h(Field,{label:"Address (optional)",id:"co-party-address",className:"co-wide"},h(Textarea,{id:"co-party-address",value:party.address,onValue:v=>setParty(p=>({...p,address:v})),maxLength:500,rows:2}))),
            h(ErrorBox,{message:partyError}),h("div",{className:"co-actions"},h(Button,{onClick:()=>setPartyOpen(false)},"Cancel"),h(Button,{primary:true,disabled:!status.can_book||masters.loading||!!masters.error||!party.name.trim(),onClick:saveParty},"Save & Select Party"))):null
        ),
        h("section",{className:"co-panel"},h("div",{className:"co-sectionhead"},h("div",null,h("h2",null,"Order items"),h("p",{className:"co-muted"},bulk?"Enter quantity by category. Design details are optional.":"Enter one line per design.")),
          h(Button,{primary:true,disabled:lines.length>=200,onClick:()=>setLines(prev=>[...prev,blankLine(++counter.current)])},bulk?"+ Add Category":"+ Add Design")),
          ...lines.map((line,index)=>h(OrderLine,{key:line.id,line,index,bulk,samples:masters.samples,update:patch=>update(line.id,patch),remove:()=>setLines(prev=>prev.filter(l=>l.id!==line.id)),canRemove:lines.length>1,onFiles:files=>onFiles(line.id,files)}))),
        h("section",{className:"co-panel co-summary"},h("div",null,h("h2",null,"Customer order summary"),h("div",{className:"co-summarynums"},...[[bulk?"Category lines":"Design lines",s.lines],["Total pieces",s.pieces],["Images",s.images]].map(([label,value])=>h("div",{key:label},h("span",null,label),h("strong",null,numberLabel(value)))))),
          h(Button,{type:"submit",primary:true,disabled:!status.can_book||!storageReady||masters.loading||!!masters.error||!header.party_id||partyOpen||!lines.every(validLine)||!!busy},busy||"Save Customer Order"))
      )
    )
  );
}
export default function AddCustomerOrder(){return h(Gate,null,props=>h(BookingForm,{key:props.userId,...props}))}
