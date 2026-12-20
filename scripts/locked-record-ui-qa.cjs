'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=new URL('/',process.env.APP_URL||'http://127.0.0.1:8770/').href;
const savedEntries=page=>page.evaluate(()=>FREEHAND_DATA.createLockedVersionedStore(localStorage,navigator.locks).load().entries);
async function tap(page,x,y){
 const map=page.locator('#tap-map');await map.scrollIntoViewIfNeeded();
 const [sx,sy]=await map.evaluate((svg,xy)=>{const q=new DOMPoint(...xy).matrixTransform(svg.getScreenCTM());return [q.x,q.y];},[x,y]);
 await page.mouse.click(sx,sy);
}
const idle=page=>page.waitForFunction(()=>!document.body.dataset.persisting);
(async()=>{for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  const a=await ctx.newPage(),b=await ctx.newPage(),holder=await ctx.newPage();
  await a.goto(url);await b.goto(url);await holder.goto(url);
  await tap(a,216,298);await idle(a);
  await a.locator('[data-action=select]').first().click();
  await a.locator('#severity').press('Home');await idle(a);
  await a.locator('#close-editor').click();
  await holder.evaluate(()=>new Promise(ready=>{
   void navigator.locks.request(FREEHAND_DATA.STORAGE_LOCK_NAME,()=>new Promise(release=>{window.releaseStorage=release;ready();}));
  }));
  await a.locator('#save').click();
  await a.waitForFunction(()=>document.querySelector('#record').inert);
  assert.equal((await savedEntries(a)).length,0,'record cannot report saved while the lock is held');
  await tap(b,424,298);
  await b.waitForFunction(()=>document.body.dataset.persisting==='true');
  assert.equal((await savedEntries(b)).length,0);
  await holder.evaluate(()=>window.releaseStorage());
  await a.locator('#history-list article').first().waitFor({state:'visible'});
  await idle(b);
  const final=await b.evaluate(()=>FREEHAND_DATA.createLockedVersionedStore(localStorage,navigator.locks).load());
  assert.equal(final.entries.length,1,'queued autosave cannot erase another tab’s committed history');
  assert.equal(final.entries[0].strokes[0].severity,0);
  assert.equal(final.draft.strokes.length,1);
  assert.notEqual(final.draft.strokes[0].area.key,final.entries[0].strokes[0].area.key);
  const fallback=await browser.newContext({viewport:{width:390,height:844}});
  await fallback.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}));
  const unavailable=await fallback.newPage();await unavailable.goto(url);await tap(unavailable,216,298);await idle(unavailable);
  assert.equal(await unavailable.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY)),null);
  assert.equal(await unavailable.locator('[data-action=select]').count(),1,'unsaved selection remains available for draft export');
  assert.match(await unavailable.locator('#status').textContent(),/未能|無法|暫停|尚未/);
  console.log('PASS',engine.name(),'saved history survives queued second-tab autosave; no lock means no write or discarded in-memory draft');
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
