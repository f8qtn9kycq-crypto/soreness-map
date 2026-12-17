'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const path=require('node:path');
const target=pathToFileURL(path.resolve(__dirname,'../prototypes/area-tap.html')).href;
const old=process.env.BASELINE_DIR&&pathToFileURL(path.join(process.env.BASELINE_DIR,'prototypes/area-tap.html')).href;
const fixtures={
 F:{axis:320,id:'deltoid',tap:[181,353],seam:[184,338.6],side:'R',other:'L'},
 B:{axis:1143,id:'rearDelt',tap:[1009,350],seam:[1005,338],side:'L',other:'R'}
};
async function run(page,url,seamTest){
 await page.goto(url);const svg=page.locator('#map'), mark=svg.locator('.selected-mark');
 const tap=async(x,y)=>{await svg.scrollIntoViewIfNeeded(); const q=await svg.evaluate((el,xy)=>{const p=new DOMPoint(...xy).matrixTransform(el.getScreenCTM());return [p.x,p.y];},[x,y]);await page.touchscreen.tap(...q);};
 const lengths=[];let seams=0;
 for(const [view,f] of Object.entries(fixtures)){
  await page.locator('[data-view='+view+']').click();
  for(const zoom of [false,true]){
   if(zoom){await page.locator('#map-zoom').click();await page.locator('[data-zoom-slice=neck]').click();}
   for(const [mirror,side] of [[false,f.side],[true,f.other]]){
    const x=v=>mirror?2*f.axis-v:v;
    const key=[view,side,f.id,'whole'].join(':');
    await tap(x(f.tap[0]),f.tap[1]);
    assert.equal(await mark.count(),1,`${key}, zoom=${zoom}`);
    assert.equal(await mark.getAttribute('data-mark'),key);
    const facts=await mark.evaluate((line,key)=>{
     const g=line.ownerSVGElement,area=g.querySelector('[data-zone="'+key+'"]'),outline=g.querySelector(':scope > path'),m=line.getScreenCTM();
     const len=line.getTotalLength();
     const points=Array.from({length:81},(_,i)=>line.getPointAtLength(i*len/80));
     return {css:len*Math.hypot(m.a,m.b),inside:points.every(p=>area.isPointInFill(p)&&outline.isPointInFill(p))};
    },key);
    assert(facts.inside,key+' line escaped its region');
    lengths.push(+facts.css.toFixed(2));
    await page.locator('#selected button.remove').click();
    if(seamTest){
     await tap(x(f.seam[0]),f.seam[1]);
     const choices=page.locator('#candidates button');
     assert.equal(await choices.count(),2,`${key}, zoom=${zoom}, seam`);
     assert.equal(await mark.count(),0);
     await choices.last().click();
     assert.equal(await mark.getAttribute('data-mark'),key);
     await page.locator('#selected button.remove').click();
     seams++;
    }
   }
   if(zoom)await page.locator('#map-zoom').press('Escape');
  }
 }
 return {lengths,seams};
}
(async()=>{for(const [e,width,height] of [[chromium,412,915],[webkit,390,844]]){
 const b=await e.launch();try{const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
 const before=old?await run(p,old,false):null;
 const after=await run(p,target,true);
 if(before)assert(after.lengths.every((n,i)=>n>before.lengths[i]),JSON.stringify({before,after}));
 console.log(JSON.stringify({engine:e.name(),before,after}));
 }finally{await b.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
