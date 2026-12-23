'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),D=require('../assets/freehand-data.js');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=process.env.APP_URL||'http://127.0.0.1:8886/';
const source=fs.readFileSync('assets/freehand-app.js','utf8'),flag='const upperChestWriterBuildEnabled=false;';
assert.equal(source.split(flag).length,2,'exact inactive build flag only');
const active=source.replace(flag,'const upperChestWriterBuildEnabled=true;');
const arm=async p=>p.route('**/assets/freehand-app.js',route=>route.fulfill({body:active,contentType:'text/javascript'}));
const storage=p=>p.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}).load());
const idle=p=>p.waitForFunction(()=>!document.body.dataset.persisting&&!document.body.dataset.recordWrite);
const tap=async(p,x,y)=>{await p.bringToFront();const svg=p.locator('#tap-map');await svg.scrollIntoViewIfNeeded();const q=await svg.evaluate((g,xy)=>{const a=new DOMPoint(...xy).matrixTransform(g.getScreenCTM());return [a.x,a.y]},[x,y]);await p.touchscreen.tap(...q);await idle(p);};
const mark=async(p,key)=>p.locator('#tap-map .selected-mark[data-mark="'+key+'"]').evaluate(path=>{
 const svg=path.ownerSVGElement,body=svg.querySelector('#tap-body-clip path'),shape=svg.querySelector('[data-zone="'+path.dataset.mark+'"]'),len=path.getTotalLength(),a=path.getPointAtLength(0),b=path.getPointAtLength(len);
 return {angle:Math.atan2(Math.abs(b.y-a.y),Math.abs(b.x-a.x))*180/Math.PI,dx:b.x-a.x,dy:b.y-a.y,safe:Array.from({length:101},(_,i)=>path.getPointAtLength(len*i/100)).every(q=>body.isPointInFill(q)&&shape.isPointInFill(q))};
});
(async()=>{let count=0;for(const engine of [chromium,webkit]){const b=await engine.launch();try{
 for(const width of [320,375,390])for(const lang of ['zh','en']){
  const ctx=await b.newContext({viewport:{width,height:844},hasTouch:true,isMobile:true,acceptDownloads:true}),p=await ctx.newPage(),reader=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));reader.on('pageerror',e=>errors.push(e.message));
  await reader.goto(url+'?upperChestWriterBuildEnabled=true');assert.equal(await reader.locator('[data-zone*=":chest:upper"]').count(),0,'query cannot activate');
  await arm(p);await p.goto(url);if(lang==='en')await p.locator('#language').click();
  assert.equal(await p.locator('[data-zone*=":chest:upper"]').count(),2);
  const paths=await p.locator('#tap-map [data-zone*=":chest:"]').count();assert.equal(paths,8);
  assert.equal(await p.locator('#tap-map [data-zone="F:C:sternum:whole"]').count(),1);
  // Test a boundary: offer upper and existing chest, choose existing chest.
  await p.locator('#tap-map-zoom').click();await p.locator('[data-zoom-slice=chest]').click();await tap(p,260,368);assert.equal(await p.locator('#tap-candidates button').count(),2,JSON.stringify({draft:(await storage(p)).draft,feedback:await p.locator('#tap-feedback').innerText()}));
  await p.locator('#tap-candidates button').last().click();await idle(p);assert.equal((await storage(p)).draft.strokes[0].area.key,'F:R:chest:center');
  await p.locator('#clear').click();await idle(p);
  for(const [x,k] of [[264,'F:R:chest:upper'],[376,'F:L:chest:upper']]){
   await tap(p,x,355);assert.equal((await storage(p)).draft.strokes.at(-1).area.key,k);
   const m=await mark(p,k);assert(m.safe);assert(m.angle>28&&m.angle<32);assert(m.dy>0&&(k.startsWith('F:R:')?m.dx<0:m.dx>0));
  }
  assert((await storage(p)).draft.strokes.every(s=>s.pose==='reference-feet-v2'&&s.view==='F'));
  await reader.waitForFunction(()=>document.querySelector('#record').inert);
  assert.equal(await reader.locator('#import-file').evaluate(e=>e.disabled),true);
  const latest=await p.evaluate(k=>localStorage.getItem(k),D.VERSIONED_STORAGE_KEY);
  // Try a mutation via exact inactive reader codec: unchanged.
  assert.equal(await reader.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true}).saveDraft(FREEHAND_DATA.emptyDraft(),FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true}).load().writeSnapshot).error),D.UPPER_READER_ONLY_MESSAGE);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),D.VERSIONED_STORAGE_KEY),latest);
  for(let i=0;i<2;i++){
   await p.locator('#stroke-list [data-action=select]').nth(i).click();
   await p.locator('#severity').fill('4');await idle(p);await p.locator('#close-editor').click();
  }
  await p.locator('#save').click();await idle(p);await p.waitForFunction(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}).load().entries.length===1);
  await p.reload();await p.locator('[data-tab=history]').click();assert.equal(await p.locator('#history-list .area-paint').count(),2);
  const file=p.waitForEvent('download');await p.locator('#export-all').evaluate(e=>e.click());const backup=JSON.parse(fs.readFileSync(await(await file).path(),'utf8'));assert.equal(backup.drawEntries[0].strokes.length,2);
  assert.deepEqual(errors,[]);console.log('PASS',engine.name(),width,lang);count++;await ctx.close();
 }
 }finally{await b.close();}}
 console.log('upper active preflight',count,'/12');
})().catch(e=>{console.error(e);process.exit(1)});
