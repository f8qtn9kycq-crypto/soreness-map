'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=new URL(process.env.APP_URL||'http://127.0.0.1:8770/');url.search='';
const raw=page=>page.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY));
(async()=>{for(const engine of [chromium,webkit]){
 const browser=await engine.launch();try{
 for(const fixture of ['long-paths','dense-tiny-paths']){
 const page=await browser.newPage({viewport:{width:375,height:844},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url.href);
 const dense=fixture==='dense-tiny-paths';
 const seed=await page.evaluate(dense=>{
  const D=FREEHAND_DATA,store=D.createVersionedStore(localStorage,{allowV2Write:true});
  const pts=dense?[[.5,.3],[.5,.31]]:Array.from({length:11},(_,i)=>[(i%2?435:215)+50, (i%2?845:541)+40].map((x,j)=>x/(j?1538:734)));
  const entry=(i,pose,number)=>({id:'synthetic-entry-'+i,date:'2026-12-20',workout:'',strokes:Array.from({length:number},(_,j)=>({id:'synthetic-stroke-'+i+'-'+j,view:'F',artVersion:'surface-v1',pose,points:pts,width:.02,severity:4,part:null,note:''}))});
  const count=dense?100:45;
  const entries=Array.from({length:count},(_,i)=>entry(i,'reference-feet-v2',dense?1:i<30?2:1));
  entries.push(entry(count,'reference-feet-v1',1),entry(count+1,'reference-feet-v1',1));
  const draft={date:'2026-12-20',workout:'',strokes:[{...entries[0].strokes[0],id:'draft-1',points:[[(320+50)/734,(300+40)/1538],[(325+50)/734,(320+40)/1538]]}]};
  const backup=D.makeBackup([],entries,draft),r=store.importBackup(backup,store.load().writeSnapshot);if(!r.ok)throw Error(r.error);
  return backup;
 },dense);
 const before=await raw(page);await page.reload();await page.locator('[data-tab=history]').click();
 const checked=await page.evaluate(()=>{
  const host=document.querySelector('#history-list'),maps=[...host.querySelectorAll('svg.summary-map')],paths=maps.flatMap(m=>[...m.querySelectorAll('path.paint')]),revised=maps.filter(m=>m.querySelector('.outline').getAttribute('d')===FREEHAND_ART.get('F','reference-feet-v2').renderOutline||m.querySelector('.outline').getAttribute('d')===FREEHAND_ART.get('B','reference-feet-v2').renderOutline);
  const encoder=new TextEncoder();
  return {entries:host.querySelectorAll('article.entry').length,rows:[...host.querySelectorAll('article.entry > p')].length,mapOmitted:host.querySelectorAll('.waist-map-omitted,p.hint').length,drawn:paths.length,revisedBytes:revised.reduce((n,m)=>n+encoder.encode(m.outerHTML).length,0),draftMarks:document.querySelectorAll('#summary-current path.paint').length};
 });
 assert.equal(checked.entries,dense?102:47);assert.equal(checked.rows,dense?102:77);assert(checked.mapOmitted>0&&checked.drawn<(dense?102:77));assert(checked.revisedBytes<4*1024*1024,JSON.stringify(checked));assert.equal(checked.draftMarks,1);
 assert.equal(await raw(page),before);
 await page.locator('#backup-options').evaluate(e=>e.open=true);
 const dl=page.waitForEvent('download');await page.locator('#export-all').click();const download=await dl,parsed=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
 assert.deepEqual(parsed.drawEntries,seed.drawEntries);assert.deepEqual(parsed.drawDraft,seed.drawDraft);
 assert.deepEqual(errors,[]);console.log(engine.name(),fixture,JSON.stringify(checked),'raw/backup unchanged PASS');
 await page.close();
 }
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
