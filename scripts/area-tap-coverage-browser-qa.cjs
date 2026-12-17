'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=process.env.PROTOTYPE_URL||pathToFileURL(require('node:path').resolve(__dirname,'../prototypes/area-tap.html')).href;
const models=[[chromium,412,915],[webkit,390,844]];
function key3(k){return k?.split(':').slice(0,4).join(':');}
const boundaries=[
 ['F',[[300,390],[303,390],[304,390],[306,390],[334,390],[336,390],[338,390],[341,390]],['chest','sternum']],
 ['F',[[265,1320],[269,1320],[272,1320],[281,1320],[284,1320],[292,1320]],['jAnkle','ankleOuter','ankleInner','shin','jFoot']],
 ['B',[[1117,412],[1117,418],[1117,419],[1117,425],[1129,442],[1136,442],[1142,442]],['rhomboid','gaohuang','jThoracic','rotator']],
 ['B',[[1095,1284],[1102,1295],[1095,1305],[1092,1316],[1092,1325]],['achilles','jAnkle','calf','jFoot']]
];
async function run([engine,width,height]){
 const browser=await engine.launch(), mobile=engine.name();
 try{
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:3});
  const page=await ctx.newPage();
  await page.goto(url);
  const svg=page.locator('#map'),marks=svg.locator('.selected-mark'),options=page.locator('#candidates'),zoom=page.locator('#map-zoom');
  const pos=async(x,y)=>svg.evaluate((el,[x,y])=>{
   const q=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return [q.x,q.y];
  },[x,y]);
  const selectedHead=svg.locator('.selection[aria-selected="true"][data-zone*=":head:"]');
  const snapshot=async()=>({mark:[...await marks.evaluateAll(e=>e.map(n=>n.dataset.mark)),...await selectedHead.evaluateAll(e=>e.map(n=>n.dataset.zone))],choices:await options.isVisible()?await options.locator('button').allTextContents():[]});
  const remove=async()=>{const button=page.locator('#selected button.remove');for(let n=0;n<8&&await button.count();n++)await button.first().click();};
  const tap=async(x,y)=>{await svg.scrollIntoViewIfNeeded();await page.touchscreen.tap(...await pos(x,y));return snapshot();};
  const touchStorage=await page.evaluate(()=>JSON.stringify(localStorage));
  const areas=[];
  for(const view of ['F','B']){
   await page.locator('[data-view='+view+']').click();
   const samples=await svg.evaluate(g=>{
    const outline=g.querySelector(':scope > path');
    const shapes=[...g.querySelectorAll('.selection')].map(path=>({path,b:path.getBBox(),key:path.dataset.zone}));
    const names=new Map([...document.querySelectorAll('#picker option')].map(o=>[o.value,o.textContent]));
    // Actual user-facing landmarks for wide, overlapping SVG ellipses.
    // The ankle is between the inner/outer flanks, and the mid-back joint is
    // beside the visual spine, not in the center of the scapular overlay.
    const landmarks={
     'F:R:jAnkle:whole':[276,1322],'F:L:jAnkle:whole':[364,1322],
     'B:L:jThoracic:whole':[1136,402],'B:R:jThoracic:whole':[1148,402],
     'B:L:jLumbar:whole':[1119,550],'B:R:jLumbar:whole':[1161,550]
    };
    const matrix=g.getScreenCTM(), scale=Math.hypot(matrix.a,matrix.b);
    const inner=[[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[.707,-.707],[-.707,.707],[-.707,-.707]];
    const boxHit=(b,x,y)=>x>=b.x&&x<=b.x+b.width&&y>=b.y&&y<=b.y+b.height;
    const hit=(at,x,y)=>{
     const p=new DOMPoint(x,y);
     if(!boxHit(at.b,x,y)||!at.path.isPointInFill(p)||!outline.isPointInFill(p))return null;
     return shapes.filter(a=>a!==at&&boxHit(a.b,x,y)&&a.path.isPointInFill(p)).map(a=>a.key);
    };
    return shapes.map(at=>{
     const {b,key}=at;
     let best=null;
     for(let iy=1;iy<=11;iy++)for(let ix=1;ix<=11;ix++){
      const x=b.x+b.width*ix/12,y=b.y+b.height*iy/12;
      const overlaps=hit(at,x,y);if(overlaps===null)continue;
      let margin=0;
      for(const r of [1,2,4,6,9,12,16,20,28]){
       if(!inner.every(([dx,dy])=>{const o=hit(at,x+dx*r,y+dy*r);return o!==null&&(overlaps.length>0||o.length===0);}))break;
       margin=r;
      }
      // Prefer a true exclusive core, not a subpixel sliver at a shared edge.
      const score=1000*(overlaps.length===0&&margin*scale>=2)+margin-Math.hypot(ix-6,iy-6)*.01;
      if(!best||score>best.score)best={x:+x.toFixed(2),y:+y.toFixed(2),overlaps,corePx:+(margin*scale).toFixed(2),score};
     }
     if(landmarks[key]){
      const [x,y]=landmarks[key], overlaps=hit(at,x,y);
      if(overlaps===null)throw Error('authored landmark outside hit area: '+key);
      best={x,y,overlaps,authored:true};
     }
     return {key,label:names.get(key),probe:best};
    });
   });
   for(const a of samples){
    if(!a.probe){areas.push({...a,result:'no-probe'});continue;}
    const {mark,choices}=await tap(a.probe.x,a.probe.y);
    const intendedChoice=choices.find(label=>label===a.label||label.startsWith(a.label+' · ')||label.startsWith(a.label+' — '));
    let result=mark.length===1&&key3(mark[0])===a.key?'direct':intendedChoice?'candidate':mark.length?'wrong':choices.length?'wrong-candidates':'empty';
    let actual=mark[0]??null;
    if(result==='candidate'){
     await options.getByRole('button',{name:intendedChoice,exact:true}).click();
     const outcome=(await snapshot()).mark;
     actual=outcome[0]??null;
     if(outcome.length!==1||key3(actual)!==a.key)result='wrong-candidate-selection';
    }
    areas.push({...a,result,actual,choices});
    if(mark.length||intendedChoice)await remove();
   }
  }
  assert.equal(areas.length,129);
  const seams=[];
  for(const [view,points,allowed] of boundaries){
   await page.locator('[data-view='+view+']').click();
   for(const [x,y] of points){
    const {mark,choices}=await tap(x,y);
    const extra=mark.length&&!allowed.includes(mark[0].split(':')[2]);
    seams.push({view,x,y,mark,choices,status:extra?'unrelated-mark':mark.length?'neighbor':choices.length?'choices':'no-mark'});
    if(mark.length)await remove();
   }
  }
  const gestures=[];
  const check=async(name, action,expected=0)=>{
   await remove();
   await action();const {mark,choices}=await snapshot();gestures.push({name,pass:mark.length===expected&&(!expected||choices.length===0),marks:mark,choices});
   if(mark.length)await remove();
  };
  await page.locator('[data-view=F]').click();
  await check('short tap',()=>tap(320,389),1);
  await check('outside figure',()=>tap(17,480));
  function synthetic(events,xy){
   return svg.evaluate((g,{events,xy})=>{
    let [x,y]=xy;
    for(const [type,id,primary,dx,dy] of events)g.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:id,isPrimary:primary,button:0,clientX:x+dx,clientY:y+dy}));
   },{events,xy});
  }
  const point=()=>pos(320,389);
  await check('handler: drag beyond tap distance',async()=>synthetic([['pointerdown',11,true,0,0],['pointermove',11,true,0,30],['pointerup',11,true,0,30]],await point()));
  await check('handler: scroll cancellation',async()=>synthetic([['pointerdown',12,true,0,0],['pointercancel',12,true,0,3],['pointerup',12,true,0,1]],await point()));
  await check('handler: two fingers within tap threshold',async()=>synthetic([['pointerdown',13,true,0,0],['pointerdown',14,false,20,0],['pointerup',14,false,26,0],['pointerup',13,true,-4,0]],await point()));
  if(mobile==='chromium'){
   const session=await ctx.newCDPSession(page);
   async function input(type,ps){await session.send('Input.dispatchTouchEvent',{type,touchPoints:ps.map(([x,y,id])=>({x,y,id}))});}
   await check('Chromium native: vertical swipe',async()=>{
    const [x,y]=await point();await input('touchStart',[[x,y,0]]);await input('touchMove',[[x,y-22,0]]);await input('touchMove',[[x,y-95,0]]);await input('touchEnd',[]);
   });
   await check('Chromium native: two-finger pinch',async()=>{
    const [x,y]=await point();await input('touchStart',[[x,y,0]]);await input('touchStart',[[x,y,0],[x+18,y,1]]);await input('touchMove',[[x-3,y,0],[x+47,y,1]]);await input('touchEnd',[[x-3,y,0]]);await input('touchEnd',[]);
   });
   await session.detach();
   await page.reload(); // Next group starts fresh; native pinch may change page scale.
  }
  await tap(320,389);
  const original=(await snapshot()).mark[0];
  assert.equal(original,'F:C:sternum:whole',mobile+' selected mark before layout changes');
  await zoom.click();await page.locator('[data-zoom-slice=chest]').click();
  const layouts=[];
  for(const size of [{width:height,height:width},{width,height},{width:320,height:640}]){
   await page.setViewportSize(size);
   await page.addStyleTag({content:'html{font-size:200%} body,button,select{font-size:1rem}'});
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
   const same=(await snapshot()).mark[0]===original;
   layouts.push({size,overflow,same}); 
  }
  await zoom.press('Escape');
  const sameOnReturn=(await snapshot()).mark[0]===original;
  await page.locator('[data-view=B]').click();await page.locator('[data-view=F]').click();
  const sameOnFlip=(await snapshot()).mark[0]===original;
  const unchanged=await page.evaluate(()=>JSON.stringify(localStorage))===touchStorage;
  return {engine:mobile,width,height,areas,seams,gestures,layouts,sameOnReturn,sameOnFlip,unchanged};
 }finally{await browser.close();}
}
Promise.all(models.map(run)).then(out=>{
 const rows=out.map(r=>({
  engine:r.engine,
  areas:r.areas.reduce((a,p)=>(a[p.result]=(a[p.result]||0)+1,a),{}),
  seams:r.seams.reduce((a,p)=>(a[p.status]=(a[p.status]||0)+1,a),{}),
  failures:r.areas.filter(p=>p.result!=='direct'&&!(p.result==='candidate'&&p.probe?.overlaps.length))
    .map(({key,probe,result,actual,choices})=>({key,x:probe?.x,y:probe?.y,result,actual,choices})),
  seamFailures:r.seams.filter(p=>p.status==='unrelated-mark'),
  gestures:r.gestures,
  layouts:r.layouts,
  sameOnReturn:r.sameOnReturn,sameOnFlip:r.sameOnFlip,storageUnchanged:r.unchanged
 }));
 if(process.env.AUDIT_ARTIFACT)require('node:fs').writeFileSync(process.env.AUDIT_ARTIFACT,JSON.stringify(out,null,2));
 console.log(JSON.stringify(rows,null,2));
 if(process.env.REQUIRE_ALL==='1'){
  for(const r of out){
   assert.equal(r.seams.filter(a=>a.status==='unrelated-mark').length,0,r.engine+' seam grabbed unrelated area');
   assert(r.areas.every(a=>a.result==='direct'||(a.probe?.overlaps.length&&a.result==='candidate')),r.engine+' direct coverage');
   assert(r.gestures.every(g=>g.pass)&&r.layouts.every(l=>!l.overflow&&l.same)&&r.sameOnFlip&&r.sameOnReturn&&r.unchanged,r.engine+' gesture/layout/storage gate');
  }
 }
}).catch(e=>{console.error(e);process.exitCode=1});

