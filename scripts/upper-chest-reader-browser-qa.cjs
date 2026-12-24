'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright'),D=require('../assets/freehand-data.js');
const url=process.env.APP_URL||'http://127.0.0.1:8884/';
const base={date:'2026-12-23',workout:'local fixture'},s={id:'fixture',view:'F',artVersion:'surface-v1',points:[[.4,.23],[.42,.24]],width:.013,severity:4,part:null,note:'fixture',pose:'reference-feet-v2'};
const local={...base,strokes:[s]},remote={...base,workout:'remote fixture',strokes:[{...s,area:{key:'F:R:chest:upper',label:['右上胸','Right upper chest']}}]},entry={...remote,id:'remote-entry'},newer={...local,date:'2026-12-24',id:'newer-entry'};
function fixture(d,e){const store=new Map(),inner=D.createStore({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)});for(const item of e||[])assert(inner.saveEntry(item).ok);assert(inner.saveDraft(d).ok);return JSON.stringify({v:3,legacy:[null,null],active:[D.KEYS.entries,D.KEYS.draft].map(k=>store.get(k)??null)});}
const localRaw=fixture(local),remoteRaw=fixture(remote,[entry,newer]),key=D.VERSIONED_STORAGE_KEY;
async function getDownload(p,selector){const result=p.waitForEvent('download');await p.locator(selector).evaluate(e=>e.click());return JSON.parse(fs.readFileSync(await (await result).path(),'utf8'));}
(async()=>{let count=0;for(const engine of [chromium,webkit]){const b=await engine.launch();try{
 for(const width of [320,375,390])for(const mode of ['queued','direct']){
  const ctx=await b.newContext({viewport:{width,height:844},hasTouch:true,isMobile:true,acceptDownloads:true});
  await ctx.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);
    // Synthetic missed storage notification; exercises synchronous guard, not user data.
    addEventListener('storage',e=>e.stopImmediatePropagation(),true);
  },{key,raw:localRaw});
  const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);
  const other=await ctx.newPage();await other.goto(url);assert.equal(await page.locator('#record').evaluate(e=>e.inert),false);
  await page.evaluate(lock=>{navigator.locks.request(lock,()=>new Promise(resolve=>{window.grant=resolve;}));},D.STORAGE_LOCK_NAME);
  await page.waitForFunction(()=>typeof window.grant==='function');
  await page.locator('#entry-options-title').evaluate(e=>e.parentElement.open=true);
  await page.locator('#workout').fill('unsaved exact local');
  await page.waitForFunction(()=>document.body.dataset.persisting==='true');
  await other.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key,raw:remoteRaw});
  if(mode==='queued'){
    await page.evaluate(()=>window.grant());await page.waitForFunction(()=>!document.body.dataset.persisting);
    await page.locator('#v2-draft-recovery').waitFor();
  }else{
    const file=await getDownload(page,'#export-draft');assert.equal(file.drawDraft.workout,'unsaved exact local');
    await page.evaluate(()=>window.grant());await page.waitForFunction(()=>!document.body.dataset.persisting);
  }
  assert.equal(await page.locator('#record').evaluate(e=>e.inert),true);
  assert.equal(await page.locator('#import-file').evaluate(e=>e.disabled),true);
  // Across #44's prepared repaint, an imported upper cue is read-only paint,
  // never a selectable region or a duplicated regular area mark.
  assert.equal(await page.locator('#tap-map .recorded-freehand[data-render-id="fixture"]').count(),1);
  assert.equal(await page.locator('#tap-map .selected-mark[data-mark="F:R:chest:upper"]').count(),0);

  await page.locator('[data-tab=history]').click();
  assert.match(await page.locator('#history-list').innerText(),/右上胸|Right upper chest/);
  assert.equal(await page.locator('[data-action=delete-entry]').count(),0);
  const controls=page.locator('#history-list [data-action=history-map]');
  assert.equal(await controls.count(),2);
  assert.equal(await page.locator('#history-list [data-action=history-map][aria-expanded=true]').getAttribute('data-value'),'newer-entry');
  await page.locator('[data-action=history-map][data-value=remote-entry]').tap();
  assert.equal(await page.locator('#history-list [data-action=history-map][aria-expanded=true]').getAttribute('data-value'),'remote-entry');
  assert.equal(await page.locator('#history-list svg.summary-map').count(),2);
  assert.equal(await page.locator('#hist-maps-remote-entry .paint[data-render-id="fixture"]').count(),1);
  assert.equal(await page.locator('#hist-maps-remote-entry [data-summary-stroke]').count(),0);
  assert.equal(await page.locator('#hist-maps-newer-entry svg').count(),0);
  await page.locator('[data-action=history-map][data-value=newer-entry]').tap();
  assert.equal(await page.locator('#hist-maps-remote-entry svg').count(),0);
  assert.equal(await page.locator('#hist-maps-newer-entry .paint').count(),1);
  assert.equal(await page.locator('#history-list svg.summary-map').count(),2);
  const before=await page.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});dispatchEvent(e);return e.defaultPrevented;});assert.equal(before,true);
  const whole=await getDownload(page,'#export-all');assert.equal(whole.drawDraft.workout,'remote fixture');assert.deepEqual(whole.drawEntries.find(e=>e.id===entry.id),entry);assert.deepEqual(whole.drawEntries.find(e=>e.id===newer.id),newer);
  const raw=await getDownload(page,'#export-upper-raw-recovery');assert.equal(raw.values[key],remoteRaw);
  const still=await page.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});dispatchEvent(e);return e.defaultPrevented;});assert.equal(still,true);
  const draft=await getDownload(page,'#export-v2-draft-recovery');assert.equal(draft.drawDraft.workout,'unsaved exact local');
  const after=await page.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});dispatchEvent(e);return e.defaultPrevented;});assert.equal(after,false);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),remoteRaw);assert.deepEqual(errors,[]);
  console.log('PASS',engine.name(),width,mode);count++;await ctx.close();
 }
 }finally{await b.close();}}
 console.log('upper reader native',count,'/12');
})().catch(e=>{console.error(e);process.exit(1)});
