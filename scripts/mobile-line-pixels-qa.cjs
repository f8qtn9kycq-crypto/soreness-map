'use strict';
const storageIdle=require('./qa-storage-idle.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const modulePath=process.env.PLAYWRIGHT_MODULE_PATH||'playwright';
const {chromium,webkit}=require(modulePath);
const {PNG}=require(path.join(path.dirname(require.resolve(modulePath)),'../playwright-core/lib/utilsBundle.js'));
const draftKey='bodymap.draw.v3';
const rgb=s=>s.match(/\d+/g).map(Number);
const luminance=c=>c.map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[0.2126,0.7152,0.0722][i],0);
const contrast=(a,b)=>{const [low,high]=[luminance(a),luminance(b)].sort((x,y)=>x-y);return(high+0.05)/(low+0.05)};
const near=(a,b)=>b.every((v,i)=>Math.abs(v-a[i])<=8);
(async()=>{
 const results=[];
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{
   for(const [width,dpr,height] of [[320,2,720],[390,3,844],[412,2.625,915]]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,isMobile:true,hasTouch:true});
    for(const [part,x,y,zoom] of [['shoulder',216,298,'neck'],['foot',270,1402,'feet:R']]){
     await page.goto(new URL('/',process.env.APP_URL||'http://127.0.0.1:8784/').href);
     if(await page.locator('#clear').isEnabled())await page.locator('#clear').click();
     const g=page.locator('#tap-map');
     await g.scrollIntoViewIfNeeded();
     const xy=await g.evaluate((svg,xy)=>{const q=new DOMPoint(...xy).matrixTransform(svg.getScreenCTM());return[q.x,q.y]},[x,y]);
     await page.touchscreen.tap(...xy);
     await storageIdle(page);const original=await page.evaluate(key=>localStorage.getItem(key),draftKey);
     assert.equal(JSON.parse(JSON.parse(original).active[1]).draft.strokes.length,1);
     for(const severity of [0,5,7,10]){
      const raw=await page.evaluate(({key,original,severity})=>{
       const envelope=JSON.parse(original),draft=JSON.parse(envelope.active[1]);draft.draft.strokes[0].severity=severity;
       envelope.active[1]=JSON.stringify(draft);
       const raw=JSON.stringify(envelope);localStorage.setItem(key,raw);return raw;
      },{key:draftKey,original,severity});
      await page.reload();
      for(const theme of ['light','dark']){
       await page.emulateMedia({colorScheme:theme});await page.evaluate(theme=>window.SORENESS_THEME?.apply(theme),theme);
       for(const enlarged of [false,true]){
        if(enlarged){await page.locator('#tap-map-zoom').click();await page.locator('[data-zoom-slice="'+zoom+'"]').click();}
        await g.scrollIntoViewIfNeeded();
        const info=await g.locator('.selected-mark').evaluate(mark=>{
         const svg=mark.ownerSVGElement,m=mark.getScreenCTM(),length=mark.getTotalLength();
         const edge=mark.parentElement.querySelector('.selected-mark-edge');
         const skin=getComputedStyle(svg.querySelector(':scope>path')).fill;
         const line=getComputedStyle(mark).stroke,edgeColor=getComputedStyle(edge).stroke;
         const samples=[0.25,0.45,0.65].map(f=>{
          const a=mark.getPointAtLength(length*f-1),b=mark.getPointAtLength(length*f+1);
          const q=mark.getPointAtLength(length*f).matrixTransform(m),dx=b.x-a.x,dy=b.y-a.y,k=Math.hypot(dx,dy);
          return{x:q.x,y:q.y,nx:-dy/k,ny:dx/k};
         });
         return{samples,skin,line,edgeColor,edgeVisible:getComputedStyle(edge).display!=='none',sameGeometry:edge.getAttribute('d')===mark.getAttribute('d'),clipped:mark.closest('g[clip-path]')?.getAttribute('clip-path')==='url(#tap-body-clip)'};
        });
        assert(info.sameGeometry&&info.clipped);
        assert.deepEqual(rgb(info.skin),theme==='light'?[252,235,220]:[161,115,96]);
        assert.deepEqual(rgb(info.line),theme==='light'?[214,130,134]:[255,220,208]);
        assert.equal(info.edgeVisible,theme==='light');
        const contrastRatio=contrast(rgb(info.skin),rgb(info.edgeVisible?info.edgeColor:info.line));
        assert(contrastRatio>=3);
        const bytes=await page.screenshot(),png=PNG.sync.read(bytes),sx=png.width/width;
        const read=(x,y)=>[...png.data.slice((y*png.width+x)*4,(y*png.width+x)*4+3)];
        const measurements=info.samples.map(({x,y,nx,ny})=>{
         assert(x>=0&&x<width&&y>=0&&y<height,JSON.stringify({width,height,part,enlarged,x,y}));
         let line=0,edge=0;
         for(let t=-16;t<=16;t+=0.25){
          const px=Math.round((x+nx*t)*sx),py=Math.round((y+ny*t)*sx);
          if(px<0||py<0||px>=png.width||py>=png.height)continue;
          const c=read(px,py);
          if(near(c,rgb(info.line)))line+=0.25;
          else if(info.edgeVisible&&near(c,rgb(info.edgeColor)))edge+=0.25;
         }
         return{line,edge};
        });
        const thickness=measurements[1].line;
        const fact={engine:engine.name(),width,dpr,theme,part,severity,enlarged,thickness,edge:Math.max(...measurements.map(m=>m.edge)),contrastRatio};
        assert(thickness>=5&&thickness<=13,JSON.stringify(fact));
        if(info.edgeVisible)assert(fact.edge>=0.25,JSON.stringify(fact));
        assert.equal(await page.evaluate(key=>localStorage.getItem(key),draftKey),raw);
        results.push(fact);
        if(enlarged)await page.locator('#tap-map-zoom').click();
       }
      }
     }
    }
    await page.close();
   }
  }finally{await browser.close();}
 }
 fs.mkdirSync('output/playwright',{recursive:true});
 fs.writeFileSync('output/playwright/mobile-line-pixels.json',JSON.stringify(results,null,2));
 console.log('PASS actual screenshot pixels',results.length,'cases',Math.min(...results.map(r=>r.thickness)),Math.max(...results.map(r=>r.thickness)),'CSS px; minimum nominal contrast',Math.min(...results.map(r=>r.contrastRatio)).toFixed(2),'; synthetic draft unchanged by rendering');
})().catch(e=>{console.error(e);process.exitCode=1;});
