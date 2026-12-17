'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const {pathToFileURL}=require('node:url');const path=require('node:path');
const url=pathToFileURL(path.resolve(__dirname,'../prototypes/area-tap.html')).href;
(async()=>{for(const [engine,width,height] of [[chromium,412,915],[webkit,390,844]]){
 const browser=await engine.launch();try{
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});await page.goto(url);
 const svg=page.locator('#map'), mark=svg.locator('.selected-mark'), selected=page.locator('#selected');
 const tap=async(x,y)=>{
  await svg.scrollIntoViewIfNeeded();
  const q=await svg.evaluate((e,xy)=>{const p=new DOMPoint(...xy).matrixTransform(e.getScreenCTM());return [p.x,p.y];},[x,y]);await page.touchscreen.tap(...q);
 };
 const marks=()=>mark.evaluateAll(es=>es.map(x=>x.dataset.mark));
 const clear=()=>selected.locator('button.remove').click();
 const view=v=>page.locator('[data-view='+v+']').click();
 let arm=0,seams=0;
 for(const [v,axis,left,offset] of [['F',320,'R',0],['B',1143,'L',820]]){
  await view(v);
  for(const side of ['R','L'])for(const [id,x,y] of [['jElbow',v==='F'?150:154,484],['jWrist',74,649]]){
   const hx=x=>side===left?x+offset:2*axis-x-offset;let previous;
   for(const [dx,dy] of [[0,0],[-5,-5],[5,5]]){
    await tap(hx(x+dx),y+dy);const key=[v,side,id,'whole'].join(':');
    assert.deepEqual(await marks(),[key]);assert.equal(await page.locator('#candidates').isVisible(),false);
    const line=await mark.getAttribute('d');if(previous)assert.equal(line,previous);previous=line;
    await clear();arm++;
   }
  }
 }
 await page.setViewportSize({width:390,height:664});await view('F');
 for(const side of ['R','L'])for(const [x,y,word,id] of [[90,635,'手腕','jWrist'],[150,517,'手肘','jElbow']]){
  const hx=side==='R'?x:640-x;
  for(const [name,expected] of [[word,id],['前臂','forearmF']]){
   await tap(hx,y);const options=page.locator('#candidates button');
   assert.deepEqual(await marks(),[]);assert.equal(await options.count(),2,JSON.stringify({side,id,name}));
   await options.filter({hasText:name}).click();
   assert.equal((await marks())[0].split(':')[2],expected);await clear();seams++;
  }
 }
 await page.setViewportSize({width,height});await view('F');
 const getStorage=()=>page.evaluate(()=>JSON.stringify(localStorage));
 const initial=await getStorage();
 await tap(320,139);assert.deepEqual(await marks(),[]);
 assert.equal(await selected.locator('.remove').count(),1);
 await tap(320,389);assert.deepEqual(await marks(),['F:C:sternum:whole']);
 const line=await mark.getAttribute('d');
 await view('B');await tap(1143,326);assert.deepEqual(await marks(),['B:C:neckBase:whole']);
 assert.match(await selected.locator('summary').textContent(),/3/);
 await page.locator('#map-zoom').click();await page.locator('[data-zoom-slice=neck]').click();
 assert.deepEqual(await marks(),['B:C:neckBase:whole']);
 await svg.evaluate(svg=>{
  const p=new DOMPoint(1143,326).matrixTransform(svg.getScreenCTM());
  const points=[['pointerdown',901,true,0,0],['pointerdown',902,false,20,0],['pointerup',902,false,28,0],['pointerup',901,true,-5,0],['pointerdown',903,true,0,0],['pointermove',903,true,0,30],['pointerup',903,true,0,40]];
  for(const [type,pointerId,isPrimary,dx,dy] of points)svg.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerType:'touch',pointerId,isPrimary,clientX:p.x+dx,clientY:p.y+dy}));
 });
 assert.deepEqual(await marks(),['B:C:neckBase:whole']);
 await page.locator('#map-zoom').press('Escape');assert.deepEqual(await marks(),['B:C:neckBase:whole']);
 await selected.locator('summary').click();await selected.getByRole('button',{name:/移除.*頸肩正中/}).click();
 assert.deepEqual(await marks(),[]);assert.match(await selected.locator('summary').textContent(),/2/);
 await view('F');assert.deepEqual(await marks(),['F:C:sternum:whole']);assert.equal(await mark.getAttribute('d'),line);
 assert.equal(await selected.locator('.remove').count(),2);assert.equal(await getStorage(),initial);
 console.log(JSON.stringify({engine:engine.name(),directArm:arm,seamConfirmations:seams,multiAreaWorkflow:'pass'}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
