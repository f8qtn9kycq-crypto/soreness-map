'use strict';
// Disposable browser contexts against the real recording entry. No user storage.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const storageIdle=require('./qa-storage-idle.cjs');
// The writer CI shares a draw-entry URL with the freehand tests. This
// suite exercises the default area-entry, matching area-record-browser-qa.
const target=new URL(process.env.APP_URL||'http://127.0.0.1:8794/');
target.search='';
const base=target.href;
const widthHeights=[[320,640],[375,780],[390,844]];
const zones=[['outer',228],['center',258],['inner',286]];
const optionalBaseline=process.env.CHEST_BASELINE_JS;
const output=process.env.CHEST_SCREENSHOTS;
const draft=async p=>{await storageIdle(p);return p.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load().draft);};
const tap=async(p,x,y)=>{
 await p.locator('#tap-map').scrollIntoViewIfNeeded();
 const xy=await p.locator('#tap-map').evaluate((s,xy)=>{const d=new DOMPoint(...xy).matrixTransform(s.getScreenCTM());return [d.x,d.y]},[x,y]);await p.touchscreen.tap(...xy);
};
async function checkMark(p,key){
 const m=p.locator('#tap-map [data-mark="'+key+'"]');
 assert.equal(await m.count(),1);
 const geometry=await m.evaluate(el=>{
  const map=el.ownerSVGElement,z=map.querySelector('[data-zone="'+el.dataset.mark+'"]'),outline=map.querySelector(':scope > path');
  const L=el.getTotalLength(),start=el.getPointAtLength(0),end=el.getPointAtLength(L),scale=Math.hypot(el.getScreenCTM().a,el.getScreenCTM().b);
  const style=getComputedStyle(el),width=parseFloat(style.strokeWidth)*scale;
  return {angle:Math.atan2(Math.abs(end.y-start.y),Math.abs(end.x-start.x))*180/Math.PI,dx:end.x-start.x,dy:end.y-start.y,length:L*scale,width,stroke:style.stroke,cap:style.strokeLinecap,
   contained:Array.from({length:201},(_,i)=>el.getPointAtLength(i*L/200)).every(pt=>z.isPointInFill(pt)&&outline.isPointInFill(pt))};
 });
 assert.equal(geometry.stroke,'rgb(216, 98, 98)');assert.equal(geometry.cap,'round');assert(geometry.contained);
 // The line centerline remains longer than the rendered stroke thickness at the minimum width, so it does not become a circular dot.
 assert(geometry.length>geometry.width,JSON.stringify({key,geometry}));
 assert(key.endsWith(':outer')?geometry.angle>=65&&geometry.angle<=75:geometry.angle>=30&&geometry.angle<=42,JSON.stringify({key,geometry}));
 // Cues are mirrored in the front view: the stored centerline runs
 // outward/downward on both sides. This asserts geometry, not pain direction.
 assert(geometry.dy>0&&(key.startsWith('F:R:')?geometry.dx<0:geometry.dx>0),JSON.stringify({key,geometry}));
 return geometry;
}
async function countRedComponents(p,png){
 const data='data:image/png;base64,'+png.toString('base64');
 return p.evaluate(async data=>{
   const image=new Image();image.src=data;await image.decode();
   const cv=document.createElement('canvas');cv.width=image.width;cv.height=image.height;const ctx=cv.getContext('2d');ctx.drawImage(image,0,0);
   const {data:pixels}=ctx.getImageData(0,0,cv.width,cv.height),n=cv.width*cv.height,mask=new Uint8Array(n);let count=0;
   // Match the existing solid coral core; ignore antialiasing and other artwork shades.
   for(let i=0;i<n;i++)if(Math.abs(pixels[4*i]-216)<=3&&Math.abs(pixels[4*i+1]-98)<=3&&Math.abs(pixels[4*i+2]-98)<=3)mask[i]=1;
   for(let i=0;i<n;i++)if(mask[i]){
     const queue=[i];mask[i]=0;for(let j=0;j<queue.length;j++){
       const a=queue[j],x=a%cv.width;
       for(const b of [x>0?a-1:-1,x<cv.width-1?a+1:-1,a-cv.width,a+cv.width]){
        if(b>=0&&b<n&&mask[b]){mask[b]=0;queue.push(b);}
       }
     }
     if(queue.length>=4)count++;
   }
   return count;
 },data);
}
(async()=>{
 let passes=0;
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();try{
   for(const [width,height] of widthHeights)for(const theme of ['light','dark']){
    const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});try{
     const page=await ctx.newPage();
     if(optionalBaseline){
      await ctx.route('**/prototypes/area-tap.js',r=>r.fulfill({status:200,contentType:'application/javascript',body:fs.readFileSync(optionalBaseline)}));
      await page.goto(base);await tap(page,258,391);const before=await draft(page);
      assert.equal(before.strokes[0].area.key,'F:R:chest:center');
      const oldPath=await page.locator('#tap-map .selected-mark').getAttribute('d');
      await ctx.unroute('**/prototypes/area-tap.js');await page.reload();
      assert.deepEqual(await draft(page),before);assert.equal(await page.locator('#tap-map .selected-mark').getAttribute('d'),oldPath);
      await page.locator('#clear').click();
     }else await page.goto(base);
     await page.evaluate(theme=>SORENESS_THEME.apply(theme),theme);
     const metrics=[];
     for(const side of ['R','L'])for(const [zone,x] of zones){
      await tap(page,side==='R'?x:640-x,391);
      const key=['F',side,'chest',zone].join(':');
      assert.equal((await draft(page)).strokes.at(-1).area.key,key);
      assert.equal(await page.locator('#tap-candidates').isVisible(),false);
      metrics.push({key,...await checkMark(page,key)});
     }
     const d=await draft(page);assert.equal(d.strokes.length,6);
     const svg=page.locator('#tap-map'),full=await svg.screenshot(output?{path:output+'/'+engine.name()+'-'+width+'-'+theme+'-full.png'}:{});
     const components=await countRedComponents(page,full);
     assert.equal(components,6,JSON.stringify({engine:engine.name(),width,theme,components}));
     await page.locator('#tap-map-zoom').click();await page.locator('[data-zoom-slice=chest]').click();
     for(const stroke of d.strokes)await checkMark(page,stroke.area.key);
     const zoom=await svg.screenshot(output?{path:output+'/'+engine.name()+'-'+width+'-'+theme+'-zoom.png'}:{});
     assert.equal(await countRedComponents(page,zoom),6);
     assert.deepEqual(await draft(page),d);await page.reload();assert.deepEqual(await draft(page),d);
     await page.locator('#clear').click();
     await tap(page,304,389);assert.equal((await draft(page)).strokes.length,0);
     assert.equal(await page.locator('#tap-candidates button').count(),2);
     passes++;console.log('PASS',engine.name(),width,theme,JSON.stringify(metrics));
    }finally{await ctx.close()}
   }
  }finally{await browser.close()}
 }
 console.log('ALL PASS',passes);
})().catch(e=>{console.error(e);process.exitCode=1});
