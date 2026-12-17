// Samples current SVG regions; this is not physical-device or clinical evidence.
const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=process.argv[2]?pathToFileURL(process.argv[2]).href:(process.env.PROTOTYPE_URL||'http://127.0.0.1:8766/prototypes/area-tap.html');
(async()=>{let all=[];for(const engine of [chromium,webkit]){const b=await engine.launch();for(const width of [320,375,390]){const p=await b.newPage({viewport:{width,height:664},hasTouch:true});await p.goto(url);for(const v of ['F','B']){
await p.locator('[data-view='+v+']').click();
const a=await p.locator('#map').evaluate(svg=>{
 const body=svg.querySelector(':scope > path'),m=svg.getScreenCTM(),rows=[];
 for(const q of svg.querySelectorAll('[data-zone]')){
  const key=q.dataset.zone,b=q.getBBox();
  const hit=(x,y)=>{const pt=new DOMPoint(x,y);return q.isPointInFill(pt)&&body.isPointInFill(pt);};
  let best=null;
  for(const f of [.50,.40,.60,.30,.70,.20,.80]) {
   const y=b.y+b.height*f;let start,prev,runs=[];
   for(let x=b.x;x<=b.x+b.width;x+=.5) {
    if(hit(x,y)){if(start===undefined)start=x;prev=x;}
    else if(start!==undefined){runs.push([start,prev]);start=undefined;}
   }
   if(start!==undefined)runs.push([start,prev]);
   for(const [lo,hi] of runs)if(!best||hi-lo>best.hi-best.lo)best={y,lo,hi};
  }
  if(!best){rows.push([key,'geometry-miss',null]);continue;}
  for(const f of [.25,.50,.75]){
   const x=best.lo+(best.hi-best.lo)*f,y=best.y,pt=new DOMPoint(x,y).matrixTransform(m);
   const opts={bubbles:true,pointerId:7,pointerType:'touch',isPrimary:true,clientX:pt.x,clientY:pt.y,button:0};
   svg.dispatchEvent(new PointerEvent('pointerdown',opts));svg.dispatchEvent(new PointerEvent('pointerup',opts));
   const marks=Array.from(svg.querySelectorAll('.selected-mark'),m=>m.dataset.mark);
   const result=marks.length===1&&(marks[0]===key||marks[0].startsWith(key+':'))?'correct':marks.length?'other':!document.querySelector('#candidates').hidden?'choose':'none';
   rows.push([key,result,marks[0]??null,Math.round(x*10)/10,y,f]);
   if(marks.length)document.querySelector('#selected button.remove')?.click();
  }
 }
 return rows;
});
all.push(...a.map(x=>[engine.name(),width,...x]));
}await p.close()}await b.close()}console.log(JSON.stringify(all));})().catch(e=>{console.error(e);process.exitCode=1});
