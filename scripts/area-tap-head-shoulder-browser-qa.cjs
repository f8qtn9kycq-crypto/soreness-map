'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const URL=process.env.PROTOTYPE_URL||pathToFileURL(require('node:path').resolve(__dirname,'../prototypes/area-tap.html')).href;
const fixtures={
 F:{head:[320,139], neckBase:[320,325], neckSeam:[320,284], neck:['F:R:jNeck:whole',306,256], shoulder:[216,298], left:[424,298], edge:[320,215]},
 B:{head:[1143,142], neckBase:[1143,326], neckSeam:[1143,281], neck:['B:L:jNeck:whole',1125,251], shoulder:[1040,303], left:[1246,303], edge:[1143,195]}
};
(async()=>{
 for(const [engine,width,height] of [[chromium,412,915],[webkit,390,844]]){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
   await page.goto(URL);
   const svg=page.locator('#map'),zoom=page.locator('#map-zoom'),mark=svg.locator('.selected-mark');
   const tap=async(x,y)=>{
    await svg.scrollIntoViewIfNeeded();
    const t=await svg.evaluate((el,[x,y])=>{const p=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return [p.x,p.y];},[x,y]);
    await page.touchscreen.tap(...t);
   };
   const clear=async()=>{const c=page.locator('#selected button.remove');if(await c.count())await c.first().click();};
   const sizes=[];
   for(const [v,fixture] of Object.entries(fixtures)){
    await page.locator('[data-view='+v+']').click();
    for(const enlarged of [false,true]){
     if(enlarged){await zoom.click();await page.locator('[data-zoom-slice=neck]').click();}
     const points=[
      [v+':C:head:whole',...fixture.head],[v+':C:head:whole',...fixture.edge],[v+':C:neckBase:whole',...fixture.neckBase],[v+':C:neckBase:whole',...fixture.neckSeam],fixture.neck,
      [v+':'+(v==='F'?'R':'L')+':traps:whole',...fixture.shoulder],[v+':'+(v==='F'?'L':'R')+':traps:whole',...fixture.left]
     ];
     for(const [key,x,y] of points){
      await tap(x,y);
      const got=await mark.evaluateAll(es=>es.map(e=>e.dataset.mark));
      if(key.includes(':head:')){
       const region=svg.locator('[data-zone="'+key+'"]');
       assert.equal(await region.getAttribute('aria-selected'),'true');
       assert.equal(got.length,0,'head must not draw a mark');
       assert.match(await page.locator('#selected button.remove').textContent(),/頭部|head/i);
       await tap(x,y);
       assert.equal(await region.getAttribute('aria-selected'),'false');
       assert.equal(await mark.count(),0);
       continue;
      }
      if(got.length!==1||got[0]!==key)throw Error(JSON.stringify({engine:engine.name(),enlarged,key,x,y,got,status:await page.locator('#status').textContent()}));
      if(key.includes(':traps:')){
       const visual=await mark.evaluate((line,key)=>{
        const root=line.ownerSVGElement,shape=root.querySelector('[data-zone="'+key+'"]'),outline=root.querySelector(':scope > path'),m=line.getScreenCTM();
        const len=line.getTotalLength(),p0=line.getPointAtLength(0),p1=line.getPointAtLength(len);
        const pts=Array.from({length:33},(_,i)=>line.getPointAtLength(len*i/32));
        const chord=Math.hypot(p1.y-p0.y,p1.x-p0.x);
        const curve=Math.max(...pts.map(p=>Math.abs((p1.y-p0.y)*p.x-(p1.x-p0.x)*p.y+p1.x*p0.y-p1.y*p0.x)/chord));
        // The neck portion rises vertically: measure nearest 2D edge, not only upward.
        const inset=pts.map(p=>{let distance=0;for(;distance<24;distance++){if(Array.from({length:16},(_,i)=>new DOMPoint(p.x+Math.cos(i*Math.PI/8)*distance,p.y+Math.sin(i*Math.PI/8)*distance)).some(q=>!outline.isPointInFill(q)))break;}return distance;});
        return {curve, maxInset:Math.max(...inset),cssLength:len*Math.hypot(m.a,m.b),inside:pts.every(p=>shape.isPointInFill(p)&&outline.isPointInFill(p))};
       },key);
       assert(visual.curve>=1.5&&visual.maxInset<=12&&visual.cssLength>=21&&visual.inside,JSON.stringify({engine:engine.name(),key,enlarged,...visual}));
       sizes.push(+visual.cssLength.toFixed(1));
      }
      await clear();
     }
     if(enlarged)await zoom.press('Escape');
    }
   }
   console.log(JSON.stringify({engine:engine.name(),headCenterShoulder:28,curveCss:sizes}));
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});

