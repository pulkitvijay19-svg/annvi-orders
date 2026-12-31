"use strict";
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const os = require("node:os");
const DIR = process.env.ANNVI_HARDWARE_HOME || path.join(process.env.LOCALAPPDATA || os.homedir(), "AnnviHardware");
const CONFIG = path.join(DIR, "config.json");
const VERSION = "HM-V2-01";
function loadConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG, "utf8").replace(/^\uFEFF/, "")); }
  catch(e) { if(e.code === "ENOENT") return {}; throw e; }
}
function saveConfig(config) {
  fs.mkdirSync(DIR,{recursive:true});
  const temp = CONFIG+"."+process.pid+".tmp";
  fs.writeFileSync(temp,JSON.stringify(config,null,2)+"\n");
  fs.renameSync(temp,CONFIG);
}
function log(name, message) {
  const line = new Date().toISOString()+" "+String(message).replace(/[\r\n]/g," ")+"\n";
  try {
    fs.mkdirSync(DIR,{recursive:true});
    const file=path.join(DIR,name+".log");
    if(fs.existsSync(file)&&fs.statSync(file).size>1024*1024) {
      try{fs.unlinkSync(file+".1")}catch{}
      fs.renameSync(file,file+".1");
    }
    fs.appendFileSync(file,line);
  } catch(e) { console.error("Log error",e.message); }
  console.log(line.trim());
}
function localHost(host) {
  return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host||"");
}
function trustedOrigin(origin) {
  if(!origin || origin==="null") return false;
  try {
    const u=new URL(origin);
    if(u.origin!==origin) return false;
    if(["http:","https:"].includes(u.protocol)&&localHost(u.host)) return true;
    return u.protocol==="https:" && (loadConfig().allowedOrigins||["https://annvi-orders.vercel.app"]).includes(origin);
  } catch { return false; }
}
function send(res,status,data,type="application/json; charset=utf-8") {
  if(res.writableEnded) return;
  res.writeHead(status,{"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  res.end(type.startsWith("application/json")?JSON.stringify(data):data);
}
function json(res,data,status=200){ send(res,status,data); }
async function body(req) {
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"]||"")) throw Object.assign(new Error("JSON body required"),{status:415});
  let size=0;const parts=[];
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>2*1024*1024) throw Object.assign(new Error("Body too large"),{status:413});
    parts.push(chunk);
  }
  try { const value=JSON.parse(Buffer.concat(parts).toString("utf8"));if(!value||Array.isArray(value)||typeof value!=="object")throw Error();return value; }
  catch{throw Object.assign(new Error("Invalid JSON"),{status:400});}
}
function server(port,handler,logName) {
  const onRequest=async(req,res)=>{
    const origin=req.headers.origin;
    if(!localHost(req.headers.host)) return json(res,{ok:false,message:"Loopback host required"},403);
    if(origin && !trustedOrigin(origin))return json(res,{ok:false,message:"Origin not allowed"},403);
    if(!origin&&req.headers["sec-fetch-site"]==="cross-site")return json(res,{ok:false,message:"Cross-site request denied"},403);
    if(origin) {
      res.setHeader("Access-Control-Allow-Origin",origin);
      res.setHeader("Vary","Origin");
      res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers","Content-Type");
      if(req.headers["access-control-request-private-network"]==="true")res.setHeader("Access-Control-Allow-Private-Network","true");
    }
    if(req.method==="OPTIONS"){res.writeHead(204);return res.end();}
    try {
      const url=new URL(req.url,"http://localhost");
      await handler(req,res,url);
      if(!res.writableEnded)json(res,{ok:false,message:"Not found"},404);
    }catch(e){log(logName,e.message);json(res,{ok:false,message:e.message},e.status||500);}
  };
  // Explicit loopback only, both address families for browser localhost resolution.
  const servers=[];
  for(const host of ["127.0.0.1","::1"]) {
    const s=http.createServer(onRequest);
    s.on("error",e=>{
      if(host==="::1"&&["EAFNOSUPPORT","EADDRNOTAVAIL"].includes(e.code)){log(logName,"IPv6 unavailable; IPv4 enabled");return;}
      log(logName,"Listen failed "+host+":"+port+" "+e.message);
      process.exit(1);
    });
    s.listen(port,host,()=>log(logName,"Listening "+host+":"+port));
    servers.push(s);
  }
  return servers;
}
function parentWatch(shutdown) {
  let closing=false;
  const stop=()=>{if(closing)return;closing=true;shutdown();};
  if(process.send) {process.on("disconnect",stop);process.on("message",m=>{if(m&&m.type==="shutdown")stop();});}
  process.on("SIGINT",stop); process.on("SIGTERM",stop);
}
module.exports={DIR,VERSION,loadConfig,saveConfig,log,server,json,send,body,parentWatch,trustedOrigin};
