const assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH);
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(process.argv[2]).href;
(async()=>{for(const [e,width,height] of [[chromium,412,915],[webkit,390,844]]){
 const browser=await e.launch();try{
 const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
 await page.goto(url);await page.locator('[data-view=B]').click();
 const svg=page.locator('#map'),mark=svg.locator('.selected-mark'), out=[];
 for(const zoom of [false,true]){
  if(zoom){await page.locator('#map-zoom').click();await page.locator('[data-zoom-slice=back]').click();}
  for(const side of ['L','R'])for(const [col,x,y] of [['upper core',1118,400],['scapular seam+',1118,418.5],['scapular seam-',1118,419.5],['lower core',1118,439],['spine core',1138,402],['spine edge',1129,402]]){
   const px=side==='L'?x:2286-x;
   await svg.scrollIntoViewIfNeeded();const point=await svg.evaluate((e,args)=>{const p=new DOMPoint(...args).matrixTransform(e.getScreenCTM());return [p.x,p.y];},[px,y]);
   await page.touchscreen.tap(...point);
   const m=await mark.count()?await mark.getAttribute('data-mark'):null;
   const options=await page.locator('#candidates').isVisible()?await page.locator('#candidates button').allTextContents():[];
   const expected={'upper core':'rhomboid','lower core':'gaohuang','spine core':'jThoracic'}[col];
   if(expected){assert.equal(m,['B',side,expected,'whole'].join(':'));assert.deepEqual(options,[]);}
   else {
    assert.equal(m,null,JSON.stringify({side,zoom,col,m}));assert.equal(options.length,2);
    const ids=col==='spine edge'?['rhomboid','jThoracic']:['rhomboid','gaohuang'];
    for(let i=0;i<2;i++){
     if(i)await page.touchscreen.tap(...point);
     await page.locator('#candidates button').nth(i).click();
     assert.equal(await mark.getAttribute('data-mark'),['B',side,ids[i],'whole'].join(':'));
     await page.locator('#selected button.remove').click();
    }
   }
   out.push({zoom,side,col,m,options});if(m)await page.locator('#selected button.remove').click();
  }
 }
 console.log(JSON.stringify({engine:e.name(),out}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
