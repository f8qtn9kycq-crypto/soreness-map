'use strict';
const assert=require('node:assert/strict'),http=require('http'),fs=require('fs'),path=require('path');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const {execFileSync}=require('node:child_process');
const READER='4ec476203c90f16a44880b83da64f8009759613e';
const legacyCodec=execFileSync('git',['show','5fc8b9d97d6f2cffba02cd37759c22c31f4f7add:assets/freehand-data.js']);
const exactReader=Object.fromEntries(['assets/freehand-app.js','assets/freehand-data.js','prototypes/area-tap.js'].map(file=>[file,execFileSync('git',['show',READER+':'+file])]));
const server=http.createServer((req,res)=>{
 if(req.url==='/blank'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Navigation fixture</title>');return;}
 if(req.url==='/old-tab'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Exact old codec</title><script src="/legacy-codec.js"></script>');return;}
 if(req.url==='/legacy-codec.js'){res.setHeader('Content-Type','text/javascript');res.end(legacyCodec);return;}
 const f=path.join(process.cwd(),new URL(req.url,'http://localhost').pathname==='/'?'index.html':new URL(req.url,'http://localhost').pathname);
 try {res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':'text/html');res.end(fs.readFileSync(f));} catch{res.writeHead(404);res.end();}});
const app=fs.readFileSync('assets/freehand-app.js','utf8');
const flag=app.match(/^const writerBuildEnabled=(true|false);$/m);
assert(flag,'writer source must declare a build flag; no URL override');
const enabled=app.replace(flag[0],'const writerBuildEnabled=true;');
const pinReader=async p=>Promise.all(Object.entries(exactReader).map(([file,body])=>p.route('**/'+file,route=>route.fulfill({body,contentType:'text/javascript'}))));
const setup=async p=>{if(flag[1]==='false')await p.route('**/assets/freehand-app.js',route=>route.fulfill({body:enabled,contentType:'text/javascript'}));};
const load=p=>p.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true}).load());
const count=(p,n)=>p.waitForFunction(n=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true}).load().draft?.strokes?.length===n,n);
const select=async(p,x,y)=>{const svg=p.locator('#tap-map');await svg.scrollIntoViewIfNeeded();const q=await svg.evaluate((g,xy)=>{const a=new DOMPoint(...xy).matrixTransform(g.getScreenCTM());return [a.x,a.y]},[x,y]);await p.touchscreen.tap(...q);};
async function validateFirstCutover(browser,width,url){
 const c=await browser.newContext({viewport:{width,height:844},hasTouch:true,isMobile:true});
 try{
  const old=await c.newPage(),observer=await c.newPage(),silent=await c.newPage();
  await setup(observer);await setup(silent);
  // This stale page deliberately misses notifications: the locked compare must still stop it.
  await silent.addInitScript(()=>addEventListener('storage',e=>e.stopImmediatePropagation(),true));
  await old.goto(url+'/old-tab');
  const draft=name=>({date:'2026-12-20',workout:name,strokes:[]});
  const oldSave=value=>old.evaluate(value=>FREEHAND_DATA.createStore(localStorage).saveDraft(value),value);
  assert((await oldSave(draft('legacy first observation'))).ok);
  await observer.goto(url);await silent.goto(url);
  const stale=(await load(silent)).writeSnapshot;
  assert.notEqual(stale,null);
  assert((await oldSave(draft('later legacy change'))).ok);
  await observer.waitForFunction(()=>document.querySelector('#record').inert);
  assert.match(await observer.locator('#storage-warning').innerText(),/另一個分頁/);
  assert.equal(await silent.locator('#record').evaluate(e=>e.inert),false);
  await silent.locator('#area-record [data-view=B]').click();
  await select(silent,1040,298);
  await silent.waitForFunction(()=>document.querySelector('#record').inert);
  assert.match(await silent.locator('#storage-warning').innerText(),/另一個分頁/);
  assert.equal(await silent.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY)),null);
  const rawBefore=await old.evaluate(()=>Object.values(FREEHAND_DATA.KEYS).map(k=>localStorage.getItem(k)));
  assert.equal((await load(silent)).draft.workout,'later legacy change');
  assert.notEqual((await load(silent)).writeSnapshot,stale);
  // A new tab observing the unmodified newer legacy state can safely cut over.
  const fresh=await c.newPage();await setup(fresh);await fresh.goto(url);
  await fresh.locator('#area-record [data-view=B]').click();
  await select(fresh,1040,298);await count(fresh,1);
  const saved=await load(fresh);
  assert.equal(saved.draft.workout,'later legacy change');
  assert.equal(saved.draft.strokes[0].pose,'reference-feet-v2');
  assert.notEqual(await fresh.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY)),null);
  assert.deepEqual(await old.evaluate(()=>Object.values(FREEHAND_DATA.KEYS).map(k=>localStorage.getItem(k))),rawBefore);
 }finally{await c.close();}
}
async function validateShoulderUI(browser,width,url){
 const p=await browser.newPage({viewport:{width,height:844},hasTouch:true,isMobile:true});
 try{
  await setup(p);await p.goto(url);
  const g=p.locator('#tap-map');
  for(const [view,axis,screenLeft,screenRight] of [['F',320,'R','L'],['B',1143,'L','R']]){
   await p.locator('#area-record [data-view='+view+']').click();
   for(const zoom of [false,true]){
    if(zoom){
     await p.locator('#tap-map-zoom').click();
     await p.locator('[data-zoom-slice=neck]').click();
    }
    assert(await g.evaluate((g,view)=>{
      const actual=g.querySelector(':scope > path').getAttribute('d'),clipped=g.querySelector('#tap-body-clip path').getAttribute('d');
      const original=REFERENCE_POSE_V2[view],art=FREEHAND_ART.get(view,'reference-feet-v2');
      return clipped===original.outline&&art.outline===original.outline&&actual===(art.renderOutline||original.displayOutline||original.outline);
    },view));
    for(const [x,y,key] of [[axis-104,316,screenLeft+':traps:outer'],[axis+23,246,screenRight+':jNeck:outer'],[axis,145,'C:head:whole']]){
     await select(p,x,y);await count(p,1);
     const item=(await load(p)).draft.strokes[0];
     assert.equal(item.area.key,view+':'+key,JSON.stringify({width,view,zoom,x,y}));
     assert.equal(item.pose,'reference-feet-v2');
     const marks=g.locator('.selected-mark');
     if(key.includes(':head:'))assert.equal(await marks.count(),0);
     else assert(await marks.first().evaluate(mark=>{
      const outer=mark.ownerSVGElement.querySelector(':scope > path'),n=mark.getTotalLength();
      return Array.from({length:21},(_,i)=>mark.getPointAtLength(n*i/20)).every(pt=>outer.isPointInFill(pt));
     }));
     await p.locator('#clear').click();await count(p,0);
    }
    if(zoom)await p.locator('#tap-map-zoom').click();
   }
  }
 }finally{await p.close();}
}
(async()=>{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url='http://127.0.0.1:'+server.address().port;
try{for(const engine of [chromium,webkit]){
 const browser=await engine.launch(engine===chromium?{ignoreDefaultArgs:['--disable-back-forward-cache']}:{});try{for(const width of [320,390,412]){
  const ctx=await browser.newContext({viewport:{width,height:844},hasTouch:true,isMobile:true,acceptDownloads:true});
  const writer=await ctx.newPage(),stale=await ctx.newPage(),reader=await ctx.newPage(),errors=[];
  for(const p of [writer,stale,reader])p.on('pageerror',error=>errors.push(error.message));
  await setup(writer);await setup(stale);await pinReader(reader);
  await reader.goto(url);await reader.locator('#area-record [data-view=B]').click();
  assert.equal(await reader.locator('#tap-map').getAttribute('viewBox'),'756 0 774 1448');
  await select(reader,1040,298);await count(reader,1);
  await reader.locator('[data-action=select]').first().click();
  await reader.locator('#severity').fill('3');await reader.locator('#close-editor').click();
  await reader.locator('#save').click();
  await reader.waitForFunction(()=>FREEHAND_DATA.createVersionedStore(localStorage).load().entries.length===1);
  const old=(await load(reader)).entries[0];
  assert.equal(old.strokes[0].pose,'reference-feet-v1');
  await writer.goto(url);await stale.goto(url);
  await writer.locator('#area-record [data-view=B]').click();
  assert.equal(await writer.locator('#tap-map').getAttribute('viewBox'),'756 0 774 1538');
  await select(writer,1040,298);await count(writer,1);
  await select(writer,1120,246);await count(writer,2);
  const rec=(await load(writer)).draft.strokes;
  assert(rec.every(s=>s.pose==='reference-feet-v2'));
  assert.deepEqual(rec.map(s=>s.area.key),['B:L:traps:outer','B:L:jNeck:outer']);
  const paths=await writer.locator('#tap-map .selected-mark').evaluateAll(xs=>xs.map(mark=>{
     const svg=mark.ownerSVGElement,outer=svg.querySelector(':scope > path'), len=mark.getTotalLength();
     return Array.from({length:21},(_,i)=>mark.getPointAtLength(len*i/20)).every(p=>outer.isPointInFill(p));
  }));
  assert.deepEqual(paths,[true,true]);
  await stale.waitForFunction(()=>document.querySelector('#record').inert);
  assert.match(await stale.locator('#storage-warning').innerText(),/另一個分頁/);
  assert.equal((await load(writer)).draft.strokes.length,2);
  for(const item of await writer.locator('[data-action=select]').all()){
   await item.click();await writer.locator('#severity').fill('4');await writer.locator('#close-editor').click();
  }
  // An actual exception from the storage adapter must not lose the rated draft.
  const beforeFailure=await writer.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY));
  await writer.evaluate(()=>{
   const real=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){
    if(key===FREEHAND_DATA.VERSIONED_STORAGE_KEY)throw new DOMException('Synthetic quota failure','QuotaExceededError');
    return real.call(this,key,value);
   };
   window.restoreStorageForTest=()=>{Storage.prototype.setItem=real;delete window.restoreStorageForTest;};
  });
  await writer.locator('#save').click();
  await writer.waitForFunction(()=>document.querySelector('#status').textContent.includes('尚未儲存'));
  assert.equal(await writer.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY)),beforeFailure);
  const failed=await load(writer);
  assert.equal(failed.entries.length,1);
  assert.equal(failed.draft.strokes.length,2);
  assert(failed.draft.strokes.every(s=>s.pose==='reference-feet-v2'&&s.severity===4));
  await writer.locator('[data-tab=history]').click();
  await writer.locator('#backup-options').evaluate(e=>{e.open=true;});
  await writer.locator('#more-backup-title').click();
  const [draftDownload]=await Promise.all([writer.waitForEvent('download'),writer.locator('#export-draft').click()]);
  const preserved=JSON.parse(fs.readFileSync(await draftDownload.path(),'utf8'));
  assert.deepEqual(preserved.drawDraft,failed.draft);
  await writer.evaluate(()=>window.restoreStorageForTest());
  await writer.locator('[data-tab=record]').click();
  await writer.locator('#save').click();
  await writer.waitForFunction(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true}).load().entries.length===2);
  const saved=(await load(writer)).entries;
  assert.deepEqual(saved.find(e=>e.id===old.id),old);
  assert(saved.some(e=>e.strokes.every(s=>s.pose==='reference-feet-v2')));
  await writer.locator('[data-tab=history]').click();
  await writer.locator('#backup-options').evaluate(e=>{e.open=true;});
  const backupEvent=writer.waitForEvent('download');
  await writer.locator('#export-all').click();
  const backup=await backupEvent;
  const copy=JSON.parse(fs.readFileSync(await backup.path(),'utf8'));
  assert.equal(copy.v,3);assert.deepEqual(copy.drawEntries,saved);
  const restoredContext=await browser.newContext({viewport:{width,height:844}}),restored=await restoredContext.newPage();
  try{
   await setup(restored);await restored.goto(url);
   await restored.locator('[data-tab=history]').click();
   await restored.locator('#backup-options').evaluate(e=>{e.open=true;});
   await restored.locator('#import-file').setInputFiles({name:'synthetic-both-poses.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(copy))});
   await restored.waitForFunction(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true}).load().entries.length===2);
   assert.deepEqual((await load(restored)).entries,saved);
  }finally{await restoredContext.close();}
  await writer.reload();assert.deepEqual((await load(writer)).entries,saved);
  await reader.reload();
  assert.equal(await reader.locator('#record').evaluate(x=>x.inert),true);
  assert.deepEqual(await reader.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load().entries),saved);
  // A partially loaded artwork script must not enable writing or draw marks on a wrong contour.
  const incomplete=await ctx.newPage();
  incomplete.on('pageerror',error=>errors.push(error.message));
  await setup(incomplete);
  await incomplete.route('**/assets/reference-pose-v2.js',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync('assets/reference-pose-v2.js','utf8')+'\ndelete window.REFERENCE_POSE_V2.B;'}));
  await incomplete.goto(url);
  assert(await incomplete.locator('#record').evaluate(el=>el.inert));
  assert.match(await incomplete.locator('#storage-warning').innerText(),/未載入|unavailable/);
  await incomplete.locator('[data-tab=history]').click();
  // The newer v2 record may initially be expanded (including equal dates).
  // Open the known v1 entry explicitly to test its independent fallback map.
  const oldHistoryMap=incomplete.locator('[data-action=history-map][data-value="'+old.id+'"]');
  if(await oldHistoryMap.getAttribute('aria-expanded')!=='true')await oldHistoryMap.click();
  assert.equal(await oldHistoryMap.getAttribute('aria-expanded'),'true');
  assert.equal(await incomplete.locator('#hist-maps-'+old.id+' svg[data-summary-view=B] .area-paint').count(),1);
  assert.equal(await incomplete.locator('article.entry svg[data-summary-view=B] .area-paint').count(),1);
  const v2Note=await incomplete.locator('article.entry').allTextContents();
  assert(v2Note.some(note=>note.includes('肩')||note.includes('頸')));
  assert.deepEqual(await incomplete.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load().entries),saved);
  let persistedNavigation=null;
  if(width===390){
   const navContext=await browser.newContext({viewport:{width,height:844},hasTouch:true,isMobile:true});
   try{
    const fresh=await navContext.newPage(),nav=await navContext.newPage(),cached=await navContext.newPage();
    await setup(fresh);await setup(nav);await setup(cached);
    // Deterministically exercise the page-resume handler even when the engine declines BFCache.
    await cached.addInitScript(()=>addEventListener('storage',e=>e.stopImmediatePropagation(),true));
    await cached.goto(url);
    await nav.addInitScript(()=>addEventListener('pageshow',e=>{window.persistedNavigation=e.persisted;}));
    await fresh.goto(url);await nav.goto(url);await nav.goto(url+'/blank');
    await fresh.locator('#area-record [data-view=B]').click();await select(fresh,1040,298);await count(fresh,1);
    const stable=await fresh.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY));
    assert.equal(await cached.locator('#record').evaluate(e=>e.inert),false);
    await cached.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    assert(await cached.locator('#record').evaluate(e=>e.inert));
    assert.match(await cached.locator('#storage-warning').innerText(),/另一個分頁/);
    assert.equal(await cached.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY)),stable);
    for(let trip=0;trip<2;trip++){
     await nav.goBack();await nav.waitForFunction(()=>typeof window.persistedNavigation==='boolean');
     const persisted=await nav.evaluate(()=>window.persistedNavigation);
     persistedNavigation=(persistedNavigation??0)+(persisted?1:0);
     if(persisted&&trip===0)assert(await nav.locator('#record').evaluate(e=>e.inert));
     assert.equal(await nav.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY)),stable);
     if(trip===0)await nav.goForward();
    }
   }finally{await navContext.close();}
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',engine.name(),width,'v1/partial-art fallback, dual writer tabs, v2 clipping, quota failure/export/retry, mixed backup/restore and reader rollback; actual bfcache hits:',persistedNavigation);
  await ctx.close();
  await validateShoulderUI(browser,width,url);
  console.log('PASS native F/B shoulder, neck, head and shared clipping · full/zoom',engine.name(),width);
  if(width===390){await validateFirstCutover(browser,width,url);console.log('PASS old-to-v3 first-cutover stale lock/UI rejection and normal fresh cutover',engine.name(),width);}
 }}finally{await browser.close();}
}}finally{await new Promise(ok=>server.close(ok));}})().catch(e=>{console.error(e);process.exitCode=1;});
