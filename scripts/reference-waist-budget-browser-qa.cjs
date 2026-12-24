'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=new URL(process.env.APP_URL||'http://127.0.0.1:8770/');url.search='';
const raw=page=>page.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY));
const fixtures=['long-paths','dense-tiny-paths','three-back-strokes','outside-waist-arm','one-complex-entry'];
async function sameDayHistory(browser){
 const page=await browser.newPage({viewport:{width:375,height:844},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));const drawUrl=new URL(url.href);drawUrl.searchParams.set('record','draw');await page.goto(drawUrl.href);
 const storageIdle=require('./qa-storage-idle.cjs');
 const open=page.locator('#history-list [data-action=history-map][aria-expanded=true]');
 const ids=()=>page.locator('#history-list [data-action=history-map]').evaluateAll(controls=>controls.map(c=>c.dataset.value));
 async function save(date,y){
  await page.locator('[data-tab=record]').click();
  await page.locator('#entry-options-title').evaluate(e=>e.parentElement.open=true);
  await page.locator('#date').fill(date);await storageIdle(page);
  await page.locator('#point-alternative').evaluate(e=>e.open=true);
  await page.locator('#point-x').fill('62');await page.locator('#point-y').fill(String(y));
  await page.locator('#add-point').click();
  if(await page.locator('#editor').isVisible())await page.locator('#close-editor').click();
  await storageIdle(page);
  await page.locator('#save').click();await storageIdle(page);
  await page.waitForFunction(()=>!document.querySelector('#history').hidden);
  assert.equal(await open.count(),1);return open.getAttribute('data-value');
 }
 const first=await save('2026-12-20',55);
 const second=await save('2026-12-20',56);
 assert.notEqual(first,second);assert.deepEqual(await ids(),[first,second],'stable list order remains unchanged for same-date saves');
 const rawBefore=await raw(page);
 await page.reload();await page.locator('[data-tab=history]').click();
 assert.equal(await open.getAttribute('data-value'),second,'reload expands the last saved record on the latest date');
 await page.locator('#history-list [data-action=history-map]').first().click();
 assert.equal(await open.getAttribute('data-value'),first,'older same-day map is independently selectable');
 assert.equal(await page.locator('#history-list svg.summary-map').count(),2);
 assert.equal(await raw(page),rawBefore,'view selection does not mutate records');
 const backdated=await save('2026-12-19',57);
 assert(![first,second].includes(backdated),'an explicitly saved backdated record opens immediately');
 const beforeReload=await raw(page);await page.reload();await page.locator('[data-tab=history]').click();
 assert.equal(await open.getAttribute('data-value'),second,'maximum date takes precedence over save order');
 assert.deepEqual(await ids(),[first,second,backdated],'text rows retain their original date-sort and stable tie order');
 assert.equal(await raw(page),beforeReload);
 await page.locator('#backup-options').evaluate(e=>e.open=true);
 const dl=page.waitForEvent('download');await page.locator('#export-all').click();
 const parsed=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));
 assert.deepEqual(parsed.drawEntries.map(e=>e.id),[first,second,backdated]);
 assert.deepEqual(errors,[]);await page.close();
}
(async()=>{for(const engine of [chromium,webkit]){
 const browser=await engine.launch();try{
 await sameDayHistory(browser);console.log(engine.name(),'two same-day UI saves/reload, older select and backdated max-date order, raw/backup PASS');
 for(const fixture of fixtures){
 const page=await browser.newPage({viewport:{width:375,height:844},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url.href);
 const seed=await page.evaluate(fixture=>{
  const D=FREEHAND_DATA,store=D.createVersionedStore(localStorage,{allowV2Write:true});
  const view=fixture==='three-back-strokes'?'B':'F',box=FREEHAND_ART.get(view,'reference-feet-v2').box;
  const pts=fixture==='outside-waist-arm'?Array.from({length:600},(_,i)=>[(205-box[0]+Math.sin(i)*3)/box[2],(400-box[1]+i/40)/box[3]]):['dense-tiny-paths','three-back-strokes'].includes(fixture)?[[.5,.3],[.5,.31]]:Array.from({length:11},(_,i)=>[(i%2?435:215)+50, (i%2?845:541)+40].map((x,j)=>x/(j?1538:734)));
  const entry=(i,pose,number)=>({id:'synthetic-entry-'+i,date:'2026-12-20',workout:'',strokes:Array.from({length:number},(_,j)=>({id:'synthetic-stroke-'+i+'-'+j,view,artVersion:'surface-v1',pose,points:pts,width:.02,severity:4,part:null,note:''}))});
  const count={'long-paths':45,'dense-tiny-paths':100,'three-back-strokes':60,'outside-waist-arm':20,'one-complex-entry':1}[fixture];
  const entries=Array.from({length:count},(_,i)=>entry(i,'reference-feet-v2',fixture==='one-complex-entry'?100:['three-back-strokes','outside-waist-arm'].includes(fixture)?3:fixture==='long-paths'&&i<30?2:1));
  if(['dense-tiny-paths','long-paths'].includes(fixture))entries.push(entry(count,'reference-feet-v1',1),entry(count+1,'reference-feet-v1',1));
  const draft={date:'2026-12-20',workout:'',strokes:[{...entries[0].strokes[0],id:'draft-1',points:[[.5,.2],[.51,.21]]}]};
  const backup=D.makeBackup([],entries,draft),r=store.importBackup(backup,store.load().writeSnapshot);if(!r.ok)throw Error(r.error);
  return backup;
 },fixture);
 const before=await raw(page);await page.reload();await page.locator('[data-tab=history]').click();
 const initial=await page.evaluate(()=>{
  const host=document.querySelector('#history-list'),maps=[...host.querySelectorAll('svg.summary-map')],paths=maps.flatMap(m=>[...m.querySelectorAll('path.paint')]);
  return {entries:host.querySelectorAll('article.entry').length,rows:[...host.querySelectorAll('article.entry > p')].length,mapPairs:host.querySelectorAll('article.entry:has(svg.summary-map)').length,drawn:paths.length,bytes:maps.reduce((n,m)=>n+new TextEncoder().encode(m.outerHTML).length,0),notices:[...host.querySelectorAll('.summary-surface p.hint')].map(e=>e.textContent),draftMarks:document.querySelectorAll('#summary-current path.paint').length};
 });
 assert.equal(initial.entries,seed.drawEntries.length);assert.equal(initial.rows,seed.drawEntries.reduce((n,e)=>n+e.strokes.length,0));assert.equal(initial.draftMarks,1);
 assert.equal(initial.mapPairs,1);
 // Imported entries have equal dates, so their final stored order determines
 // the initial expansion without changing the existing stable text list order.
 const controls=page.locator('#history-list [data-action=history-map]');
 const n=seed.drawEntries.length,first=controls.first(),last=controls.last();
 assert.equal(await controls.count(),n);assert.equal(await last.getAttribute('aria-expanded'),'true');
 if(n>1){await first.click();assert.equal(await first.getAttribute('aria-expanded'),'true');assert.equal(await last.getAttribute('aria-expanded'),'false');}
 await first.focus();await first.press('Enter');assert.equal(await first.getAttribute('aria-expanded'),'false');
 assert.equal(await page.locator('#history-list svg.summary-map').count(),0);
 await first.press('Enter');assert.equal(await first.getAttribute('aria-expanded'),'true');
 await page.locator('#language').click();assert.match(await first.innerText(),/Hide body map/);
 assert.equal(await first.getAttribute('aria-expanded'),'true');
 // Inspect every retained entry in the native engine; each entry gets a fresh
 // bounded pair, all normal marks remain visible, and no deferred map is mistaken for omission.
 const all=await page.evaluate(()=>{
  const host=document.querySelector('#history-list'),controls=[...host.querySelectorAll('[data-action=history-map]')],results=[];
  for(const control of controls){
   if(control.getAttribute('aria-expanded')!=='true')control.click();
   const body=document.getElementById(control.getAttribute('aria-controls')),maps=[...body.querySelectorAll('svg.summary-map')],marks=maps.flatMap(m=>[...m.querySelectorAll('path.paint')].map(p=>p.dataset.renderId));
   results.push({id:control.dataset.value,mapViews:maps.map(m=>m.dataset.summaryView),marks,notices:[...body.querySelectorAll('.summary-surface p.hint')].map(e=>e.textContent),mounted:host.querySelectorAll('svg.summary-map').length,bytes:maps.reduce((n,m)=>n+new TextEncoder().encode(m.outerHTML).length,0)});
  }
  return results;
 });
 for(const r of all){
  const e=seed.drawEntries.find(e=>e.id===r.id);assert(e);assert(r.mounted<=2);assert(r.bytes<4*1024*1024);
  if(fixture==='one-complex-entry'){
   assert(r.marks.length<e.strokes.length);assert(r.notices.length);assert(r.notices.every(n=>/^(Front|Back) (map: some marks are omitted|body map could not be displayed).*list and backup remain complete/i.test(n)),JSON.stringify(r.notices));
  }else {
   assert.deepEqual(r.mapViews,['F','B']);assert.deepEqual(r.marks,e.strokes.map(s=>s.id));assert.deepEqual(r.notices,[]);
  }
 }
 assert.equal(await raw(page),before);
 await page.locator('#backup-options').evaluate(e=>e.open=true);
 const dl=page.waitForEvent('download');await page.locator('#export-all').click();const download=await dl,parsed=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
 assert.deepEqual(parsed.drawEntries,seed.drawEntries);assert.deepEqual(parsed.drawDraft,seed.drawDraft);
 assert.deepEqual(errors,[]);console.log(engine.name(),fixture,JSON.stringify({entries:n,checked:all.length,drawn:all.reduce((sum,r)=>sum+r.marks.length,0),notices:all.flatMap(r=>r.notices),maxBytes:Math.max(...all.map(r=>r.bytes)),rawBackup:'unchanged'}),'PASS');
 await page.close();
 }
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
