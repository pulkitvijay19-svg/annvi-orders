"use client";
import { createElement as h, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "../../../lib/supabaseClient";
import { useRequireAuth } from "../../../lib/useRequireAuth";
import { CATEGORIES,COLS,HEADERS,parseSheet,evaluate,filterCatalog,formatWeight,hasPhoto,safePhoto } from "./catalogModel";
import {makeDraft,buildEditPatch,statusPatch,saveCatalogPatch} from "./catalogEdit";
import "./sampleCatalog.css";

const readCatalog=async()=>{
  const all=[];const size=500;
  for(let offset=0;;offset+=size){
    const {data,error}=await supabase.from("sample_items").select(COLS).order("unique_id",{ascending:true}).range(offset,offset+size-1);
    if(error)throw error; if(!Array.isArray(data))throw Error("Catalog data unavailable");
    all.push(...data);
    if(data.length<size)return all;
  }
};
const errorText=e=>e?.message||String(e||"Unknown error");
const button=(label,props={})=>h("button",{type:"button",...props,className:"sc-btn "+(props.className||"")},label);
const tag=(label,tone="")=>h("span",{className:"sc-tag "+tone},label);
const field=(label,id,control)=>h("div",{className:"sc-field"},h("label",{htmlFor:id},label),control);
const select=(id,value,setValue,options,disabled=false)=>h("select",{id,value,disabled,onChange:e=>setValue(e.target.value)},options.map(([v,name])=>h("option",{key:v,value:v},name)));
const table=(head,body,cls="")=>h("div",{className:"sc-table-wrap "+cls},h("table",null,h("thead",null,h("tr",null,head.map(t=>h("th",{key:t},t)))),h("tbody",null,body)));
const photoBox=(item,large=false)=>h("div",{key:item.image_url||"no-photo",className:"sc-photo"+(large?" large":"")},safePhoto(item.image_url)?h("img",{src:item.image_url,alt:"Design "+item.unique_id,loading:"lazy",referrerPolicy:"no-referrer",onError:e=>{e.currentTarget.style.display="none";e.currentTarget.parentElement.dataset.broken="true"}}):h("span",null,hasPhoto(item)?"Photo URL unavailable":"No photo"));
function Detail({item,onClose}){
  const dialog=useRef(null);
  useEffect(()=>{const d=dialog.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close()}},[]);
  const values=[["Category",item.category],["Search code",item.search_code||"—"],["18KT reference weight",formatWeight(item.weight_18kt)+(item.weight_18kt==null?"":" g")],["Die number",item.die_no||"—"],["Status",item.is_active===true?"Active":"Inactive"]];
  return h("dialog",{ref:dialog,className:"sc-dialog",onCancel:e=>{e.preventDefault();onClose()}, "aria-label":item.unique_id},
    h("div",{className:"sc-panel-head"},h("h2",null,item.unique_id),button("Close",{className:"sc-small",onClick:onClose})),
    h("div",{className:"sc-detail"},h("div",null,photoBox(item,true),safePhoto(item.image_url)?h("a",{href:item.image_url,target:"_blank",rel:"noopener noreferrer",className:"sc-photo-link"},"Open full image ↗"):null),
      h("dl",null,values.map(([k,v])=>h("div",{key:k},h("dt",null,k),h("dd",null,v))))),
    h("div",{className:"sc-review-actions"},button("Done",{onClick:onClose})));
}
function DesignAction({item,mode,onClose,onSave}){
 const dialog=useRef(null),locked=useRef(false);
 const [draft,setDraft]=useState(()=>makeDraft(item)),[running,setRunning]=useState(false),[error,setError]=useState(""),[stale,setStale]=useState(false);
 useEffect(()=>{const d=dialog.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close()}},[]);
 const edit=mode==="edit",restore=mode==="restore";
 const title=(edit?"Edit design":restore?"Restore design":"Delete design")+" · "+item.unique_id;
 const set=(key,value)=>{setDraft(old=>({...old,[key]:value}));setError("")};
 const input=(key,props={})=>h("input",{id:"sc-design-"+key,value:draft[key],onChange:e=>set(key,e.target.value),disabled:running||stale,...props});
 const submit=async e=>{
   e.preventDefault();if(locked.current||stale)return;
   setError("");let patch;
   try{patch=edit?buildEditPatch(item,draft):statusPatch(item,restore);if(!Object.keys(patch).length){setError("No changes to save.");return}}
   catch(err){setError(errorText(err));return}
   locked.current=true;setRunning(true);
   try{await onSave(item,patch,mode)}
   catch(err){setError("Change not confirmed: "+errorText(err)+". Close, refresh and reopen the design before retrying.");setStale(true)}
   finally{locked.current=false;setRunning(false)}
 };
 return h("dialog",{ref:dialog,className:"sc-dialog sc-edit-dialog",onCancel:e=>{e.preventDefault();if(!locked.current)onClose()},"aria-label":title},
  h("div",{className:"sc-panel-head"},h("h2",null,title),button("Close",{className:"sc-small",disabled:running,onClick:onClose})),
  h("form",{onSubmit:submit},
   h("div",{className:"sc-panel-body sc-edit-body"},
    edit?h("div",{className:"sc-edit-grid"},
      field("Design No. (fixed)","sc-design-id",h("input",{id:"sc-design-id",value:item.unique_id,readOnly:true})),
      field("Search code (fixed)","sc-design-code",h("input",{id:"sc-design-code",value:item.search_code||"",readOnly:true})),
      field("Category","sc-design-category",select("sc-design-category",draft.category,v=>set("category",v),[...new Set([item.category,...CATEGORIES].filter(Boolean))].map(c=>[c,c]),running||stale)),
      field("18KT reference weight (g)","sc-design-weight_18kt",input("weight_18kt",{inputMode:"decimal",placeholder:"0.000",maxLength:30})),
      field("Die No.","sc-design-die_no",input("die_no",{maxLength:200,placeholder:"Optional"})),
      h("div",{className:"sc-edit-full"},field("Photo URL","sc-design-image_url",input("image_url",{placeholder:"https://…",maxLength:2048}))),
      h("p",{className:"sc-muted sc-edit-full"},"Design No. and search code stay fixed to protect linked production and tag history. Clear optional fields only if you want to remove their saved values. Changes apply to the catalog, not existing order snapshots."))
    :h("div",null,h("dl",{className:"sc-confirm-summary"},h("dt",null,"Design"),h("dd",null,item.unique_id),h("dt",null,"Category"),h("dd",null,item.category),h("dt",null,"Current status"),h("dd",null,item.is_active===true?"Active":"Inactive")),
      h("p",{className:restore?"sc-note":"sc-note sc-delete-note"},restore?"Restore this design to the active catalog and make it available for new orders again.":"This is a safe delete: the design becomes inactive and is removed from the active catalog. Existing orders, casting history and tag references remain intact. You can restore it from the Inactive filter.")),
    error?h("div",{className:"sc-alert sc-error",role:"alert"},error):null),
   h("div",{className:"sc-review-actions"},button("Cancel",{disabled:running,onClick:onClose}),h("button",{type:"submit",className:"sc-btn "+(mode==="delete"?"sc-danger-primary":"sc-primary"),disabled:running||stale},running?"Saving…":edit?"Save changes":restore?"Restore design":"Delete (deactivate)"))));
}
function downloadTemplate(){
 const sheet=XLSX.utils.aoa_to_sheet([HEADERS]);const wb=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb,sheet,"Sample Catalog");XLSX.writeFile(wb,"Annvi_Sample_Catalog_Template.xlsx");
}

export default function CatalogUploadPage(){
 const {loading:authLoading}=useRequireAuth();
 const [catalog,setCatalog]=useState([]),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState("");
 const [query,setQuery]=useState(""),[category,setCategory]=useState(""),[status,setStatus]=useState("active"),[photos,setPhotos]=useState(""),[page,setPage]=useState(1);
 const [importOpen,setImportOpen]=useState(false),[importCategory,setImportCategory]=useState(""),[rawRows,setRawRows]=useState([]),[fileName,setFileName]=useState(""),[fileError,setFileError]=useState(""),[parsing,setParsing]=useState(false),[importing,setImporting]=useState(false),[notice,setNotice]=useState(""),[detail,setDetail]=useState(null),[action,setAction]=useState(null);
 const fileRef=useRef(null),fileToken=useRef(0),loadToken=useRef(0),busyRef=useRef(false),liveRef=useRef(true);
 const [refreshKey,setRefreshKey]=useState(0);
 useEffect(()=>{liveRef.current=true;return()=>{liveRef.current=false;fileToken.current++;loadToken.current++;}},[]);
 useEffect(()=>{
  if(authLoading)return;
  const request=++loadToken.current;setLoading(true);setLoadError("");
  readCatalog().then(data=>{if(liveRef.current&&request===loadToken.current){setCatalog(data);setLoading(false)}}).catch(e=>{if(liveRef.current&&request===loadToken.current){setLoadError(errorText(e));setLoading(false)}});
  return()=>{loadToken.current++};
 },[authLoading,refreshKey]);
 const reviewed=useMemo(()=>evaluate(rawRows,importCategory,catalog),[rawRows,importCategory,catalog]);
 const counts=useMemo(()=>Object.fromEntries(["New","Update","Unchanged","Invalid"].map(s=>[s,reviewed.filter(r=>r.state===s).length])),[reviewed]);
 const filtered=useMemo(()=>filterCatalog(catalog,{query,category,status,photos}),[catalog,query,category,status,photos]);
 const pageSize=10,pages=Math.max(1,Math.ceil(filtered.length/pageSize)),currentPage=Math.min(page,pages),start=(currentPage-1)*pageSize;
 const shown=filtered.slice(start,start+pageSize);
 const categoryOptions=useMemo(()=>[...new Set([...CATEGORIES,...catalog.map(r=>r.category).filter(Boolean)])],[catalog]);
 const canImport=!loading&&!loadError&&!parsing&&!importing&&reviewed.length>0&&counts.Invalid===0&&counts.New+counts.Update>0;
 function clearFile(){fileToken.current++;setRawRows([]);setFileName("");setFileError("");setParsing(false);if(fileRef.current)fileRef.current.value=""}
 async function readFile(e){
  const file=e.target.files?.[0];const token=++fileToken.current;
  setRawRows([]);setFileName(file?.name||"");setFileError("");setNotice("");setParsing(Boolean(file));
  if(!file)return;
  try{
   if(!/\.(xlsx|xls|csv)$/i.test(file.name))throw Error("Choose an Excel (.xlsx, .xls) or CSV file.");
   if(file.size>10*1024*1024)throw Error("File exceeds 10 MB. Split into smaller files.");
   const bytes=await file.arrayBuffer();if(token!==fileToken.current)return;
   const book=XLSX.read(bytes,{type:"array",raw:true});const sheet=book.Sheets[book.SheetNames[0]];
   if(!sheet)throw Error("No worksheet found.");
   const options={header:1,defval:"",blankrows:true};
   const rows=parseSheet(XLSX.utils.sheet_to_json(sheet,{...options,raw:false}),XLSX.utils.sheet_to_json(sheet,{...options,raw:true}));
   if(token===fileToken.current)setRawRows(rows);
  }catch(e){if(token===fileToken.current)setFileError(errorText(e))}
  finally{if(token===fileToken.current)setParsing(false)}
 }
 async function apply(){
  if(!canImport||busyRef.current)return;
  busyRef.current=true;setImporting(true);setFileError("");setNotice("");
  try{
   // PostgreSQL verifies the entire review snapshot in one transaction.
   const {data,error}=await supabase.rpc("sc_import_catalog_v1",{p_category:importCategory,p_rows:reviewed.map(r=>r.payload)});
   if(error)throw error;
   setNotice((data?.added??0)+" added · "+(data?.updated??0)+" updated · "+(data?.unchanged??0)+" unchanged.");
   clearFile();setImportOpen(false);setPage(1);setQuery("");setCategory("");setStatus("active");setPhotos("");setRefreshKey(k=>k+1);
  }catch(e){
   setFileError("Import not confirmed: "+errorText(e)+". Catalog will refresh. Review the same file again before retrying.");
   setRefreshKey(k=>k+1);
  }finally{busyRef.current=false;setImporting(false)}
 }
 async function saveAction(item,patch,mode){
  if(busyRef.current)throw Error("Another catalog action is in progress.");
  busyRef.current=true;
  try{
   const updated=await saveCatalogPatch(supabase,item,patch);
   if(!liveRef.current)return;
   setCatalog(old=>old.map(row=>row.id===updated.id?updated:row));
   setAction(null);
   setNotice(item.unique_id+(mode==="delete"?" marked inactive. Restore from the Inactive filter.":mode==="restore"?" restored.":" updated."));
   if(mode==="restore")setStatus("active");
   setRefreshKey(k=>k+1);
  }catch(err){if(liveRef.current)setRefreshKey(k=>k+1);throw err}
  finally{busyRef.current=false}
 }
 function reset(){setQuery("");setCategory("");setStatus("active");setPhotos("");setPage(1)}
 function filterSetter(set){return v=>{set(v);setPage(1)}}
 if(authLoading)return h("main",{className:"sc-page"},h("p",{role:"status"},"Checking login…"));
 return h("main",{className:"sc-page"},
  h("div",{className:"sc-heading"},h("div",null,h("h1",null,"Sample Catalog"),h("p",null,"Find existing dies, design IDs and 18KT reference weights.")),
    h("div",{className:"sc-actions"},button("Refresh",{disabled:loading||importing,onClick:()=>setRefreshKey(k=>k+1)}),button("+ Import Excel",{className:"sc-primary",disabled:loading||Boolean(loadError)||importing,onClick:()=>setImportOpen(true)}))),
  loadError?h("div",{className:"sc-alert sc-error",role:"alert"},"Catalog could not load: "+loadError+" ",button("Retry",{className:"sc-small",onClick:()=>setRefreshKey(k=>k+1)})):null,
  notice?h("div",{className:"sc-alert",role:"status"},notice):null,
  h("section",{className:"sc-card sc-metrics"},[["Total designs",catalog.length],["Active designs",catalog.filter(r=>r.is_active===true).length],["Categories",new Set(catalog.map(r=>r.category)).size],["Without photos",catalog.filter(r=>!hasPhoto(r)).length]].map(([k,v])=>h("div",{className:"sc-metric",key:k},h("span",null,k),h("strong",null,loading||loadError?"—":v)))),
  importOpen?h("section",{className:"sc-card"},
    h("div",{className:"sc-panel-head"},h("h2",null,"Import / Update Catalog"),button("Close",{className:"sc-small",disabled:importing,onClick:()=>{clearFile();setImportOpen(false)}})),
    h("div",{className:"sc-panel-body"},
      h("div",{className:"sc-import-fields"},
        field("Category for this file *","sc-import-category",select("sc-import-category",importCategory,setImportCategory,[["","Select category"],...CATEGORIES.map(c=>[c,c])],importing)),
        field("Excel / CSV file","sc-file",h("input",{id:"sc-file",ref:fileRef,type:"file",accept:".xlsx,.xls,.csv",disabled:importing,onChange:readFile})),
        button("Download template",{onClick:downloadTemplate,disabled:importing})),
      h("p",{className:"sc-note"},"First worksheet only · One category per file · Existing blank fields are preserved · Maximum 1,000 rows per file."),
      parsing?h("p",{role:"status",className:"sc-muted"},"Reading file…"):null,
      fileName&&!parsing?h("p",{className:"sc-muted"},fileName):null,
      fileError?h("div",{className:"sc-alert sc-error",role:"alert"},fileError):null,
      reviewed.length?h("div",{className:"sc-review"},
        h("div",{className:"sc-review-bar"},h("strong",null,"Import review ("+reviewed.length+" rows)"),h("div",{className:"sc-actions"},...Object.entries(counts).map(([k,v])=>h("span",{key:k},tag(v+" "+k,{New:"",Update:"blue",Unchanged:"neutral",Invalid:"error"}[k]))))),
        table(["Row","Design No.","Category","18KT wt. (g)","Die No.","Photo","Status / Changes"],reviewed.map(r=>h("tr",{key:r.line},h("td",null,r.line),h("td",{className:"sc-id"},r.item.unique_id||"—"),h("td",null,r.item.category||"—"),h("td",null,formatWeight(r.item.weight_18kt)),h("td",null,r.item.die_no||"—"),h("td",null,hasPhoto(r.item)?"Yes":"—"),h("td",null,tag(r.state,{New:"",Update:"blue",Unchanged:"neutral",Invalid:"error"}[r.state]),h("div",{className:"sc-muted"},r.detail)))),"sc-preview-table"),
        h("div",{className:"sc-review-actions"},button("Clear file",{disabled:importing,onClick:clearFile}),button(importing?"Importing…":"Import / Update Catalog",{className:"sc-primary",disabled:!canImport,onClick:apply})))
        :null))
  :null,
  h("section",{className:"sc-card"},
   h("div",{className:"sc-filters"},
      field("Find design / die","sc-search",h("input",{id:"sc-search",value:query,placeholder:"Design No., last 3 digits, die no…",onChange:e=>filterSetter(setQuery)(e.target.value)})),
      field("Category","sc-category",select("sc-category",category,filterSetter(setCategory),[["","All categories"],...categoryOptions.map(c=>[c,c])])),
      field("Status","sc-status",select("sc-status",status,filterSetter(setStatus),[["","All statuses"],["active","Active"],["inactive","Inactive"]])),
      field("Photos","sc-photos",select("sc-photos",photos,filterSetter(setPhotos),[["","All designs"],["with","With photo"],["without","Without photo"]])),
      button("Reset",{onClick:reset})),
   h("div",{className:"sc-count sc-muted"},loading?"Loading catalog…":loadError?"Catalog unavailable":"Showing "+filtered.length+" of "+catalog.length+" designs"),
   table(["Photo","Design No.","Category","Search code","18KT wt. (g)","Die No.","Status","Action"],loading||loadError||!shown.length?[h("tr",{key:"empty"},h("td",{colSpan:8,className:"sc-empty"},loading?"Loading catalog…":loadError?"Unable to read sample designs.": "No matching designs."))]:shown.map(r=>h("tr",{key:r.id},h("td",null,photoBox(r)),h("td",{className:"sc-id"},r.unique_id),h("td",null,r.category),h("td",null,r.search_code||"—"),h("td",{className:"sc-num"},formatWeight(r.weight_18kt)),h("td",null,r.die_no||"—"),h("td",null,tag(r.is_active===true?"Active":"Inactive",r.is_active===true?"":"neutral")),h("td",null,h("div",{className:"sc-row-actions"},button("View",{className:"sc-small",onClick:()=>setDetail(r)}),button("Edit",{className:"sc-small",disabled:importing,onClick:()=>setAction({item:r,mode:"edit"})}),r.is_active===true?button("Delete",{className:"sc-small sc-danger",disabled:importing,onClick:()=>setAction({item:r,mode:"delete"})}):button("Restore",{className:"sc-small sc-restore",disabled:importing,onClick:()=>setAction({item:r,mode:"restore"})})))))),
   h("div",{className:"sc-pagination"},h("span",{className:"sc-muted"},loading||loadError?"":filtered.length?(start+1)+"–"+Math.min(start+pageSize,filtered.length)+" of "+filtered.length+" designs":"0 designs"),h("div",{className:"sc-actions"},button("Previous",{className:"sc-small",disabled:currentPage<=1||loading,onClick:()=>setPage(currentPage-1)}),button("Next",{className:"sc-small",disabled:currentPage>=pages||loading,onClick:()=>setPage(currentPage+1)})))),
  h("p",{className:"sc-muted"},"18KT catalog weight is a design reference, not a stock balance."),
  detail?h(Detail,{item:detail,onClose:()=>setDetail(null)}):null,
  action?h(DesignAction,{key:action.item.id+action.mode,item:action.item,mode:action.mode,onClose:()=>setAction(null),onSave:saveAction}):null
 );
}
