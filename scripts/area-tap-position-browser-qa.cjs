// Viewport simulation only, not physical-device, user, or clinical evidence.
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const site=process.argv[2]?pathToFileURL(process.argv[2]).href:(process.env.PROTOTYPE_URL||'http://127.0.0.1:8766/prototypes/area-tap.html');
// These fixtures catch tapered edges before launching either browser.
{
  const {readFileSync}=require('node:fs');
  const {join}=require('node:path');
  const {runInNewContext}=require('node:vm');
  const window={};
  runInNewContext(readFileSync(join(__dirname,'../prototypes/area-tap-line-lanes.js'),'utf8'),{window});
  const inside=(x,y)=>x>=12+Math.max(0,100-y)*.5&&x<=66-Math.max(0,y-100)*.32&&y>=65&&y<=135;
  const cases=[[15,100,'outer'],[39,100,'center'],[64,100,'inner'],[24,80,'outer'],[37,131,'center'],[53,134,'inner']];
  for(const outerOnLeft of [true,false]){
    const transform=x=>outerOnLeft?x:80-x;
    const contains=(x,y)=>inside(transform(x),y);
    for(const [x,y,side] of cases){
      const result=window.areaTapLineLane.mark({x:transform(x),y,outerOnLeft,inside:contains,length:58});
      assert.equal(result?.side,side,'lane at '+x+','+y+' outerOnLeft='+outerOnLeft);
      assert(result.samples.length>=2 && result.samples.every(([x,y])=>contains(x,y)), 'stroke leaves the limb');
    }
  }
  assert.equal(window.areaTapLineLane.mark({x:8,y:50,outerOnLeft:true,inside,length:58}),null);
  console.log('PASS 12 tapered and mirrored lanes, 1 outside tap');
}
const model={
 F:[
  ['R','traps','whole','右肩頸外側',204,309],['L','traps','whole','左肩頸外側',436,309],
  ['R','chest','inner','右胸內側（靠正中）',293,386],['L','chest','inner','左胸內側（靠正中）',347,386],
  ['R','chest','outer','右胸外側',242,376],['L','chest','outer','左胸外側',398,376],
  ['R','adductors','whole','右大腿內側',279,817],['L','adductors','whole','左大腿內側',361,817],
  ['R','itBand','whole','右大腿外側',217,817],['L','itBand','whole','左大腿外側',423,817],
 ],
 B:[
  ['R','traps','whole','右肩頸外側',1253,315],['L','traps','whole','左肩頸外側',1033,315],
  ['R','adductors','whole','右大腿內側',1188,827],['L','adductors','whole','左大腿內側',1098,827],
  ['R','itBand','whole','右大腿外側',1247,827],['L','itBand','whole','左大腿外側',1039,827],
 ],
};

async function verifyContourCoverage(p,svg){
const labels={biceps:'上臂前側',forearmF:'前臂掌側',shin:'小腿前側',triceps:'上臂後側',forearmE:'前臂背側',calf:'小腿後側'};
const evidence=[];
 for(const [view,limbs] of [['F',['biceps','forearmF','shin']],['B',['triceps','forearmE','calf']]]){
  await p.locator('[data-view='+view+']').click();
  for(const id of limbs) for(const side of ['R','L']) for(const level of [.3,.5,.7]) for(const which of ['outer','inner']){
   const key=[view,side,id,'whole'].join(':');
   const target=await svg.evaluate((el,{view,side,which,key,level})=>{
     const shape=el.querySelector('[data-zone="'+key+'"]'),body=el.querySelector(':scope > path'),b=shape.getBBox(),y=b.y+b.height*level;
     let span=[],run=[],last=null;const hit=x=>{const q=new DOMPoint(x,y);return shape.isPointInFill(q)&&body.isPointInFill(q);};
     for(let x=b.x;x<=b.x+b.width;x+=.5){
      if(hit(x)){run.push(x);last=x;}else if(last!==null){if(run.length>span.length)span=run;run=[];last=null;}
     }
     if(run.length>span.length)span=run;if(span.length<24)return null;
     const screenL=(view==='F')===(side==='R'),towardL=screenL===(which==='outer'),edge=towardL?span[0]:span.at(-1);
     const q=new DOMPoint(edge,y).matrixTransform(el.getScreenCTM());
     return {x:q.x+(towardL?-2:2),y:q.y,extent:b.height*el.getScreenCTM().a};
   },{view,side,which,key,level});
   if(!target){evidence.push({view,id,side,level,which,outcome:'fixture-too-narrow'});continue;}
   await p.touchscreen.tap(target.x,target.y);const chooser=await p.locator('#candidates').isVisible();
   if(chooser){const option=p.locator('#candidates').getByRole('button',{name:(side==='R'?'右':'左')+labels[id]+' · '+(which==='outer'?'外側':'內側'),exact:true});if(await option.count()===1)await option.click();}
   const marks=await svg.locator('.selected-mark').evaluateAll((ms,key)=>ms.map(m=>{const s=m.ownerSVGElement,path=s.querySelector('[data-zone="'+key+'"]'),body=s.querySelector(':scope > path'),length=m.getTotalLength();const contained=Array.from({length:31},(_,i)=>m.getPointAtLength(i*length/30)).every(pt=>body.isPointInFill(pt)&&path.isPointInFill(pt));return {id:m.getAttribute('data-mark'),length:length*m.getScreenCTM().a,contained};}),key);
   const chosen=marks.find(m=>m.id===key+':'+which);const outcome=chosen?(chosen.contained&&chosen.length>=target.extent*.5?'pass':'short-or-outside'):marks.length?'wrong-hit':'no-hit';
   evidence.push({view,id,side,level,which,outcome,length:chosen?+chosen.length.toFixed(1):null,extent:+target.extent.toFixed(1),chooser});
   if(marks.length)await p.locator('#selected button.remove').first().click();
  }
 }
 console.log(JSON.stringify({count:evidence.length,passed:evidence.filter(e=>e.outcome==='pass').length,failures:evidence.filter(e=>e.outcome!=='pass')}));
 assert(evidence.every(e=>e.outcome==='pass'),'all sampled side/location/lane cases should pass');
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch();
 try{for(const [width,height] of [[320,640],[375,664],[390,664],[390,844],[412,915]]){
 const page=await b.newPage({viewport:{width,height},hasTouch:true});
 await page.goto(site);
 const svg=page.locator('#map');
 const storage=()=>page.evaluate(()=>JSON.stringify(localStorage));
 const store=await storage();
 const at=async(x,y)=>svg.evaluate((el,[x,y])=>{const p=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return {x:p.x,y:p.y};},[x,y]);
 const tap=async(x,y)=>{const p=await at(x,y);await page.touchscreen.tap(p.x,p.y);};
 // A drag that returns to the starting landmark must neither add nor remove it.
 const areaGesture=async(kind,id,moves,end=0)=>svg.evaluate((el,{kind,id,moves,end})=>{
  const p=new DOMPoint(320,389).matrixTransform(el.getScreenCTM());
  const send=(target,type,dx)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,
   pointerId:id,pointerType:kind,isPrimary:true,button:0,clientX:p.x+dx,clientY:p.y}));
  send(el,'pointerdown',0);
  for(const [dx,offMap] of moves)send(offMap?document:el,'pointermove',dx);
  send(el,'pointerup',end);
 },{kind,id,moves,end});
 const sternum=svg.locator('[data-mark="F:C:sternum:whole"]');
 await areaGesture('touch',801,[[60,false],[0,false]]);
 assert.equal(await sternum.count(),0,'returning touch drag must not add a mark');
 assert.equal(await page.locator('#candidates').isVisible(),false);
 await areaGesture('touch',802,[[9,false],[0,false]]);
 assert.equal(await sternum.count(),1,'small touch jitter still selects');
 const sternumLine=await sternum.getAttribute('d');
 await areaGesture('mouse',803,[[60,true],[0,false]]);
 assert.equal(await sternum.getAttribute('d'),sternumLine,'returning mouse drag must not remove a mark');
 await areaGesture('touch',804,[[0,false]],20);
 assert.equal(await sternum.getAttribute('d'),sternumLine,'release slop remains enforced');
 await areaGesture('touch',805,[],0);
 assert.equal(await sternum.count(),0,'a fresh tap can still remove the mark');

 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
 assert((await page.locator('#more summary').boundingBox()).y+44<=height);
 for(const v of ['F','B']){
  await page.locator('[data-view='+v+']').click();
  assert(await svg.locator('[data-zone]').evaluateAll(xs=>xs.length>0&&xs.every(x=>getComputedStyle(x).stroke==='none'&&getComputedStyle(x).fill==='rgba(0, 0, 0, 0)')));
  for(const [side,id,zone,label,x,y] of model[v]){
   const key=[v,side,id,zone].join(':');
   const shape=svg.locator(`[data-zone="${key}"]`);
   await tap(x,y);
   assert.equal(await shape.getAttribute('aria-selected'),'true',key+' '+(await page.locator('#status').textContent()));
   assert.equal(await page.locator('#selected button').textContent(),label+' ×');
   assert(!(await page.locator('#candidates').isVisible()));
   assert.equal(await shape.evaluate(p=>getComputedStyle(p).fill),'rgba(0, 0, 0, 0)');
   const mark=svg.locator('.selected-mark');assert.equal(await mark.count(),1);
   assert.deepEqual(await mark.evaluate(p=>[getComputedStyle(p).fill,getComputedStyle(p).stroke,getComputedStyle(p).strokeWidth]),['none','rgb(214, 130, 134)','4.25px']);
   // Shoulder curves are checked separately against the silhouette.
   if(id==='chest'){
     const direction=await mark.evaluate(el=>{const a=el.getPointAtLength(0),b=el.getPointAtLength(el.getTotalLength());return [b.x-a.x,b.y-a.y];});
     assert(Math.abs(direction[0])>Math.abs(direction[1])*.2&&Math.abs(direction[1])>Math.abs(direction[0])*.2,'Chest mark must remain diagonal within the longer chest lane at '+key);
     const screenLeft=v==='F'?side==='R':side==='L';
     assert.equal(Math.sign(direction[0]*direction[1]),screenLeft?-1:1,'Reference direction follows side '+key);
   }
   if(width===390&&height===664&&(id==='adductors'||id==='itBand')){
     const pathLength=await mark.evaluate(el=>el.getTotalLength());
     const regionHeight=await shape.evaluate(el=>el.getBBox().height);
     assert(pathLength>=regionHeight*.5,'thigh selection follows a substantial contour: '+key);
   }
   if(process.env.SCREENSHOT_PREFIX&&engine.name()==='webkit'&&width===390&&height===664&&id==='traps'&&side==='R') await page.screenshot({path:process.env.SCREENSHOT_PREFIX+'-'+v+'-iphone13.png'});
   await tap(x,y);
   assert.equal(await shape.getAttribute('aria-selected'),'false');assert.equal(await svg.locator('.selected-mark').count(),0);
  }
 }
 // Both sides have separate inner, middle and outer lines on both views.
 const torsoTargets={
   F:{left:'R',axis:320,bands:[
     [['chest','outer',222,385],['chest','center',259,385],['chest','inner',287,385]],
     [['obliques','whole',244,524],['abs','whole',269,524],['abs','inner',301,524]],
     [['hipSide','whole',209,668],['jHip','whole',252,668],['hipFlexor','whole',297,668]]
   ]},
   B:{left:'L',axis:1143,bands:[
     [['lats','whole',1046,395],['rotator','whole',1078,395],['rhomboid','whole',1116,395]],
     [['backWaistSide','whole',1063,537],['backWaistMiddle','whole',1091,537],['erector','whole',1118,537]],
     [['gluteMed','whole',1034,667],['gluteMax','whole',1075,667],['hipBackInner','whole',1117,667]]
   ]}
 };
 for(const [v,t] of Object.entries(torsoTargets)){
   await page.locator('[data-view='+v+']').click();
   const mark=svg.locator('.selected-mark');
   for(const band of t.bands){
     for(const side of ['R','L']){
       const sx=x=>side===t.left?x:2*t.axis-x;
       const distinct=new Set();
       for(const [id,zone,x,y] of band){
         const key=[v,side,id,zone].join(':');let fixed;
         for(const [dx,dy] of [[0,0],[-3,-8],[3,8]]){
           await tap(sx(x+dx),y+dy);
           assert(!(await page.locator('#candidates').isVisible()),'clear torso position must select once '+key);
           assert.equal(await mark.count(),1,'one mark for '+key);
           assert.equal(await mark.getAttribute('data-mark'),key);
           const d=await mark.getAttribute('d');if(fixed)assert.equal(d,fixed,'whole zone keeps same line '+key);fixed=d;
           assert(await mark.evaluate((el,key)=>{
             const root=el.ownerSVGElement,body=root.querySelector(':scope > path'),q=root.querySelector('[data-zone="'+key+'"]'),l=el.getTotalLength();
             return l>=(key.includes(':chest:')?12:q.getBBox().height*.5)&&Array.from({length:25},(_,i)=>el.getPointAtLength(l*i/24)).every(p=>body.isPointInFill(p)&&q.isPointInFill(p));
           },key),'line must follow its selected zone '+key);
           await tap(sx(x),y);assert.equal(await mark.count(),0);
         }
         distinct.add(fixed);
       }
       assert.equal(distinct.size,3,'inner, middle and outer must be visually distinct');
     }
     const [id,zone,x,y]=band[0];
     await tap(x,y);await tap(2*t.axis-x,y);
     assert.equal(await mark.count(),2,'both sides can be selected independently');
     await tap(x,y);
     assert.equal(await mark.getAttribute('data-mark'),[v,t.left==='R'?'L':'R',id,zone].join(':'));
     await tap(2*t.axis-x,y);assert.equal(await mark.count(),0);
   }
 }
 await page.locator('[data-view=F]').click();
 for (const side of ['R','L']){
   const sx=x=>side==='R'?x:640-x;
   const key='F:'+side+':lateralRibs:whole';
   let fixed;
   for(const [x,y] of [[239,458],[234,443],[239,482]]){
     await tap(sx(x),y);
     const marks=svg.locator('.selected-mark');
     assert.equal(await marks.count(),1,'one rib mark '+key);
     assert.equal(await marks.getAttribute('data-mark'),key);
     assert.equal(await page.locator('#status').textContent(),(side==='R'?'右':'左')+'腋下側肋（前鋸肌附近）');
     assert.equal(await page.locator('#candidates').isVisible(),false);
     const d=await marks.getAttribute('d');if(fixed)assert.equal(d,fixed);fixed=d;
     assert(await marks.evaluate((el,key)=>{
       const q=el.ownerSVGElement.querySelector('[data-zone="'+key+'"]');
       const body=el.ownerSVGElement.querySelector(':scope > path');
       const len=el.getTotalLength();
       return len>=35&&Array.from({length:25},(_,i)=>el.getPointAtLength(len*i/24)).every(p=>body.isPointInFill(p)&&q.isPointInFill(p));
     },key),'rib line stays inside body and zone');
     await tap(sx(x),y);assert.equal(await marks.count(),0);
   }
   for(const [x,y,id] of [[228,401,'chest:outer'],[242,519,'obliques:whole'],[181,425,'biceps:whole:center']]){
     await tap(sx(x),y);
     const mark=svg.locator('.selected-mark');
     assert.equal(await mark.getAttribute('data-mark'),'F:'+side+':'+id,'neighbor not stolen');
     await tap(sx(x),y);assert.equal(await mark.count(),0);
   }
 }
 await tap(239,458);await tap(401,458);
 assert.equal(await svg.locator('.selected-mark').count(),2);
 await page.locator('[data-view=B]').click();
 assert.equal(await svg.locator('[data-zone*="lateralRibs"]').count(),0);
 assert.equal(await svg.locator('.selected-mark').count(),0);
 await page.locator('[data-view=F]').click();
 assert.equal(await svg.locator('.selected-mark').count(),2);
 await page.locator('#map-zoom').click();
 await page.locator('[data-zoom-slice=upper]').click();
 await tap(239,458);
 assert.equal(await svg.locator('.selected-mark').getAttribute('data-mark'),'F:L:lateralRibs:whole');
 await page.locator('#map-zoom').click();
 await tap(401,458);assert.equal(await svg.locator('.selected-mark').count(),0);
 await page.locator('#alternative summary').focus();await page.keyboard.press('Enter');
 await page.locator('#picker').selectOption('F:R:lateralRibs:whole');
 assert.equal(await svg.locator('.selected-mark').getAttribute('data-mark'),'F:R:lateralRibs:whole');
 await tap(239,458);
 await page.locator('#alternative summary').click();
 // Select the whole visible elbow or wrist from clear points on each side.
 for(const [v,center,left,offset] of [['F',320,'R',0],['B',1143,'L',820]]){
   await page.locator('[data-view='+v+']').click();
   for(const side of ['R','L'])for(const [id,x,y] of [['jElbow',v==='F'?150:154,484],['jWrist',74,649]]){
     const point=x=>side===left?x+offset:2*center-x-offset;
     const key=[v,side,id,'whole'].join(':');let fixed;
     for(const [dx,dy] of [[0,0],[-5,-5],[5,5]]){
       await tap(point(x+dx),y+dy);
       assert(!(await page.locator('#candidates').isVisible()),'clear joint must select directly: '+key);
       const mark=svg.locator('.selected-mark');
       assert.equal(await mark.count(),1,'one joint mark: '+key);
       assert.equal(await mark.getAttribute('data-mark'),key);
       const d=await mark.getAttribute('d');
       if(fixed)assert.equal(d,fixed,'same joint, same line: '+key);
       fixed=d;
       await tap(point(x),y);assert.equal(await mark.count(),0);
     }
   }
 }
 // Distinct shoulder landmarks must no longer all map to upper shoulder.
 const shoulderTargets={
   F:{left:'R',axis:320,points:[['traps',216,298],['jShoulder',184,324],['deltoid',182,357]]},
   B:{left:'L',axis:1143,points:[['traps',1040,303],['jShoulder',1004,325],['rearDelt',1013,354]]}
 };
 for(const [v,t] of Object.entries(shoulderTargets)){
   await page.locator('[data-view='+v+']').click();
   for(const side of ['R','L'])for(const [id,x,y] of t.points){
     const point=x=>side===t.left?x:2*t.axis-x;
     const key=[v,side,id,'whole'].join(':');
     let stable;
     for(const [dx,dy] of [[0,0],[-4,-3],[4,3]]){
       await tap(point(x+dx),y+dy);
       assert(!(await page.locator('#candidates').isVisible()),'clear shoulder center must select directly '+key);
       const mark=svg.locator('.selected-mark');assert.equal(await mark.count(),1,'one shoulder mark '+key);
       assert.equal(await mark.getAttribute('data-mark'),key);
       const d=await mark.getAttribute('d');
       if(stable)assert.equal(d,stable);
       stable=d;
       assert(await mark.evaluate((el,key)=>{
         const root=el.ownerSVGElement,body=root.querySelector(':scope > path'),zone=root.querySelector('[data-zone="'+key+'"]'),l=el.getTotalLength();
         return l>=12&&Array.from({length:21},(_,i)=>el.getPointAtLength(l*i/20)).every(p=>body.isPointInFill(p)&&zone.isPointInFill(p));
       },key),'stable shoulder mark inside selected region '+key);
       await tap(point(x),y);assert.equal(await mark.count(),0);
     }
   }
 }
 // Whole-region thigh taps use three distinct zones on the figure itself.
 const thighTargets={
   F:{x:[217,248,283],y:817,center:320,screenLeft:'R',middle:'quads'},
   B:{x:[1039,1068,1100],y:827,center:1143,screenLeft:'L',middle:'hamstrings'},
 };
 for(const [v,t] of Object.entries(thighTargets)){
   await page.locator('[data-view='+v+']').click();
   for(const side of ['R','L']){
     for(const [index,id] of ['itBand',t.middle,'adductors'].entries()){
       const key=[v,side,id,'whole'].join(':');
       const shape=svg.locator('[data-zone="'+key+'"]');
       let stablePath;
       for(const [dx,dy] of [[0,0],[-5,-23],[5,23]]){
         const x=t.x[index]+dx;
         await tap(side===t.screenLeft?x:2*t.center-x,t.y+dy);
         assert(!(await page.locator('#candidates').isVisible()),'one tap required: '+key);
         const mark=svg.locator('.selected-mark');
         assert.equal(await mark.count(),1,'one mark: '+key);
         assert.equal(await mark.getAttribute('data-mark'),key);
         const d=await mark.getAttribute('d');
         if(stablePath)assert.equal(d,stablePath,'an area has one stable stroke: '+key);
         stablePath=d;
         assert(await mark.evaluate((el,key)=>{
           const svg=el.ownerSVGElement,body=svg.querySelector(':scope > path'),hit=svg.querySelector('[data-zone="'+key+'"]');
           const length=el.getTotalLength();
           return length>=hit.getBBox().height*.5&&Array.from({length:33},(_,i)=>el.getPointAtLength(i*length/32)).every(p=>body.isPointInFill(p)&&hit.isPointInFill(p));
         },key),'full-length mark fits body and area: '+key);
         assert.equal(await shape.getAttribute('aria-selected'),'true');
         await tap(side===t.screenLeft?t.x[index]:2*t.center-t.x[index],t.y);
         assert.equal(await mark.count(),0,'another tap in the same area toggles it off');
       }
     }
   }
 }
 await page.locator('[data-view=F]').click();
 for(const side of ['R','L']){
  for(const [id,points] of [
    ['kneeOuter',[[240,977],[240,981],[242,984]]],
    ['kneeInner',[[281,990],[280,982],[284,1004]]],
    ['kneeBelow',[[264,1040],[258,1033],[270,1048]]],
    ['ankleOuter',[[263,1323],[263,1314],[263,1332]]],
    ['ankleInner',[[290,1323],[290,1314],[289,1332]]],
  ]){
    const key='F:'+side+':'+id+':whole';
    let fixed;
    for(const [x,y] of points){
      const sx=side==='R'?x:640-x;
      await tap(sx,y);
      const mark=svg.locator('.selected-mark');
      const candidates=page.locator('#candidates');
      let choiceLabel=null;
      if(id==='kneeOuter'&&await candidates.isVisible()){
        const both=candidates.locator('button');
        assert.equal(await both.count(),2,'knee seam gives two choices');
        assert.equal(await mark.count(),0,'knee seam must not auto-select');
        const intended=both.filter({hasText:'膝外側'});
        assert.equal(await intended.count(),1);
        choiceLabel=await intended.textContent();
        await intended.click();
      }
      assert.equal(await mark.count(),1,'one joint-side mark '+key+' '+x+','+y);
      assert.equal(await mark.getAttribute('data-mark'),key);
      const d=await mark.getAttribute('d');if(fixed)assert.equal(d,fixed);fixed=d;
      assert(await mark.evaluate((el,key)=>{
        const itsSvg=el.ownerSVGElement,body=itsSvg.querySelector(':scope > path'),shape=itsSvg.querySelector('[data-zone="'+key+'"]');
        const len=el.getTotalLength();
        return len>8&&Array.from({length:13},(_,i)=>el.getPointAtLength(i*len/12)).every(pt=>body.isPointInFill(pt)&&shape.isPointInFill(pt));
      },key),'joint-side line stays on body');
      await tap(sx,y);
      if(choiceLabel)await candidates.getByRole('button',{name:choiceLabel,exact:true}).click();
      assert.equal(await mark.count(),0);
    }
  }
 }
 // Knee: stable whole-region line, independent of a clear tap's position.
 for(const [v,leftKnee,axis,screenLeft,yAbove] of [['F',246,320,'R',945],['B',1072,1143,'L',942]]){
   await page.locator('[data-view='+v+']').click();
   for(const side of ['R','L']){
     const point=x=>side===screenLeft?x:2*axis-x;
     const expected=[v,side,'jKnee','whole'].join(':');
     const kneeCoreY=v==='F'?1001:991;
     const mark=svg.locator('.selected-mark');
     let stable;
     for(const [dx,dy] of [[0,0],[-5,5],[5,-4]]){
       await tap(point(leftKnee+dx),kneeCoreY+dy);
       assert(!(await page.locator('#candidates').isVisible()),'knee should select on first tap: '+expected);
       assert.equal(await mark.count(),1);
       assert.equal(await mark.getAttribute('data-mark'),expected);
       const d=await mark.getAttribute('d');
       if(stable)assert.equal(d,stable,'knee line changes with tap position');
       stable=d;
       assert(await mark.evaluate((el,key)=>{
         const svg=el.ownerSVGElement,len=el.getTotalLength(),body=svg.querySelector(':scope > path'),hit=svg.querySelector('[data-zone="'+key+'"]');
         return len>=hit.getBBox().width*.5&&Array.from({length:21},(_,i)=>el.getPointAtLength(i*len/20)).every(p=>body.isPointInFill(p)&&hit.isPointInFill(p));
       },expected),'knee arc fits its region');
       await tap(point(leftKnee),kneeCoreY);
       assert.equal(await mark.count(),0);
     }
     const above=v==='F'?260:1077;
     await tap(point(above),yAbove);
     assert.equal(await mark.getAttribute('data-mark'),[v,side,v==='F'?'quads':'hamstrings','whole'].join(':'));
     await tap(point(above),yAbove);
     assert.equal(await mark.count(),0);
     const below=v==='F'?259:1090;
     await tap(point(below),1145);
     assert.match(await mark.getAttribute('data-mark'),new RegExp('^'+v+':'+side+':'+(v==='F'?'shin':'calf')+':whole:'));
     await tap(point(below),1145);
     assert.equal(await mark.count(),0);
     // A true overlap should never silently claim the knee or the thigh.
     const overlapY=v==='F'?966:963;
     const overlap=await svg.evaluate((el,{x,y,key,v,side})=>{
       const p=new DOMPoint(x,y);
       const body=el.querySelector(':scope > path');
       const knee=el.querySelector('[data-zone="'+key+'"]');
       const thigh=[...el.querySelectorAll('[data-zone]')].find(shape=>new RegExp('^'+v+':'+side+':(itBand|quads|hamstrings|adductors):').test(shape.dataset.zone)&&shape.isPointInFill(p));
       return body.isPointInFill(p)&&knee.isPointInFill(p)&&!!thigh;
     },{x:point(leftKnee),y:overlapY,key:expected,v,side});
     assert(overlap,'test must touch an actual shared edge: '+expected);
     await tap(point(leftKnee),overlapY);
     assert.equal(await mark.count(),0,'shared edge may not select automatically');
     assert(await page.locator('#candidates').isVisible());
   }
 }
 // Exhaustive list selection checks every available location, including small joints
 // that can also legitimately produce disambiguation when tapped on the figure.
 if(width===390&&height===664){
   let coverage=0;
   for(const v of ['F','B']){
     await page.locator('[data-view='+v+']').click();
     await page.locator('#alternative summary').click();
     const options=await page.locator('#picker option[value]').evaluateAll(xs=>xs.map(x=>x.value).filter(Boolean));
     assert(options.some(key=>key.includes(':jKnee:')),'joint coverage missing on '+v);
     for(const added of v==='F'?['F:C:sternum:whole']:['B:L:gaohuang:whole','B:R:gaohuang:whole']){
       assert.equal(options.filter(key=>key===added).length,1,'unique landmark '+added);
     }
     for(const key of options){
       await page.locator('#picker').selectOption(key);
       const mark=svg.locator('.selected-mark');
       if(key.includes(':head:')){
         assert.equal(await mark.count(),0,'head selection is text only');
         assert.equal(await svg.locator('[data-zone="'+key+'"]').getAttribute('aria-selected'),'true');
         assert.match(await page.locator('#head-notice').textContent(),/頭部/);
         await page.locator('#selected button.remove').click();
         assert.equal(await svg.locator('[data-zone="'+key+'"]').getAttribute('aria-selected'),'false');
         coverage++;
         continue;
       }
       assert.equal(await mark.count(),1,'one mark for '+key);
       const contained=await mark.evaluate((el,key)=>{
         const svg=el.ownerSVGElement,body=svg.querySelector(':scope > path'),hit=svg.querySelector('[data-zone="'+key+'"]');
         const length=el.getTotalLength();
         return length>=5.95&&Array.from({length:25},(_,i)=>el.getPointAtLength(i*length/24)).every(p=>body.isPointInFill(p)&&hit.isPointInFill(p));
       },key);
       assert(contained,'stroke must stay in '+key);
       await page.locator('#selected button.remove').click();
       coverage++;
     }
     await page.locator('#alternative summary').click();
   }
   assert.equal(coverage,129,'full front/back location coverage');
   for(const [v,side] of [['F','R'],['B','L']]){
     await page.locator('[data-view='+v+']').click();
     for(const [joint,name] of [['jElbow','肘'],['jWrist','腕'],['jKnee','膝'],['jAnkle','踝']]){
       const key=[v,side,joint,'whole'].join(':');
       const point=await svg.evaluate((el,k)=>{
         const shape=el.querySelector('[data-zone="'+k+'"]'), b=shape.getBBox(), body=el.querySelector(':scope > path');
         for(const y of [.5,.33,.66,.2,.8])for(const x of [.5,.33,.66,.2,.8]){
           const point=new DOMPoint(b.x+b.width*x,b.y+b.height*y);
           if(shape.isPointInFill(point)&&body.isPointInFill(point))return [point.x,point.y];
         }
         return null;
       },key);
       assert(point,'no touch target for '+key);
       await tap(...point);
       if(await page.locator('#candidates').isVisible()){
         const label=await page.locator('#picker option').filter({hasText:name}).evaluateAll((opts,key)=>opts.find(o=>o.value===key)?.textContent,key);
         assert(label,'exact joint label '+key);
         await page.locator('#candidates').getByRole('button',{name:label,exact:true}).click();
       }
       assert.equal(await svg.locator('.selected-mark').getAttribute('data-mark'),key);
       await page.locator('#selected button.remove').click();
     }
   }

 }
 if(width===390&&height===664){
   await page.locator('[data-view=F]').click();
   // A shared forearm/wrist or forearm/elbow hit requires a choice, not silent surface precedence.
   for(const [x,y,joint,id] of [[90,635,'手腕','jWrist'],[150,517,'手肘','jElbow']]){
     await tap(x,y);
     const options=page.locator('#candidates button');
     assert.equal(await svg.locator('.selected-mark').count(),0,'no automatic mark at '+joint);
     assert.equal(await options.filter({hasText:joint}).count(),1,'joint choice retained: '+joint);
     assert.equal(await options.filter({hasText:'前臂'}).count(),1,'surface choice retained: '+joint);
     await options.filter({hasText:joint}).click();
     assert.equal(await svg.locator('.selected-mark').getAttribute('data-mark'),'F:R:'+id+':whole');
     await page.locator('#selected button.remove').click();
     await tap(x,y);
     await options.filter({hasText:'前臂'}).click();
     assert.match(await svg.locator('.selected-mark').getAttribute('data-mark'),/^F:R:forearmF:whole/);
     await page.locator('#selected button.remove').click();
   }
   await verifyContourCoverage(page,svg);
   await page.locator("[data-view=F]").click();
   const zoom=page.locator('#map-zoom'), fullBox=await svg.getAttribute('viewBox');
   await tap(267,1152);
   const shin=svg.locator('[data-mark="F:R:shin:whole:center"]');
   const shinPath=await shin.getAttribute('d');
   await zoom.focus(); await page.keyboard.press('Enter');
   await page.locator('[data-zoom-slice=upper]').press('Enter');
   assert.notEqual(await svg.getAttribute('viewBox'),fullBox);
   assert.equal(await zoom.textContent(),'顯示全身');
   await tap(293,386);
   assert.equal(await svg.locator('[data-mark="F:R:chest:inner"]').count(),1);
   await page.locator('[data-view=B]').click();
   assert.equal(await zoom.textContent(),'顯示全身');
   await page.locator('[data-view=F]').click(); await zoom.click();
   assert.equal(await svg.getAttribute('viewBox'),fullBox);
   assert.equal(await shin.getAttribute('d'),shinPath);
   await tap(267,1152); await tap(293,386);
   assert.equal(await svg.locator('.selected-mark').count(),0);

 }
 await page.locator('[data-view=F]').click();
 const laneFixtures=[
  ['biceps','R',[[167,425],[181,425],[194,425]]], ['biceps','L',[[447,425],[461,425],[474,425]]],
  ['forearmF','R',[[111,561],[130,561],[148,561]]], ['forearmF','L',[[492,561],[511,561],[529,561]]],
  ['shin','R',[[239,1152],[267,1152],[294,1152]]], ['shin','L',[[347,1152],[375,1152],[402,1152]]],
 ];
 for(const [id,side,points] of laneFixtures){
  const zone='F:'+side+':'+id+':whole';
  const names=side==='R'?['outer','center','inner']:['inner','center','outer'];
  const marks=[];
  for(let i=0;i<3;i++){
   const [x,y]=points[i];await tap(x,y);
   const mark=svg.locator('[data-mark="'+zone+':'+names[i]+'"]');
   assert.equal(await mark.count(),1,zone+':'+names[i]);
   marks.push(await mark.getAttribute('d'));
  }
  assert.equal(await svg.locator('.selected-mark').count(),3);
  assert.equal(new Set(marks).size,3);
  for(const [x,y] of points)await tap(x,y);
  assert.equal(await svg.locator('.selected-mark').count(),0);
 }
 await tap(0,500);
 assert.equal(await svg.locator('.selected-mark').count(),0);
 await tap(293,386); await tap(423,817);
 assert.equal(await page.locator('#selected summary').textContent(),'已選 2 處');
 await page.locator('#selected summary').click();
 await page.getByRole('button',{name:'移除：左大腿外側'}).click();
 assert.equal(await page.locator('#selected button').textContent(),'右胸內側（靠正中） ×');
 await page.locator('[data-view=B]').click();assert.equal(await svg.locator('[aria-selected=true]').count(),0);
 await page.locator('[data-view=F]').click();assert.equal(await svg.locator('[aria-selected=true]').count(),1);
 await page.locator('#language').click();
 await page.locator('#alternative summary').focus();await page.keyboard.press('Enter');
 assert(await page.locator('#picker').isVisible());
 await page.locator('#picker').selectOption('F:R:quads:whole');
 assert.equal(await page.locator('#status').textContent(),'Right middle thigh (front)');
 await page.locator('#alternative summary').click();
 await page.locator('#more summary').click();await page.getByRole('button',{name:'Draw an area'}).click();
 const p=await at(287,420); await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(p.x+10,p.y+12);await page.mouse.up();
 assert.equal(await svg.locator('.draw-stroke').count(),1);
 await page.getByRole('button',{name:'Back to tapping'}).click();
 assert.equal(await svg.getAttribute('data-mode'),'area');
 assert.equal(await storage(),store);
 console.log(engine.name(),width,height,'PASS','16 fixed locations, 108 direct torso taps, 24 direct arm-joint taps, 36 direct shoulder taps, 36 direct thigh taps, 12 direct knee taps, 12 boundary taps, 18 distinct limb lanes, outside tap, reverse side, undo, keyboard/draw, no storage');
 await page.close();
 }}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
