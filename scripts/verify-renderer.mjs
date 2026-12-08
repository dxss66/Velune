import fs from "node:fs";
import WebSocket from "ws";
const out = process.argv[2];
const shotOut = process.argv[3];
const targets = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const t = targets.find(x => x.type === "page" && x.url.includes("index.html"));
if (!t) throw new Error("no renderer");
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0; const pending = new Map(); const errors = [];
const send = (m,p={}) => new Promise(r=>{const n=++id;pending.set(n,r);ws.send(JSON.stringify({id:n,method:m,params:p}));});
ws.on("message",d=>{const m=JSON.parse(String(d));if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);return;}
 if(m.method==="Runtime.exceptionThrown")errors.push(String(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text));
 if(m.method==="Runtime.consoleAPICalled"&&m.params.type==="error")errors.push("console: "+m.params.args.map(a=>a.value||a.description).join(" "));});
const ev=async e=>{const r=await send("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true});if(r.result?.exceptionDetails)errors.push("eval: "+(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text));return r.result?.result?.value;};
await new Promise(r=>ws.on("open",r));
await send("Runtime.enable");await send("Page.enable");await send("Page.reload",{ignoreCache:true});await new Promise(r=>setTimeout(r,14000));
console.log("STATE:",await ev(`JSON.stringify({app:document.querySelector('#app')?.children.length,chart:!!document.querySelector('[data-market-chart]'),canvases:document.querySelectorAll('canvas').length,favs:document.querySelectorAll('[data-market-favorite-sort-item]').length,settingsBtn:document.querySelectorAll('[data-action="open-settings"]').length,text:document.body.innerText.slice(0,40)})`));
const sig=await ev(`(()=>{const a=document.querySelector('#app');const w=e=>{let s='<'+e.tagName.toLowerCase();for(const x of e.attributes){if(x.name==='class')s+=' class='+JSON.stringify(x.value);else if(x.name.startsWith('data-'))s+=' '+x.name;else if(x.name==='hidden')s+=' hidden';}s+='>';for(const c of e.children)s+=w(c);return s;};return w(a);})()`);
if(out)fs.writeFileSync(out,sig);
if(shotOut){const r=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});if(!r.result){console.log("SHOT_ERR",JSON.stringify(r).slice(0,400));}else{fs.writeFileSync(shotOut,Buffer.from(r.result.data,"base64"));}}
const steps=[`document.querySelector('[data-market-action="toggle-symbols"]')?.click()`,`(()=>{const i=document.querySelector('[data-market-search]');if(i){i.value='ETH';i.dispatchEvent(new Event('input',{bubbles:true}));}})()`,`document.querySelector('[data-market-category="perpetual"]')?.click()`,`document.querySelector('[data-market-list] [data-market-id]')?.click()||document.querySelector('[data-market-list] button')?.click()`,`document.querySelector('[data-market-action="add-favorite"]')?.click()||document.querySelector('[data-market-action="remove-favorite"]')?.click()`,`[...document.querySelectorAll('[data-market-action="interval"]')].find(b=>b.dataset.interval==='15m')?.click()`,`document.querySelector('[data-market-action="open-chart-settings"]')?.click()`,`document.querySelector('[data-market-action="close-chart-settings"]')?.click()`,`document.querySelector('[data-action="open-settings"]')?.click()`,`document.querySelector('[data-action="close-settings"]')?.click()`];
for(let i=0;i<steps.length;i++){const b=errors.length;await ev(steps[i]);await new Promise(r=>setTimeout(r,700));console.log(`STEP ${i+1}: ${errors.length===b?"ok":"FAIL "+errors[b].slice(0,140)}`);}
console.log("ERRORS:",errors.length);for(const e of errors.slice(0,6))console.log("  -",e.slice(0,200));
ws.close();if(errors.length)process.exitCode=1;
