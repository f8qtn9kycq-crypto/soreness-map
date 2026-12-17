'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=process.env.PROTOTYPE_URL||pathToFileURL(require('node:path').resolve(__dirname,'../prototypes/area-tap.html')).href;
const models=[[chromium,412,915],[webkit,390,844]];
const jitter=[[0,0],[-4,0],[4,0],[0,-4],[0,4],[-3,-3],[3,-3],[-3,3],[3,3]];
const sides=['L','R'];
function expanded(v, rows){
  const axis=v==='F'?320:1143,screenLeft=v==='F'?'R':'L';
  return rows.flatMap(([zoom,id,x,y,zone='whole'])=>sides.map(side=>[
    zoom.replace('{side}',side),[v,side,id,zone].join(':'),side===screenLeft?x:2*axis-x,y
  ]));
}
const scenarios={
 F:[['chest','F:C:sternum:whole',320,389],
  ['neck','F:L:scm:whole',327,302],['neck','F:R:scm:whole',313,303],
  ['neck','F:L:jNeck:whole',329,265],['neck','F:R:jNeck:whole',306,256],...expanded('F',[
  ['neck','traps',216,298],['neck','jShoulder',184,324],['chest','chest',259,385,'center'],
  ['chest','chest',286,385,'inner'],['ankle:{side}','ankleOuter',262,1323],['ankle:{side}','ankleInner',291,1323],
  ['ankle:{side}','jAnkle',276,1322]
 ])],
 B:[['neck','B:L:jNeck:whole',1125,251],['neck','B:R:jNeck:whole',1155,263],...expanded('B',[
  ['neck','traps',1040,303],['neck','rearDelt',1013,352],['back','rhomboid',1117,384],
  ['back','gaohuang',1118,445],['back','rotator',1085,444],['heel:{side}','jAnkle',1092,1323],['heel:{side}','achilles',1105,1291]
 ])]
};
(async()=>{
 const results=[];
 for(const [engine,width,height] of models){
  const b=await engine.launch();
  try{
   const ctx=await b.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:3});
   const page=await ctx.newPage();
   await page.goto(url);
   const map=page.locator('#map'), zoom=page.locator('#map-zoom'), marks=map.locator('.selected-mark');
   let checked=0, centers=0, fullCenters=0;
   const misses=[];
   let firstSelection=null;
   const initial=await page.evaluate(()=>JSON.stringify(localStorage));
   for(const [view,fixtures] of Object.entries(scenarios)){
    await page.locator('[data-view='+view+']').click();
    async function touch(x,y){
     await map.scrollIntoViewIfNeeded();
     const pt=await map.evaluate((el,[x,y])=>{
      const p=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return [p.x,p.y];
     },[x,y]);
     return pt;
    }
    for(const [slice,key,x,y] of fixtures){
     if(await zoom.getAttribute('aria-controls')==='map')await zoom.click();
     const candidate=map.locator('[data-zone="'+key+'"]');
     assert.equal(await candidate.count(),1,key+' unique hit region');
     const [fullX,fullY]=await touch(x,y);
     await page.touchscreen.tap(fullX,fullY);
     const full=await marks.evaluateAll(es=>es.map(e=>e.dataset.mark));
     if(full.length===1&&full[0]===key)fullCenters++;
     else misses.push({key,full:true,actual:full,choices:await page.locator('#candidates').isVisible()});
     if(full.length)await page.locator('#selected button.remove').click();

     await zoom.click();
     const option=page.locator('[data-zoom-slice="'+slice+'"]');
     assert.ok((await option.boundingBox()).height>=44);
     await option.click();
     assert.equal(await zoom.evaluate(el=>el===document.activeElement),true);
     for(const [dx,dy] of jitter){
      const [sx,sy]=await touch(x,y);
      await page.touchscreen.tap(sx+dx,sy+dy);
      const keys=await marks.evaluateAll(es=>es.map(e=>e.dataset.mark));
      if(keys.length===1&&keys[0]===key){
       checked++;
       if(!dx&&!dy){
        centers++;
        assert(await marks.first().evaluate((line,key)=>{
         const p=line.ownerSVGElement.querySelector('[data-zone="'+key+'"]');
         const l=line.getTotalLength();
         return l>8&&Array.from({length:13},(_,i)=>line.getPointAtLength(l*i/12)).every(pt=>p.isPointInFill(pt));
        },key),key+' line remains inside the region');
       }
      }else misses.push({key,dx,dy,actual:keys,choices:await page.locator('#candidates').isVisible()});
      if(keys.length)await page.locator('#selected button.remove').click();
     }
    }
   }
   if(await zoom.getAttribute('aria-controls')==='map')await zoom.click();
   await page.locator('[data-view=F]').click();
   await page.locator('#alternative summary').click();
   const picker=page.locator('#picker');
   assert.match(await picker.locator('option[value="F:C:sternum:whole"]').textContent(),/胸骨/);
   await picker.selectOption('F:C:sternum:whole');
   firstSelection=await marks.getAttribute('data-mark');
   await zoom.press('Enter');
   await page.locator('[data-zoom-slice=chest]').press('Enter');
   await zoom.press('Escape');
   assert.equal(await marks.getAttribute('data-mark'),firstSelection);
   await page.locator('#language').click();
   assert.match(await picker.locator('option[value="F:C:sternum:whole"]').textContent(),/sternum/);
   await page.locator('[data-view=B]').click();
   assert.match(await picker.locator('option[value="B:L:gaohuang:whole"]').textContent(),/inner shoulder blade/);
   assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),initial);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   results.push({engine:engine.name(),width,height,checked,centers,fullCenters,misses,storageUnchanged:true,focusAndSelectionKept:true});
  } finally {await b.close();}
 }
 console.log(JSON.stringify(results,null,2));
 const total=scenarios.F.length+scenarios.B.length;
 for(const r of results){
  assert.equal(r.fullCenters,total,'clear full-body taps: '+r.engine);
  assert.equal(r.centers,total,'zoom center taps: '+r.engine);
  assert.equal(r.checked,total*jitter.length,'zoom center/jitter taps: '+r.engine);
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
