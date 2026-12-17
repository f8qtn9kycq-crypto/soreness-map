'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=process.env.PROTOTYPE_URL||pathToFileURL(require('node:path').resolve(__dirname,'../prototypes/area-tap.html')).href;
(async()=>{
 for(const [engine,width,height] of [[chromium,412,915],[webkit,390,844]]){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});await page.goto(url);
   for(const view of ['F','B']){
    await page.locator('[data-view='+view+']').click();
    for(const local of [false,true]){
     const zoom=page.locator('#map-zoom');
     if(local){await zoom.click();await page.locator('[data-zoom-slice=neck]').click();}
     const scope=page.locator('#map');
     await scope.scrollIntoViewIfNeeded();
     const r=await scope.evaluate(svg=>{
      const outline=svg.querySelector(':scope > path'), min=svg.viewBox.baseVal,m=svg.getScreenCTM();
      const avg=svg.getBoundingClientRect();
      function input(x,y,id) {
       const p=new DOMPoint(x,y).matrixTransform(m);
       if(p.x<Math.max(avg.left,0)||p.x>Math.min(avg.right,innerWidth)||p.y<0||p.y>innerHeight)return null;
       const init={pointerId:id,pointerType:'touch',isPrimary:true,bubbles:true,button:0,clientX:p.x,clientY:p.y};
       const oldFeedback=document.querySelector('#feedback');
       oldFeedback.hidden=true;
       svg.dispatchEvent(new PointerEvent('pointerdown',init));svg.dispatchEvent(new PointerEvent('pointerup',init));
       const marks=svg.querySelectorAll('.selected-mark'),options=document.querySelector('#candidates'), feedback=document.querySelector('#feedback');
       const selectedOnly=svg.querySelector('.selection[aria-selected="true"][data-zone*=":head:"]');
       const outcome=marks.length?'marked':selectedOnly?'selectedOnly':!options.hidden&&options.querySelector('button')?'choice':!feedback.hidden?'help':'silent';
       document.querySelector('#selected button.remove')?.click();
       return outcome;
      }
      const gapPoints=[];const tally={marked:0,selectedOnly:0,choice:0,help:0,silent:0};const head={marked:0,selectedOnly:0,choice:0,help:0,silent:0};const outside={marked:0,selectedOnly:0,choice:0,help:0,silent:0};let id=1;
      for(let y=Math.ceil(min.y/17)*17+4;y<min.y+min.height;y+=17)for(let x=Math.ceil(min.x/17)*17+7;x<min.x+min.width;x+=17){
       const isBody=outline.isPointInFill(new DOMPoint(x,y));
       if(!isBody&&(id%9!==0)){id++;continue;}
       const outcome=input(x,y,id++);if(!outcome)continue;
       if(isBody){tally[outcome]++;if(y<338)head[outcome]++;if(outcome==='help'||outcome==='silent')gapPoints.push([x,y]);}
       else outside[outcome]++;
      }
      return {tally,head,outside,gapPoints};
     });
     console.log(JSON.stringify({engine:engine.name(),view,local,...r}));
     if(process.env.STRICT_GRID==='1'){
      const all=Object.values(r.tally).reduce((a,b)=>a+b,0);
      assert(r.tally.marked>0&&r.tally.silent===0,'inside touch did not respond');
      assert((r.tally.marked+r.tally.selectedOnly+r.tally.choice)/all>=.98,'more than 2% of sampled body points do not reach any choice');
      assert.equal(r.outside.marked+r.outside.selectedOnly,0,'outside tap selected a body area without confirmation');
      if(local)assert.equal(r.head.help,0,'head/neck has inside gaps with no option when zoomed');
     }
     if(local)await zoom.press('Escape');
    }
   }
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});

