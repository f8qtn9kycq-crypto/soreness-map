'use strict';
const assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const storageIdle=require('./qa-storage-idle.cjs');
const url=new URL(process.env.APP_URL||'http://127.0.0.1:8770/');url.search='';
const load=page=>page.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load());
const raw=page=>page.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY));
async function tapCanonical(page,svg,view,x,y){
 await svg.scrollIntoViewIfNeeded();
 const pt=await svg.evaluate((s,[view,x,y])=>{
  const a=FREEHAND_ART.get(view,'reference-feet-v2'),xy=REFERENCE_WAIST.forward(a.waist,x,y),p=new DOMPoint(...xy).matrixTransform(s.getScreenCTM());return [p.x,p.y];
 },[view,x,y]);await page.touchscreen.tap(...pt);await storageIdle(page);
}
(async()=>{let result=0;
for(const e of [chromium,webkit]){const b=await e.launch();try{
 for(const width of [320,375,390])for(const theme of ['light','dark'])for(const lang of ['zh','en']){
  const p=await b.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url.href);
  if(lang==='en')await p.locator('#language').click();if(theme==='dark')await p.evaluate(()=>SORENESS_THEME.apply('dark'));
  const svg=p.locator('#tap-map');
  for(const [view,x,y,key] of [['F',201,705,'F:R:hipSide:whole'],['B',1088,578,'B:L:backWaistMiddle:whole']]){
   await p.locator('#area-record [data-view='+view+']').click();
   await tapCanonical(p,svg,view,x,y);
   const draft=(await load(p)).draft;
   assert.equal(draft.strokes.at(-1)?.area?.key,key,JSON.stringify({engine:e.name(),width,theme,lang,view,draft:draft.strokes.map(s=>s.area?.key)}));
   assert.equal(draft.strokes.at(-1).pose,'reference-feet-v2');
   const shape=await svg.evaluate((s,v)=>{
    const a=FREEHAND_ART.get(v,'reference-feet-v2'),canonical=s.querySelector('#tap-body-clip path'),display=s.querySelector('#tap-display-clip path'),mark=s.querySelector('.selected-mark'),layer=mark?.closest('g[clip-path]'),style=layer?getComputedStyle(layer).clipPath:null;
    const match=style?.match(/^url\((?:"([^"]+)"|'([^']+)'|([^)]*))\)$/),actual=match?new URL((match[1]||match[2]||match[3]).trim(),document.baseURI):null,doc=new URL(document.URL);
    return {outline:s.querySelector(':scope>path').getAttribute('d')===a.renderOutline,canonical:canonical.getAttribute('d')===a.outline,display:display.getAttribute('d')===a.renderClip,
      distinct:display.getAttribute('d')!==canonical.getAttribute('d'),attr:layer?.getAttribute('clip-path'),style,
      sameDocument:Boolean(actual&&actual.origin===doc.origin&&actual.pathname===doc.pathname&&actual.search===doc.search&&actual.hash==='#tap-display-clip'),
      samplesInside:Boolean(mark)&&[.25,.45,.65].every(f=>display.isPointInFill(mark.getPointAtLength(mark.getTotalLength()*f)))};
   },view);
   assert(shape.outline&&shape.canonical&&shape.display&&shape.distinct&&shape.sameDocument&&shape.samplesInside,JSON.stringify(shape));
   assert.equal(shape.attr,'url(#tap-display-clip)',JSON.stringify(shape));
  }
  const before=await raw(p);await p.reload();assert.equal(await raw(p),before,'reload does not migrate or mutate raw data');
  await p.locator('[data-tab=history]').click();assert.equal(await p.locator('#summary-current .summary-observation').count(),2);
  for(const view of ['F','B'])assert(await p.locator('#summary-current [data-summary-view='+view+'] .paint').count());
  assert.equal(await raw(p),before,'history display preserves raw');
  if(e===webkit&&width===320){
   await p.locator('[data-tab=record]').click();await p.locator('#clear').click();await storageIdle(p);await p.locator('#area-record [data-view=F]').click();
   await svg.evaluate(s=>s.addEventListener('pointerup',event=>{const q=new DOMPoint(event.clientX,event.clientY).matrixTransform(s.getScreenCTM().inverse()),a=FREEHAND_ART.get('F','reference-feet-v2'),u=REFERENCE_WAIST.inverse(a.waist,q.x,q.y);s.dataset.qaThigh=JSON.stringify([...s.querySelectorAll('.selection')].filter(n=>/F:L:(quads|adductors):whole/.test(n.dataset.zone)&&n.isPointInFill(new DOMPoint(...u))).map(n=>n.dataset.zone));},{once:true}));
   await tapCanonical(p,svg,'F',380,810);
   const actual=JSON.parse(await svg.getAttribute('data-qa-thigh')),draft=(await load(p)).draft;
   assert(actual.length>=1,'native point must be in a real thigh band');
   if(actual.length===1)assert.equal(draft.strokes[0]?.area?.key,actual[0],'do not silently assign the nominal tap to a different actual native area');
   else assert.equal(draft.strokes.length,0,'genuine overlap must not auto-assign');
  }
  assert.deepEqual(errors,[]);++result;console.log(e.name(),width,theme,lang,'PASS');await p.close();
 }
}finally{await b.close();}}
console.log('PASS',result,'waist canonical tap/reload/history layouts');
})().catch(e=>{console.error(e);process.exitCode=1});
