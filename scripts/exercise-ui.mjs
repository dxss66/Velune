import fs from "node:fs";
import WebSocket from "ws";
const targets = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const t = targets.find(x => x.type === "page" && x.url.includes("index.html"));
if (!t) throw new Error("no renderer");
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0; const pending = new Map(); const errors = [];
const send = (m,p={}) => new Promise(r=>{const n=++id;pending.set(n,r);ws.send(JSON.stringify({id:n,method:m,params:p}));});
ws.on("message",d=>{const m=JSON.parse(String(d));if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);return;}
 if(m.method==="Runtime.exceptionThrown")errors.push(String(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text));});
const ev=async e=>{const r=await send("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true});if(r.result?.exceptionDetails)errors.push("eval: "+(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text));return r.result?.result?.value;};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
await new Promise(r=>ws.on("open",r));
await send("Runtime.enable");await send("Page.enable");await send("Page.reload",{ignoreCache:true});await wait(12000);
const clickAll = async (selector, pause=250) => {
  const n = await ev(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
  for (let i=0;i<n;i++){ await ev(`document.querySelectorAll(${JSON.stringify(selector)})[${i}]?.click()`); await wait(pause); }
  return n;
};
console.log("drawing actions:", await ev(`JSON.stringify([...new Set([...document.querySelectorAll('[data-drawing-action]')].map(e=>e.dataset.drawingAction))])`));
console.log("chart tabs:", await ev(`JSON.stringify([...document.querySelectorAll('[data-market-action="chart-settings-tab"]')].map(e=>e.dataset.chartSettingsTab))`));
// settings
await ev(`document.querySelector('[data-action="open-settings"]')?.click()`); await wait(600);
await clickAll('[data-settings-theme]', 350);
await clickAll('[data-settings-font-size]', 250);
await clickAll('[data-settings-tab]', 400);
await ev(`document.querySelector('[data-action="close-settings"]')?.click()`); await wait(500);
// chart settings tabs
await ev(`document.querySelector('[data-market-action="open-chart-settings"]')?.click()`); await wait(500);
for (const tab of ["general","scales","series","drawings","events","templates","appearance","data","about"]) {
  await ev(`document.querySelector('[data-market-action="chart-settings-tab"][data-chart-settings-tab="${tab}"]')?.click()`); await wait(350);
}
await clickAll('[data-market-action="chart-settings-tab"]', 300);
await ev(`document.querySelector('[data-market-action="close-chart-settings"]')?.click()`); await wait(400);
// indicators
await ev(`document.querySelector('[data-market-action="toggle-indicator-editor"]')?.click()`); await wait(400);
await clickAll('[data-market-action="main-indicator"]', 250);
await clickAll('[data-market-action="indicator"]', 250);
await ev(`document.querySelector('[data-market-action="close-indicator-editor"]')?.click()`); await wait(400);
// periods
await clickAll('[data-market-action="interval"]', 350);
await ev(`document.querySelector('[data-market-action="toggle-more-periods"]')?.click()`); await wait(400);
await clickAll('[data-market-action="period-unit"]', 200);
await ev(`document.querySelector('[data-market-action="add-period"]')?.click()`); await wait(300);
await ev(`document.querySelector('[data-market-action="close-more-periods"]')?.click()`); await wait(300);
// split layouts
await ev(`document.querySelector('[data-market-action="open-split-layouts"]')?.click()`); await wait(400);
await clickAll('[data-market-action="select-split-layout"]', 350);
await ev(`document.body.click()`); await wait(300);
// symbol picker + categories + search
await ev(`document.querySelector('[data-market-action="toggle-symbols"]')?.click()`); await wait(500);
await clickAll('[data-market-category]', 350);
const search = await ev(`!!document.querySelector('[data-market-search]')`);
if (search) { await ev(`(()=>{const i=document.querySelector('[data-market-search]');i.value='ETH';i.dispatchEvent(new Event('input',{bubbles:true}));})()`); await wait(800); }
await ev(`document.querySelector('[data-market-list] [data-market-id]')?.click()`); await wait(800);
await ev(`document.querySelector('[data-market-action="toggle-symbols"]')?.click()`); await wait(400);
// drawing tools
await clickAll('[data-drawing-action]', 120);
await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`); await wait(300);
// panel toggles
await clickAll('[data-action="toggle-left-panel"]', 300);
await clickAll('[data-action="toggle-right-panel"]', 300);
await wait(1000);
console.log("STATE:", await ev(`JSON.stringify({chart:!!document.querySelector('[data-market-chart]'),canvases:document.querySelectorAll('canvas').length,favs:document.querySelectorAll('[data-market-favorite-sort-item]').length,settings:document.querySelectorAll('[data-action="open-settings"]').length})`));
console.log("ERRORS:", errors.length); for (const e of errors.slice(0,10)) console.log("  -", e.slice(0,180));
const get = await ev(`JSON.stringify(window.__lget||{})`);
const set = await ev(`JSON.stringify(window.__lset||{})`);
if (get) fs.writeFileSync("C:\\Users\\SAYLESS\\AppData\\Local\\Temp\\opencode\\l-accessed.json", get);
if (set) fs.writeFileSync("C:\\Users\\SAYLESS\\AppData\\Local\\Temp\\opencode\\l-written.json", set);
console.log("access fields", get ? Object.keys(JSON.parse(get)).length : 0, "write fields", set ? Object.keys(JSON.parse(set)).length : 0);
ws.close();
