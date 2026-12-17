const A=require('node:assert/strict'),{chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../prototypes/area-tap.html')).href;
(async()=>{for(const e of [chromium,webkit]){const b=await e.launch();try{for(const [width,height,large] of [[320,640,true],[390,844,false],[412,915,false]]){
const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
await p.goto(url);if(large)await p.addStyleTag({content:'body{font-size:200%}button,select{font-size:1em}.muted{font-size:.875em}'});
const g=p.locator('#map'),l=p.locator('#candidates'),sel=p.locator('#selected');
const tapping=async(x,y)=>{const q=await g.evaluate((el,q)=>{const p=new DOMPoint(...q).matrixTransform(el.getScreenCTM());return [p.x,p.y];},[x,y]);await p.touchscreen.tap(...q);};
const maps=()=>g.locator('.selected-mark').evaluateAll(es=>es.map(x=>x.dataset.mark));
const sternum=['F:C:sternum:whole'];
const active=async()=>{A(await l.isVisible());A.equal(await l.locator('button').count(),2);A.deepEqual(await maps(),sternum);};
const opens=async()=>{await tapping(184,338.6);await active();};
const fit=async()=>{const f=await l.evaluate(el=>{const b=el.getBoundingClientRect();return {shown:b.y>=0&&b.bottom<=innerHeight, fraction:b.height/innerHeight,taps:[...el.querySelectorAll('button')].every(n=>{const r=n.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.height>=44&&(hit===n||n.contains(hit));})};});A(f.shown&&f.taps&&f.fraction<=.51,JSON.stringify(f));};
await tapping(320,389);A.deepEqual(await maps(),sternum);
await opens();await tapping(315,138);A(!(await l.isVisible()));A.deepEqual(await maps(),sternum);A.equal(await sel.locator('.remove').count(),2);
await tapping(315,138);await opens();await p.locator('[data-view=B]').tap();A(!(await l.isVisible()));A.deepEqual(await maps(),[]);A.equal(await sel.locator('.remove').count(),1);
await p.locator('[data-view=F]').tap();A.deepEqual(await maps(),sternum);await opens();
const labels=await l.locator('button').allTextContents();await fit();
for(const size of [{width:height,height:width},{width,height}]){await p.setViewportSize(size);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await active();await fit();A.deepEqual(await l.locator('button').allTextContents(),labels);}
await l.locator('button').last().tap();A.deepEqual(await maps(),[...sternum,'F:R:deltoid:whole']);A(!(await l.isVisible()));
console.log(JSON.stringify({engine:e.name(),width,height,large,dismissal:'pass',rotation:'pass'}));await p.close();
}}finally{await b.close();}}})().catch(e=>{console.error(e);process.exitCode=1;});
