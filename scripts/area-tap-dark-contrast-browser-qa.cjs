'use strict';
const A=require('node:assert/strict'),{chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const path=require('node:path');const {pathToFileURL}=require('node:url');
const current=path.resolve(__dirname,'../prototypes/area-tap.html'), baseline=process.env.BASELINE_DIR&&path.join(process.env.BASELINE_DIR,'prototypes/area-tap.html');
const url=process.env.PROTOTYPE_URL||pathToFileURL(current).href;
const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).map(Number).map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const cases=[['F',238,389,'F:R:chest:outer'],['F',181,353,'F:R:deltoid:whole'],['B',1105,1291,'B:L:achilles:whole']];
(async()=>{for(const e of [chromium,webkit]){const browser=await e.launch();try{for(const [width,height] of [[320,640],[390,844],[412,915]]){
 const samples={};for(const [id,theme,link] of [['light','light',url],['dark','dark',url],...(baseline?[['baseLight','light',pathToFileURL(baseline).href],['baseDark','dark',pathToFileURL(baseline).href]]:[])]){
  const page=await browser.newPage({colorScheme:theme,viewport:{width,height},isMobile:true,hasTouch:true});
  await page.goto(link);const g=page.locator('#map');
  const original=await page.evaluate(()=>JSON.stringify(localStorage));const rows=[];
  for(const [view,x,y,key] of cases){
   await page.locator('[data-view='+view+']').click();
   await g.scrollIntoViewIfNeeded();const q=await g.evaluate((el,xy)=>{const p=new DOMPoint(...xy).matrixTransform(el.getScreenCTM());return [p.x,p.y];},[x,y]);await page.touchscreen.tap(...q);
   const read=await g.evaluate(el=>{
    const skin=el.querySelector(':scope>path'),line=el.querySelector('.selected-mark'),label=document.querySelector('#selected button.remove'),bg=getComputedStyle(el).backgroundColor;
    return {skin:getComputedStyle(skin).fill,stroke:line&&getComputedStyle(line).stroke,sw:line&&getComputedStyle(line).strokeWidth,path:line?.getAttribute('d'),mark:line?.dataset.mark,shape:skin.getAttribute('d'),label:label?.textContent,foreground:label&&getComputedStyle(label).color,chip:label&&getComputedStyle(label).backgroundColor,bg};
   });
   A.equal(read.mark,key);A(read.label);rows.push(read);
   await page.locator('#selected button.remove').click();
  }
  A.equal(await page.evaluate(()=>JSON.stringify(localStorage)),original);
  samples[id]=rows;await page.close();
 }
 for(let i=0;i<3;i++){
  const dark=samples.dark[i],light=samples.light[i];
  for(const key of ['sw','path','mark','shape','label'])A.equal(dark[key],light[key]);
  A(ratio(dark.stroke,dark.skin)>=3);A(ratio(dark.stroke,dark.bg)>=3);A(ratio(dark.foreground,dark.chip)>=4.5);
  if(baseline){A.deepEqual(light,samples.baseLight[i]);A.equal(samples.baseDark[i].skin,light.skin);A.equal(samples.baseDark[i].stroke,light.stroke);}
 }
 console.log(JSON.stringify({engine:e.name(),width,points:3,darkContrast:+ratio(samples.dark[0].stroke,samples.dark[0].skin).toFixed(2),lightUnchanged:!!baseline}));
}}finally{await browser.close();}}})().catch(e=>{console.error(e);process.exitCode=1;});
