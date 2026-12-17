'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const build=d=>pathToFileURL(path.join(d,'prototypes/area-tap.html')).href;
(async()=>{for(const [e,width,height] of [[chromium,412,915],[webkit,390,844]]){
 const browser=await e.launch();try{
 let n=0,b=0; const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
 for(const side of ['R','L'])for(const zoom of [false,true]){
  const mirror=x=>side==='R'?x:640-x;
  const test=async dir=>{
   await page.goto(build(dir));
   if(zoom){await page.locator('#map-zoom').click();await page.locator('[data-zoom-slice="knee:'+side+'"]').click();}
   const svg=page.locator('#map'),mark=svg.locator('.selected-mark');
   const tap=async(x,y)=>{await svg.scrollIntoViewIfNeeded();const q=await svg.evaluate((el,xy)=>{const p=new DOMPoint(...xy).matrixTransform(el.getScreenCTM());return [p.x,p.y];},[mirror(x),y]);await page.touchscreen.tap(...q);};
   const clear=async()=>{const a=page.locator('#selected button.remove');if(await a.count())await a.click();};
   await tap(258,1006);assert.equal(await mark.getAttribute('data-mark'),'F:'+side+':jKnee:whole');const curve=await mark.getAttribute('d');await clear();
   if(dir!==root)return curve;
   for(const [x,y,id] of [[239,979,'kneeOuter'],[269,1043,'kneeBelow'],[269,1082,'shin'],[283,994,'kneeInner']]){
    await tap(x,y);assert.equal((await mark.getAttribute('data-mark')).split(':')[2],id);await clear();n++;
   }
   for(const [x,y,expected] of [[248.2,979,['kneeOuter','jKnee']],[268,1061,['kneeBelow','shin']]])for(const i of [0,1]){
    await tap(x,y);const choices=page.locator('#candidates button');
    assert.equal(await choices.count(),2,JSON.stringify({side,zoom,x,y}));assert.equal(await mark.count(),0);
    await choices.nth(i).click();assert.equal((await mark.getAttribute('data-mark')).split(':')[2],expected[i]);await clear();b++;
   }
   return curve;
  };
  const before=await test(process.env.BASELINE_DIR),after=await test(root);assert.equal(before,after,'center arc changed');
 }
 console.log(JSON.stringify({engine:e.name(),direct:n,seam:b,unchangedCenter:4}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
