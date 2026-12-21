'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const target=new URL(process.env.APP_URL||'http://127.0.0.1:8770/');
// Writer CI also runs freehand checks using ?record=draw. This probe needs tap mode.
target.searchParams.delete('record');
const originals={
 F:'4a1e504a11f7ba356ebbd3affb1a869e9c7fc7d1b4c663a8323e5bb61ae54fe1',
 B:'3c7d49e843a466ab281df6da175b4598330c82ef9da716346fafe651bcdf79c1'
};
const fixtures={F:{axis:320,taps:[[181,353],[459,353]],ids:['F:R:deltoid:whole','F:L:deltoid:whole']},B:{axis:1143,taps:[[1009,350],[1277,350]],ids:['B:L:rearDelt:whole','B:R:rearDelt:whole']}};
async function run(page,view,f,theme,baseline,artifact){
 if(baseline){
  for(const file of ['assets/reference-pose-v2.js','assets/freehand-app.js','prototypes/area-tap.js']){
   await page.route('**/'+file,r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(baseline,file))}));
  }
 }
 await page.goto(target.href);
 assert(await page.locator('#area-record').isVisible(),'Tap recording controls must be visible');
 await page.evaluate(theme=>SORENESS_THEME.apply(theme),theme);
 await page.locator('#area-record [data-view='+view+']').click();
 await page.locator('#tap-map-zoom').click();
 await page.locator('#area-record [data-zoom-slice=neck]').click();
 const map=page.locator('#tap-map');
 const render=await map.evaluate((svg,[view,f])=>{
  const original=FREEHAND_ART.get(view,'reference-feet-v2').outline;
  const clip=svg.querySelector('clipPath path');
  const shown=svg.querySelector(':scope>path');
  function edge(outline,y,side){let lo=0,hi=200;while(hi-lo>0.001){const m=(hi+lo)/2;if(outline.isPointInFill(new DOMPoint(f.axis+side*m,y)))lo=m;else hi=m}return (lo+hi)/2;}
  function geometry(side){
   const originalEdge=Array.from({length:38},(_,i)=>edge(clip,365+i,side));
   const newEdge=Array.from({length:38},(_,i)=>edge(shown,365+i,side));
   const turn=xs=>Math.max(...xs.slice(2).map((x,i)=>Math.abs(x-2*xs[i+1]+xs[i])));
   const capShift=Array.from({length:27},(_,i)=>Math.abs(edge(shown,300+i,side)-edge(clip,300+i,side)));
   return {before:turn(originalEdge),after:turn(newEdge),deviation:Math.max(...newEdge.map((x,i)=>Math.abs(x-originalEdge[i]))),capDeviation:Math.max(...capShift),capEndpoints:Math.max(capShift[0],capShift.at(-1))};
  }
  return {original,clip:clip.getAttribute('d'),display:shown.getAttribute('d'),legacyUntouched:!FREEHAND_ART.get(view,'legacy').displayOutline&&!FREEHAND_ART.get(view).displayOutline,geom:[geometry(-1),geometry(1)]};
 },[view,f]);
 assert.equal(crypto.createHash('sha256').update(render.original).digest('hex'),originals[view]);
 assert.equal(render.clip,render.original);assert(render.legacyUntouched);
 if(!baseline){assert.notEqual(render.display,render.original);for(const p of render.geom){assert(p.after<p.before,JSON.stringify({view,p}));assert(p.deviation<4.0,JSON.stringify({view,p}));assert(p.capDeviation>0.4&&p.capDeviation<3.0,JSON.stringify({view,p}));assert(p.capEndpoints<0.5,JSON.stringify({view,p}));}}
 await map.scrollIntoViewIfNeeded();
 if(artifact)await map.screenshot({path:artifact});
 const markers=[];
 for(const [i,tap] of f.taps.entries()){
  const screen=await map.evaluate((el,xy)=>{const pt=new DOMPoint(...xy).matrixTransform(el.getScreenCTM());return[pt.x,pt.y]},tap);
  await page.touchscreen.tap(...screen);
  const mark=map.locator('.selected-mark').last();
  assert.equal(await mark.getAttribute('data-mark'),f.ids[i]);
  markers.push(await mark.getAttribute('d'));
 }
 await page.locator('#tap-map-zoom').press('Escape');
 await page.locator('[data-tab=history]').click();
 const summary=page.locator('#summary-current [data-summary-view='+view+']');
 assert.equal(await summary.locator('.outline').getAttribute('d'),render.display);
 assert.equal(await summary.locator('clipPath path').getAttribute('d'),render.original);
 return {markers,geom:render.geom};
}
(async()=>{const baseline=process.env.BASELINE_DIR,artifacts=process.env.ARTIFACT_DIR;let n=0;
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();try{
   for(const width of [320,375,390])for(const theme of ['light','dark'])for(const [view,f] of Object.entries(fixtures)){
    const opts={viewport:{width,height:844},hasTouch:true,isMobile:true};
    const artifact=(side)=>artifacts&&width===390&&theme==='light'?path.join(artifacts,[engine.name(),view,side].join('-')+'.png'):undefined;
    const after=await browser.newPage(opts);
    const actual=await run(after,view,f,theme,null,artifact('after')); await after.close();
    if(baseline){const before=await browser.newPage(opts);const original=await run(before,view,f,theme,baseline,artifact('before'));await before.close();assert.deepEqual(actual.markers,original.markers);}
    if(width===390&&theme==='light') console.log(engine.name(),view,JSON.stringify(actual.geom));
    ++n;
   }
  }finally{await browser.close();}
 }
 console.log('PASS',n,'browser / width / theme / view profiles; original hit/clip geometry preserved.');
})().catch(e=>{console.error(e);process.exitCode=1;});
