'use strict';
const assert=require('node:assert/strict');
const storageIdle=require('./qa-storage-idle.cjs');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=new URL('/',process.env.APP_URL||'http://127.0.0.1:8783/').href;
const snapshots={
 light:{body:['rgb(252, 235, 220)','rgb(114, 89, 76)'],areaMark:'rgb(196, 109, 115)'},
 dark:{body:['rgb(161, 115, 96)','rgb(223, 178, 153)'],areaMark:'rgb(255, 220, 208)'},
};
const readPaint=path=>path.evaluate(e=>[getComputedStyle(e).fill,getComputedStyle(e).stroke]);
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
     assert.equal((await readPaint(tap.locator('.selected-mark')))[1],snapshots[theme].areaMark,'tap cues keep their shade');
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
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),width,theme,locale);
    await page.close();
   }
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
