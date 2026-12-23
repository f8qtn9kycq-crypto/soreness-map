'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=new URL(process.env.APP_URL||'http://127.0.0.1:8771/');url.search='';
const raw=page=>page.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY));
const geometry=page=>page.evaluate(()=>{
 const root=document.querySelector('#tap-map');
 return {paint:[...root.querySelectorAll('.recorded-freehand')].map(p=>p.dataset.renderId),marks:[...root.querySelectorAll('.selected-mark')].map(p=>p.dataset.mark),omitted:!document.querySelector('#tap-waist-omitted')?.hidden&&!!document.querySelector('#tap-waist-omitted')};
});
(async()=>{for(const engine of [chromium,webkit]){
 const browser=await engine.launch();try{
 for(const mixed of [false,true]){
  const page=await browser.newPage({viewport:{width:375,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url.href);
  const seed=await page.evaluate(mixed=>{
   const D=FREEHAND_DATA,store=D.createVersionedStore(localStorage,{allowV2Write:true});
   const pts=Array.from({length:11},(_,i)=>[(i%2?435:215)+50,(i%2?845:541)+40].map((x,j)=>x/(j?1538:734)));
   const base={view:'F',artVersion:'surface-v1',pose:'reference-feet-v2',points:pts,width:.02,severity:4,part:null,note:''};
   const strokes=Array.from({length:mixed?44:20},(_,i)=>({...base,id:'repaint-'+i}));
   strokes.push({...base,id:'back-one',view:'B',points:[[.49,.34],[.5,.35]]});
   if(mixed)for(const [i,key] of ['F:R:hipSide:whole','F:L:hipSide:whole','F:R:abs:whole','F:L:abs:whole','F:R:obliques:whole','F:L:obliques:whole','F:R:quads:whole','F:L:quads:whole'].entries())strokes.push({...base,id:'area-'+i,area:{key,label:[key,key]}});
   const draft={date:'2026-12-20',workout:'',strokes},expected={};
   // Independently establish the correct result of ONE fresh shared budget,
   // including area marks before paint and no consumption from the other view.
   for(const view of ['F','B']){
    const a=FREEHAND_ART.get(view,'reference-feet-v2'),W=REFERENCE_WAIST,budget=W.budget(),marks=[],paint=[];
    for(const s of [...strokes.filter(s=>s.area),...strokes.filter(s=>!s.area)]){if(s.view!==view)continue;const points=s.points.map(p=>[a.box[0]+p[0]*a.box[2],a.box[1]+p[1]*a.box[3]]);
     if(W.pointsPath(a.waist,points,budget)!==null)(s.area?marks:paint).push(s.area?s.area.key:s.id);
    }
    expected[view]={paint,marks,omitted:paint.length+marks.length<strokes.filter(s=>s.view===view).length,budget};
   }
   const backup=D.makeBackup([],[],draft),r=store.importBackup(backup,store.load().writeSnapshot);if(!r.ok)throw Error(r.error);
   return {backup,expected};
  },mixed);
  const before=await raw(page);await page.reload();
  if(!mixed)assert.equal(seed.expected.F.paint.length,20);
  if(mixed){assert(seed.expected.F.omitted,'combined fixture must genuinely hit the shared cap');assert.equal(seed.expected.F.marks.length,8,'area marks retain priority');assert.equal(seed.expected.F.paint.length,36);assert.equal(seed.expected.F.budget.probes,96000,'fixture must reach the unchanged shared probe cap');}
  else assert.equal(seed.expected.F.omitted,false);
  const counts=[];
  for(let i=0;i<5;i++)for(const view of ['F','B']){
   await page.locator('#area-record [data-view='+view+']').click();
   const actual=await geometry(page),{budget,...expected}=seed.expected[view];
   assert.deepEqual(actual,expected,JSON.stringify({engine:engine.name(),mixed,i,view,actual,expected,budget}));
   counts.push({view,marks:actual.marks.length,paint:actual.paint.length,omitted:actual.omitted});
   assert.equal(await page.locator('#stroke-list .stroke-row').count(),seed.backup.drawDraft.strokes.length);
   assert.equal(await raw(page),before,'view changes cannot write the draft');
  }
  await page.locator('[data-tab=history]').click();await page.locator('#backup-options').evaluate(e=>e.open=true);
  const dl=page.waitForEvent('download');await page.locator('#export-all').click();const download=await dl,parsed=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.deepEqual(parsed.drawDraft,seed.backup.drawDraft);assert.deepEqual(parsed.drawEntries,seed.backup.drawEntries);assert.equal(await raw(page),before);
  assert.deepEqual(errors,[]);console.log('PASS',engine.name(),mixed?'combined area/freehand shared cap':'ordinary repeated view',JSON.stringify({counts,expectedBudget:seed.expected.F.budget}),'raw/list/backup unchanged');await page.close();
 }
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
