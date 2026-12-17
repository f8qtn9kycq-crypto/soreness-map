const assert=require('node:assert/strict');const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH);
const {pathToFileURL}=require('node:url'); const url=pathToFileURL(process.argv[2]).href;
const test=process.env.REQUIRE_HIP==='1';
(async()=>{for(const [e,width,height] of [[chromium,412,915],[webkit,390,844]]){
 const browser=await e.launch();try{
 const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
 await page.goto(url);const svg=page.locator('#map'),mark=svg.locator('.selected-mark'),out=[];
 for(const [v,axis,x,seam,hip] of [['F',320,201,725.5,'hipSide'],['B',1143,1019,738.5,'gluteMed']]){
  await page.locator('[data-view='+v+']').click();
  for(const zoom of [false,true]){
   if(zoom){await page.locator('#map-zoom').click();await page.locator('[data-zoom-slice=upper]').click();}
   for(const left of [true,false]){
    const side=v==='F'?(left?'R':'L'):(left?'L':'R');const px=left?x:2*axis-x;
    const tap=async (y)=>{await svg.scrollIntoViewIfNeeded();const point=await svg.evaluate((e,args)=>{const p=new DOMPoint(...args).matrixTransform(e.getScreenCTM());return [p.x,p.y];},[px,y]);await page.touchscreen.tap(...point);};
    const clear=async()=>{const n=page.locator('#selected button.remove');if(await n.count())await n.click();};
    for(const [kind,y] of [['hip',seam-20],['seam+',seam-1],['seam-',seam+1],['thigh',seam+25]]){
     await tap(y);const m=await mark.count()?await mark.getAttribute('data-mark'):null;
     const list=page.locator('#candidates button'),options=await page.locator('#candidates').isVisible()?await list.allTextContents():[];
     const prefix=v+':'+side+':';
     if(test){
      if(kind.startsWith('seam')){assert.equal(m,null,JSON.stringify({v,zoom,side,kind,m,options}));assert.equal(options.length,2,JSON.stringify({v,zoom,side,kind,m,options}));
       for(const [i,id] of [hip,'itBand'].entries()){if(i)await tap(y);await list.nth(i).click();assert.equal(await mark.getAttribute('data-mark'),prefix+id+':whole');await clear();}
      }else{assert.equal(m,prefix+(kind==='hip'?hip:'itBand')+':whole',JSON.stringify({v,zoom,side,kind,m,options}));assert.deepEqual(options,[]);}
     }
     out.push({v,zoom,side,kind,m,options});await clear();
    }
   }
   if(zoom)await page.locator('#map-zoom').press('Escape');
  }
 }
 console.log(JSON.stringify({engine:e.name(),out}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
