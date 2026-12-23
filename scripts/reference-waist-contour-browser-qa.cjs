'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=new URL(process.env.APP_URL||'http://127.0.0.1:8770/');url.search='';
(async()=>{for(const engine of [chromium,webkit]){
 const browser=await engine.launch();try{
 const page=await browser.newPage({viewport:{width:375,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url.href);
 const result=await page.evaluate(()=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.style.cssText='position:fixed;top:-10000px;width:1px;height:1px';document.body.append(svg);
  const path=d=>{const el=document.createElementNS(svg.namespaceURI,'path');el.setAttribute('d',d);svg.append(el);return el;};
  const edge=(p,axis,y,dir)=>{let lo=15,hi=16;while(hi<160&&p.isPointInFill(new DOMPoint(axis+dir*hi,y))){lo=hi;hi++;}
   while(hi-lo>.01){const m=(lo+hi)/2;if(p.isPointInFill(new DOMPoint(axis+dir*m,y)))lo=m;else hi=m;}return lo;};
  const width=(p,axis,y)=>edge(p,axis,y,-1)+edge(p,axis,y,1);
  const r={};
  for(const [view,axis] of [['F',320],['B',1143]]){
   const a=FREEHAND_ART.get(view,'reference-feet-v2'),p=path(a.renderOutline),shoulder=width(p,axis,324);
   const waist=Array.from({length:116},(_,i)=>[450+i,width(p,axis,450+i)]).sort((a,b)=>a[1]-b[1])[0];
   const hip=Array.from({length:106},(_,i)=>[625+i,width(p,axis,625+i)]).sort((a,b)=>b[1]-a[1])[0];
   const slopes=[-1,1].map(dir=>Array.from({length:30},(_,i)=>{const y=505+i*5;return (edge(p,axis,y,dir)-edge(p,axis,y-5,dir))/5;}));
   r[view]={waistY:waist[0],ratios:[waist[1]/shoulder,hip[1]/shoulder],waistHip:waist[1]/hip[1],slopes};
  }
  svg.remove();return r;
 });
 for(const [view,target] of [['F',[.544,.806]],['B',[.517,.824]]]){
  result[view].ratios.forEach((ratio,i)=>assert(Math.abs(ratio-target[i])<.003,JSON.stringify({view,ratio,target:target[i]})));
 }
 assert(Math.abs(result.B.waistY-500)<=3);
 for(const slopes of result.B.slopes){
  // Actual contour must widen smoothly from its waist, with a single broad
  // rise; the old 560–590 fall-then-sharp-rebound made a visible double bump.
  assert(Math.max(...slopes)<.56,JSON.stringify(slopes));
  const postPeak=slopes.slice(slopes.indexOf(Math.max(...slopes)));
  assert(postPeak.every(x=>x>0),JSON.stringify(slopes));
  assert(postPeak.slice(1).every((x,i)=>x-postPeak[i]<.04),JSON.stringify(slopes));
 }
 assert.deepEqual(errors,[]);console.log('PASS',engine.name(),JSON.stringify(result));await page.close();
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
