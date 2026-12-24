'use strict';
const storageIdle=require('./qa-storage-idle.cjs');
const {active,pose}=require('./qa-versioned-fixture.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=new URL(process.env.APP_URL||'http://127.0.0.1:8783/');url.search='';
const artifact='output/playwright';fs.mkdirSync(artifact,{recursive:true});
const profiles=[[320,640],[390,844],[412,915],[430,900],[900,430]].filter(([w,h])=>!process.env.AREA_QA_PROFILE||process.env.AREA_QA_PROFILE===w+'x'+h);
(async()=>{for(const engine of [chromium,webkit].filter(e=>!process.env.AREA_QA_ENGINE||e.name()===process.env.AREA_QA_ENGINE)){
 const browser=await engine.launch();try{
 for(const [width,height] of profiles){
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url.href);const svg=page.locator('#tap-map'),marks=svg.locator('.selected-mark'),candidates=page.locator('#tap-candidates');
 const xy=async(x,y)=>{await svg.scrollIntoViewIfNeeded();return svg.evaluate((s,xy)=>{const [x,y,active]=xy,view=document.querySelector('#area-record [data-view][aria-pressed=true]').dataset.view,art=active?FREEHAND_ART.get(view,'reference-feet-v2'):null,pt=art?.waist?REFERENCE_WAIST.forward(art.waist,x,y):[x,y],p=new DOMPoint(...pt).matrixTransform(s.getScreenCTM());return[p.x,p.y]},[x,y,active]);};
 await svg.evaluate(g=>g.addEventListener('pointerup',e=>{const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.getScreenCTM().inverse()),view=document.querySelector('#area-record [data-view][aria-pressed=true]').dataset.view,art=FREEHAND_ART.get(view,'reference-feet-v2'),revised=art?.waist&&g.querySelector(':scope>path').getAttribute('d')===art.renderOutline;const actual=revised?new DOMPoint(...REFERENCE_WAIST.inverse(art.waist,q.x,q.y)):q;g.dataset.lastInside=String((revised?g.querySelector('#tap-body-clip path'):g.querySelector(':scope>path')).isPointInFill(actual));g.dataset.lastCanonical=JSON.stringify([actual.x,actual.y]);g.dataset.lastHits=JSON.stringify([...g.querySelectorAll('.selection')].filter(n=>n.isPointInFill(actual)).map(n=>n.dataset.zone));}));
 const tap=async(x,y)=>page.touchscreen.tap(...await xy(x,y));
 const draft=async()=>{await storageIdle(page);return page.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load().draft);};
 const clear=async()=>{if((await draft()).strokes.length)await page.locator('#clear').click();};
 const choose=async(key,x,y)=>{await clear();await tap(x,y);let d=await draft();if(active&&engine===webkit&&width===900&&height===430&&key==='B:R:erector:whole'&&y===510&&!d.strokes.length&&await candidates.isVisible()){const hits=JSON.parse(await svg.getAttribute('data-last-hits')),actual=JSON.parse(await svg.getAttribute('data-last-canonical'));assert.equal(await svg.getAttribute('data-last-inside'),'true');assert(hits.includes(key)&&hits.includes('B:R:jLumbar:whole'),JSON.stringify({actual,hits}));assert.deepEqual(await candidates.locator('button').allTextContents(),['右腰背內側','右下背區域']);console.log('Native right lumbar genuine overlap',JSON.stringify({actual,hits}));await candidates.locator('button').first().click();d=await draft();}assert.equal(d.strokes.length,1,JSON.stringify({engine:engine.name(),width,height,key,choices:await candidates.innerText(),feedback:await page.locator('#tap-feedback').innerText(),status:await page.locator('#status').innerText(),localStatus:await page.locator('#tap-status').innerText()}));assert.equal(d.strokes[0].area.key,key);assert.equal(d.strokes[0].pose,pose);assert.equal(d.strokes[0].severity,null);assert.equal(await candidates.isVisible(),false);assert.equal(await page.locator('#editor').isVisible(),false);return d.strokes[0];};
 // Shoulder/neck split, head and center-neck cases live in issue24-browser-qa.cjs.
 await page.locator('#area-record [data-view=F]').click();
 for(const [x,y,part] of [[228,391,'chest:outer'],[258,391,'chest:center'],[286,391,'chest:inner'],[240,520,'obliques:whole'],[269,520,'abs:whole'],[290,520,'abs:inner'],[201,705,'hipSide:whole'],[201,760,'itBand:whole'],[254,810,'quads:whole'],[300,810,'adductors:whole'],[240,470,'lateralRibs:whole'],[258,1006,'jKnee:whole'],[239,979,'kneeOuter:whole'],[283,994,'kneeInner:whole'],[269,1043,'kneeBelow:whole'],[260,1320,'ankleOuter:whole'],[290,1320,'ankleInner:whole']]){
  for(const side of ['R','L']){if((height<500||width===320)&&y>970){await page.locator('#tap-map-zoom').click();await page.locator('#area-record [data-zoom-slice="'+(y<1200?'knee:':'ankle:')+side+'"]').click();}await choose('F:'+side+':'+part,side==='R'?x:640-x,y);if((height<500||width===320)&&y>970)await page.locator('#tap-map-zoom').click();}
 }
 // Preserve the original narrow rib-edge probe. WebKit rounds native pointer coordinates.
 await clear();await tap(235,458);
 if(!(await draft()).strokes.length){assert.equal(await candidates.locator('button').count(),1);assert.equal(await svg.getAttribute('data-last-inside'),'false','one-choice near-miss is only valid outside the silhouette');assert.match(await candidates.innerText(),/側肋/);}else assert.equal((await draft()).strokes[0].area.key,'F:R:lateralRibs:whole');
 // A real chest/sternum boundary still offers two choices; no data until confirmation.
 await clear();await tap(304,389);assert.equal((await draft()).strokes.length,0);assert.equal(await candidates.locator('button').count(),2);await candidates.locator('button').first().click();assert.equal((await draft()).strokes.length,1);
 await page.locator('#area-record [data-view=B]').click();
 // At a very small render scale WebKit truncates native touch coordinates.
 // If the delivered world point fell outside, retain a fail-closed no-mark outcome.
 if(active&&engine===webkit&&(width===320||width===900&&height===430)){
   await clear();await tap(1060,550);
   const d=await draft(),inside=await svg.getAttribute('data-last-inside');
   if(inside==='false')assert.equal(d.strokes.length,0);
   else assert.equal(d.strokes[0]?.area?.key,'B:L:backWaistSide:whole');
 }
 const waistSideX=active?1064:1060;
 for(const [x,y,part] of [[waistSideX,550,'backWaistSide'],[1088,550,'backWaistMiddle'],[1120,510,'erector'],[1019,705,'gluteMed'],[1065,700,'gluteMax'],[1120,700,'hipBackInner']])for(const side of ['L','R'])await choose('B:'+side+':'+part+':whole',side==='L'?x:2286-x,y);
 if(active&&engine===webkit&&width===900&&height===430)await choose('B:R:erector:whole',1166,490);
 // Persist distinct F/B + side observations; editing severity does not alter geometry.
 await clear();await page.locator('#area-record [data-view=F]').click();await tap(216,298);await page.locator('#area-record [data-view=B]').click();await tap(1246,303);
 let before=await draft();assert.equal(before.strokes.length,2);assert.notEqual(before.strokes[0].area.key,before.strokes[1].area.key);
 assert.deepEqual(before.strokes.map(s=>s.severity),[null,null]);
 await page.locator('#save').click();assert(await page.locator('#editor').isVisible());assert.match(await page.locator('#severity-value').innerText(),/未評分/);assert.equal(await page.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load().entries.length),0);
 await page.locator('#severity').press('Home');await page.locator('#close-editor').click();before=await draft();await page.reload();assert.deepEqual(await draft(),before);assert.equal(await page.locator('#editor').isVisible(),false);
 await page.locator('[data-tab=history]').click();assert.equal(await page.locator('#summary-current .paint').count(),2);assert.match(await page.locator('#summary-current').innerText(),/0\/10/);
 await page.locator('[data-tab=record]').click();await page.locator('[data-action=select]').nth(1).click();await page.locator('#severity').fill('7');await page.locator('#close-editor').click();await page.locator('#save').click();await storageIdle(page);await page.reload();await page.locator('[data-tab=history]').click();assert.equal(await page.locator('#history-list .paint').count(),2);
 const saved=await page.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load().entries);assert.deepEqual(saved[0].strokes.map(s=>s.severity),[0,7]);
 await page.locator('#backup-options').evaluate(e=>e.open=true);const dl=page.waitForEvent('download');await page.locator('#export-all').click();const file=await dl;const backup=JSON.parse(fs.readFileSync(await file.path(),'utf8'));assert.deepEqual(backup.drawEntries,saved);
 await page.setInputFiles('#import-file',{name:'roundtrip.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});await page.waitForFunction(()=>!document.querySelector('#import-file').value);assert.deepEqual(await page.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load().entries),saved);
 await page.locator('[data-tab=record]').click();await page.locator('#tap-more').evaluate(e=>e.open=true);await page.locator('#tap-more [data-mode=draw]').click();await page.locator('#drawing').scrollIntoViewIfNeeded();const line=await page.locator('#drawing').evaluate(g=>[[250,800],[250,850]].map(p=>{const q=new DOMPoint(...p).matrixTransform(g.getScreenCTM());return[q.x,q.y]}));await page.mouse.move(...line[0]);await page.mouse.down();await page.mouse.move(...line[1],{steps:8});await page.mouse.up();assert(!(await draft()).strokes[0].area);await page.locator('#return-to-area').click();assert.equal(await page.locator('#tap-map .recorded-freehand').count(),1);
 await page.locator('#clear').click();await page.locator('#area-undo button').click();assert.equal((await draft()).strokes.length,1);await clear();
 // Cancelled movement and a second finger must never create an area mark.
 const pos=await xy(216,298);await page.mouse.move(...pos);await page.mouse.down();await page.mouse.move(pos[0],pos[1]+35,{steps:5});await page.mouse.move(...pos);await page.mouse.up();assert.equal((await draft()).strokes.length,0);
 await svg.dispatchEvent('pointerdown',{pointerId:81,pointerType:'touch',isPrimary:true,button:0,clientX:pos[0],clientY:pos[1]});await svg.dispatchEvent('pointerdown',{pointerId:82,pointerType:'touch',isPrimary:false,button:0,clientX:pos[0]+20,clientY:pos[1]});await svg.dispatchEvent('pointerup',{pointerId:81,pointerType:'touch',isPrimary:true,button:0,clientX:pos[0],clientY:pos[1]});assert.equal((await draft()).strokes.length,0);
 if(engine===chromium){const cdp=await page.context().newCDPSession(page);const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});await send('touchStart',[{id:1,x:pos[0]-10,y:pos[1]},{id:2,x:pos[0]+10,y:pos[1]}]);await send('touchMove',[{id:1,x:pos[0]-30,y:pos[1]},{id:2,x:pos[0]+30,y:pos[1]}]);await send('touchEnd',[]);assert.equal((await draft()).strokes.length,0);await cdp.detach();}
 // Keyboard alternative and theme/language remain usable with no drag.
 await page.locator('#tap-alternative').evaluate(e=>e.open=true);await page.locator('#tap-picker').focus();await page.selectOption('#tap-picker','F:C:neckBase:whole');assert.equal((await draft()).strokes[0].area.key,'F:C:neckBase:whole');
 await page.locator('#language').click();assert.match(await page.locator('#stroke-list').innerText(),/center of neck/);
 await page.locator('#language').click();await clear();await page.locator('#tap-alternative').evaluate(e=>e.open=false);
 for(const theme of ['light','dark']){await page.emulateMedia({colorScheme:theme});await page.evaluate(theme=>SORENESS_THEME.apply(theme),theme);await page.locator('#tap-map-zoom').click();await page.locator('#area-record [data-zoom-slice=neck]').click();await tap(216,298);await page.screenshot({path:artifact+'/'+engine.name()+'-'+width+'-'+height+'-'+theme+'-neck.png',fullPage:true});await page.locator('#tap-map-zoom').click();await clear();}
 assert.deepEqual(errors,[]);await page.close();console.log('PASS',engine.name(),width,height,'home anatomy/touch/boundaries/persistence/backup/freehand/keyboard/themes');
 }
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
