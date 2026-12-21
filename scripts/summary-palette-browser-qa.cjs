'use strict';
const assert=require('node:assert/strict');
const storageIdle=require('./qa-storage-idle.cjs');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=new URL('/',process.env.APP_URL||'http://127.0.0.1:8783/').href;
const snapshots={
 light:{body:['rgb(252, 235, 228)','rgb(114, 89, 76)'],areaMark:'rgb(216, 98, 98)'},
 dark:{body:['rgb(158, 116, 105)','rgb(223, 178, 153)'],areaMark:'rgb(255, 220, 217)'},
};
const readPaint=path=>path.evaluate(e=>[getComputedStyle(e).fill,getComputedStyle(e).stroke]);
const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).map(Number).map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
function checkContrast(mark,...backgrounds){
 for(const bg of backgrounds){
  const a=luminance(mark),b=luminance(bg);
  assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=3,`${mark} must contrast 3:1 with ${bg}`);
 }
}
async function checkDraw(page,theme){
 const drawUrl=new URL(url);drawUrl.searchParams.set('record','draw');
 await page.goto(drawUrl.href);
 const draw=page.locator('#drawing');
 for(const view of ['F','B']){
  await page.locator(`#view-controls [data-value=${view}]`).click();
  await draw.scrollIntoViewIfNeeded();
  const [skin]=await readPaint(draw.locator('#body-outline'));
  const bg=await draw.evaluate(e=>getComputedStyle(e.parentElement).backgroundColor);
  assert.equal(skin,snapshots[theme].body[0],'freehand canvas shares the record/summary skin');
  const point=await draw.evaluate(svg=>{
   const [x,y,w,h]=svg.getAttribute('viewBox').split(' ').map(Number);
   const silhouette=svg.querySelector('#body-clip > path'),matrix=svg.getScreenCTM();
   for(const f of [.5,.45,.55,.4,.6])for(const g of [.38,.4,.42]){
    const local=new DOMPoint(x+w*f,y+h*g);
    const p=local.matrixTransform(matrix);
    const end=new DOMPoint(p.x,p.y+12).matrixTransform(matrix.inverse());
    if(silhouette.isPointInFill(local)&&silhouette.isPointInFill(end))return [p.x,p.y];
   }
   return null;
  });
  assert.ok(point,'an interior stroke can be drawn on this surface');
  await page.mouse.move(...point);await page.mouse.down();
  await page.mouse.move(point[0],point[1]+12,{steps:3});
  const preview=draw.locator('#preview');
  assert.match(await preview.getAttribute('d'),/^M.*L/);
  const [,red]=await readPaint(preview);
  assert.equal(red,snapshots[theme].areaMark);
  assert.equal(await preview.evaluate(e=>getComputedStyle(e).opacity),'1');
  assert.equal(await draw.locator('.paint-outline').count(),0,'unscored drawing gesture has no outer line');
  checkContrast(red,skin,bg);
  await page.mouse.up();await storageIdle(page);
  const draft=(await store(page)).draft;
  assert.equal(draft.strokes.length,view==='F'?1:2);
  assert.equal(draft.strokes.at(-1).view,view);
  assert.ok(draft.strokes.at(-1).points.length>1);
  assert.notEqual((await readPaint(draw.locator('.paint[data-stroke]').last()))[1],red,'saved score colors retain a separate meaning');
 }
}
const outline=(parent,view)=>parent.locator('[data-summary-view='+view+'] > .outline');
const decorations=(container,selector)=>container.locator(selector).evaluateAll(es=>es.map(e=>[e.getAttribute('d'),getComputedStyle(e).fill,getComputedStyle(e).stroke]));
const store=page=>page.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load());
async function choose(page,view,id){
 await page.locator('#area-record [data-view='+view+']').click();
 await page.locator('#tap-alternative').evaluate(e=>e.open=true);
 await page.selectOption('#tap-picker',id);
 await storageIdle(page);
}
async function checkMap(page,scope,theme){
 for(const view of ['F','B']){
  const data=await outline(scope,view).getAttribute('d');
  assert.ok(data?.startsWith('M'),'outline remains visibly authored');
  assert.deepEqual(await readPaint(outline(scope,view)),snapshots[theme].body,'summary outline uses recording skin and contour');
  const region=scope.locator('[data-summary-view='+view+']');
  assert.ok(await region.locator('.paint').count());
 }
}
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{
   for(const width of [320,375,390])for(const theme of ['light','dark'])for(const locale of ['zh','en']){
    const page=await browser.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    if(locale==='en')await page.locator('#language').click();
    if(theme==='dark'){await page.locator('#tap-more > summary').click();await page.locator('#theme-toggle').click();}
    const tap=page.locator('#tap-map'),current=page.locator('#summary-current'),history=page.locator('#history-list');
    await page.locator('[data-tab=history]').click();
    assert.equal(await current.locator('.summary-map').count(),0,'empty draft has no map');
    assert.match(await history.innerText(),locale==='en'?/No|yet/i:/無|目前|還沒|尚無/);
    await page.locator('[data-tab=record]').click();
    const maps={};
    for(const [view,id] of [['F','F:C:neckBase:whole'],['B','B:L:backWaistMiddle:whole']]){
     await choose(page,view,id);
     maps[view]={d:await tap.locator(':scope>path').getAttribute('d'),detail:await decorations(tap,':scope > .on-body:not([clip-path]) path:not(.selection):not([aria-hidden=true])')};
     assert.deepEqual(await readPaint(tap.locator(':scope>path')),snapshots[theme].body,'recording palette unchanged');
     const [,red]=await readPaint(tap.locator('.selected-mark'));
     assert.equal(red,snapshots[theme].areaMark,'tap cues use the reference-aligned red');
     assert.equal(await tap.locator('.selected-mark').evaluate(e=>getComputedStyle(e).opacity),'1');
     assert.equal(await tap.locator('.selected-mark-edge').evaluate(e=>getComputedStyle(e).display),'none');
     checkContrast(red,snapshots[theme].body[0],await tap.evaluate(e=>getComputedStyle(e).backgroundColor));
    }
    const unrated=(await store(page)).draft;
    await page.locator('[data-tab=history]').click();
    await checkMap(page,current,theme);
    for(const view of ['F','B']){
     const svg=current.locator('[data-summary-view='+view+']');
     assert.equal(await outline(current,view).getAttribute('d'),maps[view].d);
     const decoration=await decorations(svg,':scope > path:not(.outline), :scope > g:not([clip-path]) path:not(.paint):not(.summary-hit)');
     assert.deepEqual(decoration,maps[view].detail,'body decoration is unchanged, including its colors');
     assert.equal((await readPaint(svg.locator('.paint.unrated')))[1],'rgb(140, 140, 140)');
    }
    assert.deepEqual((await store(page)).draft,unrated,'viewing summary does not change data');
    const last=current.locator('[data-summary-view=B] [data-summary-stroke]');
    await last.focus();await last.press('Enter');
    assert.ok(await page.locator('#editor').isVisible(),'summary keyboard action preserves edit affordance');
    await page.locator('#severity').fill('8');await page.locator('#close-editor').click();
    await page.locator('[data-action=select]').first().click();
    await page.locator('#severity').fill('2');await page.locator('#close-editor').click();
    const rated=(await store(page)).draft;
    await page.locator('[data-tab=history]').click();
    const ratedColors=await current.locator('.paint').evaluateAll(es=>es.map(e=>getComputedStyle(e).stroke));
    assert.equal(ratedColors.length,2);assert.notEqual(ratedColors[0],ratedColors[1],'retain distinct severity colors');
    assert.deepEqual((await store(page)).draft,rated);
    await page.locator('[data-tab=record]').click();await page.locator('#save').click();await storageIdle(page);
    const saved=(await store(page)).entries;
    assert.equal(saved.length,1);assert.deepEqual(saved[0].strokes,rated.strokes);
    await page.reload();await page.locator('[data-tab=history]').click();
    await checkMap(page,history,theme);
    assert.deepEqual(await history.locator('.paint').evaluateAll(es=>es.map(e=>getComputedStyle(e).stroke)),ratedColors);
    assert.equal(await history.locator('[data-summary-stroke]').count(),0);
    assert.deepEqual((await store(page)).entries,saved);
    await page.evaluate(()=>localStorage.removeItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY));
    await checkDraw(page,theme);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),width,theme,locale);
    await page.close();
   }
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
