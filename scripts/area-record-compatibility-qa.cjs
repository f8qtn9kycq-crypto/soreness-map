'use strict';
const assert=require('node:assert/strict');const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=new URL(process.env.APP_URL||'http://127.0.0.1:8783/');url.search='';
(async()=>{for(const engine of [chromium,webkit]){const b=await engine.launch();try{
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});await p.goto(url.href);
 const tap=async(x,y)=>{const g=p.locator('#tap-map');await g.scrollIntoViewIfNeeded();const xy=await g.evaluate((s,xy)=>{const q=new DOMPoint(...xy).matrixTransform(s.getScreenCTM());return[q.x,q.y]},[x,y]);await p.touchscreen.tap(...xy);};
 await p.locator('#area-record [data-view=B]').click();await tap(1065,700);let back=await p.evaluate(()=>FREEHAND_DATA.createStore(localStorage).load().draft.strokes[0]);assert.equal(back.view,'B');assert(back.location,'back landmark inference must use back outline, even when the hidden drawing canvas is front');assert.equal(back.location.side,'L');await p.locator('#clear').click();await p.locator('#area-record [data-view=F]').click();
 await tap(258,391);const sample=await p.evaluate(()=>FREEHAND_DATA.createStore(localStorage).load().draft.strokes[0]);
 await p.locator('#clear').click();await tap(304,389);await p.locator('#tap-candidates button').first().focus();await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),'tap-map-zoom','candidate keyboard focus returns to a visible control');
 await p.evaluate(s=>{const first={...s,id:'a',severity:8},second={...s,id:'b',severity:4},free={...s,id:'free',points:[[.38,.5],[.38,.55]],severity:0},leg={...s,id:'old-leg',view:'RI',points:[[.5,.5],[.5,.6]],severity:2};delete free.area;delete leg.area;FREEHAND_DATA.createStore(localStorage).saveDraft({date:'2026-12-20',workout:'舊草稿',strokes:[first,free,second,leg]});localStorage.setItem('bodymap.draft',JSON.stringify({example:'keep original'}));},sample);
 await p.reload();const raw=await p.evaluate(()=>localStorage.getItem('bodymap.draw.draft.v2'));const old=await p.evaluate(()=>localStorage.getItem('bodymap.draft'));
 await p.setViewportSize({width:844,height:390});assert.equal(await p.evaluate(()=>localStorage.getItem('bodymap.draw.draft.v2')),raw);await p.setViewportSize({width:390,height:844});
 assert.equal(await p.locator('#tap-map .selected-mark').count(),2);assert.equal(await p.locator('#tap-map .recorded-freehand').count(),2);
 for(const view of ['B','F','B','F'])await p.locator('#area-record [data-view='+view+']').click();assert.equal(await p.locator('#tap-map .recorded-freehand').count(),2);assert.equal(await p.locator('#tap-map .selected-mark').count(),2);
 if(engine===chromium){
  const svg=p.locator('#tap-map');await svg.scrollIntoViewIfNeeded();const box=await svg.boundingBox(),x=box.x+box.width/2,y=box.y+box.height*.65,scroll=await p.evaluate(()=>scrollY),cdp=await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y}]});
  for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x,y:y-i*14}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(150);
  assert.notEqual(await p.evaluate(()=>scrollY),scroll,'native one-finger area gesture scrolls the page');assert.equal(await p.evaluate(()=>localStorage.getItem('bodymap.draw.draft.v2')),raw,'scroll never selects');await cdp.detach();
 }
 await tap(258,391);assert.equal(await p.locator('#editor').isVisible(),true,'duplicate area opens one observation for editing');assert.match(await p.locator('#editor-title').innerText(),/4\/10/);assert.equal(await p.evaluate(()=>localStorage.getItem('bodymap.draw.draft.v2')),raw,'no silent batch removal');
 await p.locator('#remove').click();let d=await p.evaluate(()=>FREEHAND_DATA.createStore(localStorage).load().draft);assert.deepEqual(d.strokes.map(s=>s.id),['a','free','old-leg']);await p.locator('#area-undo button').click();assert.equal(await p.evaluate(()=>localStorage.getItem('bodymap.draw.draft.v2')),raw);
 // Draft quota failure keeps the in-memory mark and exposes the existing backup recovery.
 await p.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='bodymap.draw.draft.v2')throw Error('quota test');return set.call(this,k,v)};});await tap(286,391);assert.match(await p.locator('#status').innerText(),/尚未寫入/);assert.equal(await p.locator('#stroke-list .stroke-row').count(),5);assert.equal(await p.evaluate(()=>localStorage.getItem('bodymap.draw.draft.v2')),raw);assert.equal(await p.evaluate(()=>localStorage.getItem('bodymap.draft')),old);
 await p.locator('[data-tab=history]').click();await p.locator('#backup-options').evaluate(e=>e.open=true);await p.locator('#backup-options details').evaluate(e=>e.open=true);const dl=p.waitForEvent('download');await p.locator('#export-draft').click();await dl;
 // Corrupt data remains byte-for-byte; entering the tap flow cannot overwrite it.
 const damaged=await b.newPage({viewport:{width:390,height:844},hasTouch:true});await damaged.goto(url.href);await damaged.evaluate(()=>localStorage.setItem('bodymap.draw.draft.v2','{"broken":'));await damaged.reload();assert.match(await damaged.locator('#storage-warning').innerText(),/禁止覆寫/);await damaged.locator('#tap-alternative').evaluate(e=>e.open=true);await damaged.selectOption('#tap-picker','F:C:neckBase:whole');assert.equal(await damaged.evaluate(()=>localStorage.getItem('bodymap.draw.draft.v2')),'{"broken":');
 console.log('PASS',engine.name(),'same-area independent scores; one-at-a-time removal/undo; F/B freehand + old leg display; draft failure recovery; damaged storage unchanged');
 }finally{await b.close();}}})().catch(e=>{console.error(e);process.exitCode=1});
