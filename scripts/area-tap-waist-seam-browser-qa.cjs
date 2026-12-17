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
  if(zoom){await page.locator('#map-zoom').click();await page.locator('[data-zoom-slice=upper]').click();}
  for(const side of ['L','R'])for(const [col,x,y] of [['upper core',1088,578],['seam upper',1088,596],['seam lower',1088,600],['lower core',1088,633],['outer seam',1060,598],['inner seam',1124,598]]){
   const px=side==='L'?x:2286-x;
   await svg.scrollIntoViewIfNeeded();const point=await svg.evaluate((e,args)=>{const p=new DOMPoint(...args).matrixTransform(e.getScreenCTM());return [p.x,p.y];},[px,y]);
   await page.touchscreen.tap(...point);
   const m=await mark.count()?await mark.getAttribute('data-mark'):null;
   const options=await page.locator('#candidates').isVisible()?await page.locator('#candidates button').allTextContents():[];
   const expected={'upper core':['backWaistMiddle'],'lower core':['gluteMax'],'seam upper':['backWaistMiddle','gluteMax'],'seam lower':['backWaistMiddle','gluteMax'],'outer seam':['backWaistSide','gluteMed'],'inner seam':['erector','hipBackInner']}[col];
   if(expected.length===1){assert.equal(m,['B',side,expected[0],'whole'].join(':'),JSON.stringify({zoom,side,col,m,options}));assert.deepEqual(options,[]);}
   else {
    assert.equal(m,null,JSON.stringify({zoom,side,col,m,options}));assert.equal(options.length,2,JSON.stringify({zoom,side,col,m,options}));
    for(let i=0;i<2;i++){
     if(i)await page.touchscreen.tap(...point);
     await page.locator('#candidates button').nth(i).click();
     assert.equal(await mark.getAttribute('data-mark'),['B',side,expected[i],'whole'].join(':'));
     await page.locator('#selected button.remove').click();
    }
   }
   out.push({zoom,side,col,m,options});if(m)await page.locator('#selected button.remove').click();
  }
 }
 console.log(JSON.stringify({engine:e.name(),out}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
