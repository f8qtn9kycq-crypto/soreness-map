'use strict';
const assert=require('node:assert/strict');const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');const path=require('node:path');
const url=d=>pathToFileURL(path.resolve(d,'prototypes/area-tap.html')).href;
const base=process.env.BASELINE_DIR;const target=path.resolve(__dirname,'..');
async function run(page,dir,probes){
 await page.goto(url(dir));
 const all=[];
 for(const view of ['F','B']){
  await page.locator('[data-view='+view+']').click();
  for(const zoom of ['', 'L','R']){
   if(zoom){await page.locator('#map-zoom').click();await page.locator('[data-zoom-slice="'+(view==='F'?'ankle':'heel')+':'+zoom+'"]').click();}
   const svg=page.locator('#map');await svg.scrollIntoViewIfNeeded();
   const stats=await svg.evaluate((g,{view,zoom,base})=>{
    const key=view+':'+zoom, coords=base?.[key]??[], outline=g.querySelector(':scope > path'), m=g.getScreenCTM(), bb=g.getBoundingClientRect();
    const shapes=[...g.querySelectorAll('.selection')].filter(x=>/:(achilles|jAnkle|ankleInner|ankleOuter):/.test(x.dataset.zone));let id=0;
    if(!base)for(const shape of shapes){
     const b=shape.getBBox();
     for(let i=0;i<16;i++)for(let j=0;j<16;j++){
      const x=b.x-22+(b.width+44)*i/15,y=b.y-15+(b.height+30)*j/15;
      if(outline.isPointInFill(new DOMPoint(x,y)))continue;
      const p=new DOMPoint(x,y).matrixTransform(m);
      if(p.x<bb.left+1||p.x>Math.min(bb.right,innerWidth)-1||p.y<1||p.y>innerHeight-1)continue;
      if(!coords.some(([xx,yy])=>Math.abs(xx-x)<.3&&Math.abs(yy-y)<.3))coords.push([x,y]);
     }
    }
    const results=coords.map(([x,y])=>{
     const p=new DOMPoint(x,y).matrixTransform(m), opt=document.querySelector('#candidates');
     const init={pointerId:++id,pointerType:'touch',isPrimary:true,bubbles:true,button:0,clientX:p.x,clientY:p.y};
     for(const type of ['pointerdown','pointerup'])g.dispatchEvent(new PointerEvent(type,init));
     const labels=opt.hidden?[]:[...opt.querySelectorAll('button')].map(x=>x.textContent);
     const count=g.querySelectorAll('.selected-mark').length;let selected=null;
     if(labels.length&&labels.every(x=>/腳跟|踝/.test(x))){opt.querySelector('button').click();selected=g.querySelector('.selected-mark')?.dataset.mark;}
     document.querySelector('#selected button.remove')?.click();
     return {labels,count,selected};
    });
    return {key,coords,results};
   },{view,zoom,base:probes});
   all.push(stats);if(zoom)await page.locator('#map-zoom').press('Escape');
  }
 }
 return all;
}
(async()=>{for(const [e,width,height] of [[chromium,412,915],[webkit,390,844]]){
 const b=await e.launch();try{const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
 const x=await run(p,base),probes=Object.fromEntries(x.map(y=>[y.key,y.coords])),y=await run(p,target,probes);
 const info={engine:e.name(),before:0,after:0,points:0,outsideAutomatic:0};
 for(let i=0;i<x.length;i++){assert.equal(x[i].results.length,y[i].results.length);
 for(let j=0;j<x[i].results.length;j++){const old=x[i].results[j], now=y[i].results[j];info.points++;if(old.selected)info.before++;if(now.selected){info.after++;assert.match(now.selected,/:(achilles|jAnkle|ankleInner|ankleOuter):/);} info.outsideAutomatic+=now.count;}}
 assert.equal(info.outsideAutomatic,0);assert(info.after>info.before);console.log(JSON.stringify(info));
 }finally{await b.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
