"use client";
import {createElement as h,useEffect,useState} from "react";
import {useParams} from "next/navigation";
import Gate,{Head,Button,ActionLink,ErrorBox,StatusTag,QuantityCards} from "../_components/CustomerOrderUI";
import {readOrder,imageUrl} from "../_components/customerOrderApi";
import {dateLabel,delayed,indiaToday,numberLabel,errorMessage} from "../_components/customerOrderModel";
import ProductionReleasePanel from "../_components/ProductionReleasePanel";
function ImageView({file,userId}){
  const [signed,setSigned]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[previewError,setPreviewError]=useState(false);
  useEffect(()=>{if(!signed)return;const timer=setTimeout(()=>setSigned(null),110000);return()=>clearTimeout(timer)},[signed]);
  async function open(){
    setBusy(true);setError("");setPreviewError(false);try{setSigned(await imageUrl(userId,file.storage_path))}catch(e){setError(errorMessage(e))}finally{setBusy(false)}
  }
  return h("div",{className:"co-imagefile"},h("span",null,file.original_name),
    signed?h("div",{className:"co-signed"},h("a",{href:signed,target:"_blank",rel:"noopener noreferrer",className:"co-link"},"Open full image"),h(Button,{small:true,onClick:()=>setSigned(null)},"Close"),previewError?h("small",null,"Preview unavailable; use Open full image for the original."):h("img",{src:signed,alt:file.original_name,loading:"lazy",referrerPolicy:"no-referrer",onError:()=>setPreviewError(true)})):
      h(Button,{small:true,disabled:busy,onClick:open},busy?"Loading…":"View image"),
    error?h("small",{className:"co-late",role:"alert"},error):null);
}
function Detail({id,userId,status}){
  const [state,setState]=useState({loading:true,error:"",data:null}),[version,setVersion]=useState(0);
  const [receipt,setReceipt]=useState(null),[releaseBusy,setReleaseBusy]=useState(false);
  function posted(d){setReceipt(d);setVersion(v=>v+1)}
  useEffect(()=>{
    let stopped=false;
    setState({loading:true,error:"",data:null});
    readOrder(id).then(data=>{if(!stopped)setState({loading:false,error:"",data})},
      e=>{if(!stopped)setState({loading:false,error:errorMessage(e),data:null})});
    return()=>{stopped=true};
  },[id,version]);
  const o=state.data;
  return h("div",null,
    h(Head,{title:"Customer Order Details"},h(ActionLink,{href:"/customer-orders"},"‹ View Customer Orders"),h(Button,{disabled:state.loading||releaseBusy,onClick:()=>setVersion(v=>v+1)},"Refresh")),
    h(ErrorBox,{message:state.error}),
    receipt?h("div",{className:"co-notice",role:"status"},h("span",null,h("strong",null,receipt.production_order_no+" released")," · "+numberLabel(receipt.total_pieces)+" pcs · Available in Tree Planning"),h(Button,{small:true,onClick:()=>setReceipt(null)},"Dismiss")):null,
    state.loading?h("p",{role:"status"},"Loading order…"):null,
    o?h("div",null,
      h("section",{className:"co-panel"},
        h("div",{className:"co-detailhead"},h("div",null,h("h2",{className:"co-orderno"},o.order_no),h("h3",null,o.party_name),h("div",{className:"co-detailmeta"},h("span",null,o.order_type),o.customer_mobile?h("span",null,o.customer_mobile):null,h("span",{className:delayed(o,indiaToday())?"co-late":""},"Delivery: "+dateLabel(o.delivery_date)),h("span",{className:o.priority!=="Normal"?"co-urgent":""},o.priority))),h(StatusTag,{value:o.status})),
        h(QuantityCards,{p:o.totals,bar:true}),
        o.trackingEnabled===false?h("p",{className:"co-muted"},"Live Ready / Delivered tracking is not activated. Showing recorded quantities."):
          h("p",{className:"co-muted"},"Ready is verified available finished stock; Delivered is confirmed customer sale."),
        h("div",{className:"co-detailmeta"},h("span",null,"Received via: "+(o.received_via||"—")),h("span",null,"Reference: "+(o.customer_reference||"—")),h("span",null,"Booked by: "+(o.created_by_name||"—"))),
        o.remarks?h("p",{className:"co-remarks"},"Remarks: "+o.remarks):null),
      h(ProductionReleasePanel,{order:o,userId,role:status.role,onPosted:posted,onBusy:setReleaseBusy}),
      h("section",{className:"co-panel"},h("h2",null,"Design images"),o.images.length?o.items.filter(l=>o.images.some(f=>f.customer_order_item_id===l.id)).map(l=>h("div",{key:l.id,className:"co-imagegroup"},h("h3",null,l.category+" · "+(l.sample_unique_id||l.design_reference||"Line "+l.line_no)),h("div",{className:"co-imagegrid"},...o.images.filter(f=>f.customer_order_item_id===l.id).map(file=>h(ImageView,{key:file.id,file,userId}))))):h("p",{className:"co-muted"},"No design images attached.")),
    ):null);
}
export default function CustomerOrderDetail(){const params=useParams();const id=typeof params?.id==="string"?params.id:"";return h(Gate,null,props=>h(Detail,{key:props.userId+":"+id,id,...props}))}
