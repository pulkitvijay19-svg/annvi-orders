"use strict";
const {fork}=require("node:child_process");
const path=require("node:path"),fs=require("node:fs");
const {VERSION,loadConfig,saveConfig,server,send,json,body,log,parentWatch}=require("./annvi-hardware-common.cjs");
const ROOT=path.resolve(__dirname,"..","..");
const definitions={print:{dir:"print-bridge",script:"print-bridge.js",port:5055},scale:{dir:"scale-bridge",script:"scale-bridge.js",port:5056}};
const states={};
for(const [name,d] of Object.entries(definitions))states[name]={...d,desired:true,child:null,health:null,nextStart:0,failures:0,misses:0,stopping:false,startedAt:0};
let closing=false,ticking=false;
const logger=m=>log("manager",m);
function scheduleFailure(s){
  s.failures++;s.nextStart=Date.now()+Math.min(30000,1000*2**Math.min(s.failures,5));
}
function launch(name,s) {
  if(closing||!s.desired||s.child||Date.now()<s.nextStart)return;
  const cwd=path.join(ROOT,s.dir);
  try {
    const child=fork(path.join(cwd,s.script),[],{cwd,execPath:process.execPath,stdio:["ignore","ignore","ignore","ipc"],windowsHide:true});
    s.child=child;s.startedAt=Date.now();s.health=null;s.stopping=false;s.misses=0;
    logger(name+" starting pid="+child.pid);
    const ended=(description)=>{
      if(s.child!==child)return;
      s.child=null;s.health=null;s.stopping=false;s.misses=0;
      logger(name+" "+description);
      if(s.desired&&!closing)scheduleFailure(s);
    };
    child.on("error",e=>{logger(name+" process error "+e.message);if(!child.pid)ended("spawn failed");});
    child.on("exit",(code,signal)=>ended("exited "+(code??signal)));
  }catch(e){logger(name+" launch failed "+e.message);scheduleFailure(s);}
}
function stop(name,s){
  if(!s.child||s.stopping)return;
  s.stopping=true;s.health=null;
  const child=s.child;
  // Never kill an active print immediately. Give the existing bounded copy time.
  try{if(child.connected)child.send({type:"shutdown"},()=>{});}catch{}
  const delay=name==="print"?30000:6000;
  const timer=setTimeout(()=>{if(s.child===child){logger(name+" shutdown timeout, ending child");try{child.kill();}catch{}}},delay);
  timer.unref();
}
async function probe(s){
  const response=await fetch("http://127.0.0.1:"+s.port+"/health",{signal:AbortSignal.timeout(1500),cache:"no-store"});
  if(!response.ok)throw Error("HTTP "+response.status);
  const data=await response.json();
  if(data.version!==VERSION||data.pid!==s.child?.pid||!data.ok)throw Error("Unexpected process on port "+s.port);
  return data;
}
async function tick() {
  if(ticking||closing||!servers[0].listening)return;ticking=true;
  try{
    await Promise.all(Object.entries(states).map(async([name,s])=>{
      if(!s.desired){stop(name,s);return;}
      launch(name,s);
      if(!s.child||s.stopping)return;
      const child=s.child;
      try{
        const health=await probe(s);
        if(s.child!==child||s.stopping||closing)return;
        s.health=health;s.misses=0;
        if(Date.now()-s.startedAt>15000)s.failures=0;
      }catch(e){
        if(s.child!==child||s.stopping||closing)return;
        s.health=null;s.misses++;
        if(s.misses>=3&&Date.now()-s.startedAt>=10000){
          logger(name+" health check failed repeatedly: "+e.message);stop(name,s);
        }
      }
    }));
  }finally{ticking=false;}
}
function status(){
  const detail={};
  for(const [name,s] of Object.entries(states)){
    detail[name]={desired:s.desired,running:!!s.child,pid:s.child?.pid||null,healthy:!!s.health&&!s.stopping,stopping:s.stopping,health:s.health,nextRetryMs:s.desired&&!s.child?Math.max(0,s.nextStart-Date.now()):0};
  }
  return {ok:true,version:VERSION,pid:process.pid,print:detail.print.healthy,scale:detail.scale.healthy&&!!detail.scale.health?.fresh,detail};
}
function localSetup(req){
  // Configuration is only available to the local setup page or local CLI, not remote ERP origins.
  const origin=req.headers.origin;
  if(origin&&!/^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):5058$/i.test(origin))return false;
  if(req.headers["sec-fetch-site"]==="cross-site")return false;
  return true;
}
const servers=server(5058,async(req,res,url)=>{
  const p=url.pathname;
  if(req.method==="GET"&&p==="/status")return json(res,status());
  if(req.method==="GET"&&p==="/"){
    if(!localSetup(req))return json(res,{ok:false,message:"Open setup locally"},403);
    return send(res,200,fs.readFileSync(path.join(__dirname,"setup.html"),"utf8"),"text/html; charset=utf-8");
  }
  if(req.method==="POST"&&/^\/(start|stop)\/(print|scale)$/.test(p)){
    const [,action,name]=p.split("/");const s=states[name];
    s.desired=action==="start";
    if(s.desired){s.nextStart=0;s.failures=0;launch(name,s);}
    else stop(name,s);
    return json(res,{ok:true,message:name+" "+(s.desired?"start requested":"stop requested")});
  }
  if(req.method==="GET"&&p==="/setup/config"){
    if(!localSetup(req))return json(res,{ok:false,message:"Local setup only"},403);
    const config=loadConfig();
    return json(res,{ok:true,config:{scale:config.scale||null,printerShare:config.printerShare||"GodexG500",allowedOrigins:config.allowedOrigins||["https://annvi-orders.vercel.app"]},ports:states.scale.health?.ports||[]});
  }
  if(req.method==="POST"&&p==="/setup/config"){
    if(!localSetup(req))return json(res,{ok:false,message:"Local setup only"},403);
    const data=await body(req),config=loadConfig();
    if(data.path!==undefined&&data.path!==""){
      const selected=states.scale.health?.ports?.find(a=>a.path===data.path);
      if(!selected)return json(res,{ok:false,message:"COM port no longer available. Start scale bridge and refresh."},400);
      config.scale=selected;
    }
    if(data.printerShare!==undefined){
      if(!/^[A-Za-z0-9_-]{1,80}$/.test(data.printerShare))return json(res,{ok:false,message:"Printer share must use letters, numbers, dash or underscore"},400);
      config.printerShare=data.printerShare;
    }
    if(data.allowedOrigins!==undefined){
      if(!Array.isArray(data.allowedOrigins)||data.allowedOrigins.length>12)return json(res,{ok:false,message:"Invalid origin list"},400);
      try {
        config.allowedOrigins=[...new Set(data.allowedOrigins.map(o=>{
          const u=new URL(o);if(o!==u.origin||u.protocol!=="https:"||u.username||u.password)throw Error();
          return u.origin;
        }))];
      }catch{return json(res,{ok:false,message:"Enter exact HTTPS ERP origins, without trailing slash"},400);}
    }
    saveConfig(config);logger("Local hardware configuration updated");
    return json(res,{ok:true,message:"Saved. Scale will reconnect automatically."});
  }
},"manager");
const timer=setInterval(()=>void tick(),2000);
parentWatch(()=>{
  closing=true;clearInterval(timer);servers.forEach(s=>s.close());
  for(const [name,s] of Object.entries(states))stop(name,s);
  const wait=setInterval(()=>{if(Object.values(states).every(s=>!s.child)){clearInterval(wait);process.exit(0);}},200);
  setTimeout(()=>process.exit(0),32000).unref();
});
logger("Hardware Manager "+VERSION+" auto-starting both bridges");
servers[0].once("listening",()=>void tick());
