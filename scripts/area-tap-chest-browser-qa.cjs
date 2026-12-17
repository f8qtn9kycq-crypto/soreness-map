const assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH);
const url=require('node:url').pathToFileURL(process.argv[2]).href;
(async()=>{for(const [e,w,h] of [[chromium,412,915],[webkit,390,844]]){
 const b=await e.launch();try{const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true});
 await p.goto(url);const g=p.locator('#map'),mark=g.locator('.selected-mark'),list=p.locator('#candidates');const out=[];
 for(const zoom of [false,true]){
  if(zoom){await p.locator('#map-zoom').click();await p.locator('[data-zoom-slice=chest]').click();}
  for(const side of ['R','L'])for(const [id,x,y,expected] of [
    ['outer',228,391,'chest:outer'],['middle',258,391,'chest:center'],['inner',286,391,'chest:inner'],
    ['sternum',320,391,'sternum:whole'],['side ribs',235,458,'lateralRibs:whole'],
    ['left of sternum seam',303,389],['right of sternum seam',305,389],['chest before ribs',232,425],['ribs near chest',232,431]
  ]){
   if(id==='sternum'&&side==='L')continue;
   const px=side==='R'?x:640-x;
   await g.scrollIntoViewIfNeeded();
   const q=await g.evaluate((el,q)=>{const p=new DOMPoint(...q).matrixTransform(el.getScreenCTM());return [p.x,p.y];},[px,y]);await p.touchscreen.tap(...q);
   const m=await mark.count()?await mark.getAttribute('data-mark'):null;
   let geometry=null;
   if(m){geometry=await mark.evaluate((l,key)=>{
    const map=l.ownerSVGElement,s=map.querySelector('[data-zone="'+key+'"]'),t=l.getScreenCTM(),n=l.getTotalLength();
    return {pixels:+(n*Math.hypot(t.a,t.b)).toFixed(1),inside:!!s&&Array.from({length:31},(_,i)=>l.getPointAtLength(n*i/30)).every(pt=>s.isPointInFill(pt))};
   },m);}
   const choices=await list.isVisible()?await list.locator('button').allTextContents():[];
   const hit=await g.evaluate((el,xy)=>{const e=document.elementFromPoint(...xy);const z=new DOMPoint(...xy).matrixTransform(el.getScreenCTM().inverse());return {role:e?.id||e?.tagName,visible:el.querySelector(':scope > path').isPointInFill(z),x:z.x,y:z.y,status:document.querySelector('#status').textContent,feedback:document.querySelector('#feedback').textContent};},q);
   if(process.env.REQUIRE_CHEST==='1'&&id.includes('sternum seam')){
    assert.equal(m,null,JSON.stringify({side,id,zoom,m,hit}));
    assert(choices.length===2&&choices[0].includes('胸骨')&&choices[1].includes('胸內側'),JSON.stringify({side,id,zoom,choices}));
   }
   if(process.env.REQUIRE_CHEST==='1'&&id==='side ribs'){
    assert(m?.endsWith(':lateralRibs:whole')||choices.some(label=>label.includes('側肋')),JSON.stringify({side,id,zoom,m,hit,choices}));
   }
   if(process.env.REQUIRE_CHEST==='1'&&expected&&id!=='side ribs'){
    assert.equal(m?.split(':',2)[0],'F');
    assert(m?.endsWith(':'+expected)&&geometry?.inside,JSON.stringify({side,id,zoom,m,hit,geometry}));
    if(!zoom&&['outer','middle','inner'].includes(id))assert(geometry.pixels>9,JSON.stringify({side,id,geometry}));
   }
   out.push({zoom,side,id,m,expected,geometry,choices,hit});
   if(m)await p.locator('#selected button.remove').click();
  }
 }
 console.log(JSON.stringify({engine:e.name(),out}));}finally{await b.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
