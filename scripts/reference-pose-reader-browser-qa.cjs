'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const D=require('../assets/freehand-data.js');
const url=new URL(process.env.APP_URL||'http://127.0.0.1:8844/');
const base={date:'2026-12-20',workout:''},area={key:'B:L:jFoot:whole',label:['左足','Left foot']};
const stroke={id:'synthetic-v2-stroke',view:'B',artVersion:'surface-v1',points:[[.41,.952],[.422,.969]],width:.013,severity:4,part:null,note:'',pose:'reference-feet-v2',area};
const draft={...base,strokes:[stroke]},entry={id:'synthetic-v2-entry',...draft};
const before=new Map(),temp=D.createStore({getItem:k=>before.get(k)??null,setItem:(k,v)=>before.set(k,v)});
assert(temp.saveEntry(entry).ok);assert(temp.saveDraft(draft).ok);
const seed={k:D.VERSIONED_STORAGE_KEY,raw:JSON.stringify({v:3,legacy:[null,null],active:[D.KEYS.entries,D.KEYS.draft].map(k=>before.get(k)??null)})};
(async()=>{for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{for(const width of [320,390,412]){
  const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('/?localFootPose=reference-feet-v2',url).href);
  await page.locator('#area-record [data-view=B]').click();
  assert.equal(await page.locator('#tap-map').getAttribute('viewBox'),'756 0 774 1448');
  assert.equal(await page.locator('#record').evaluate(el=>el.inert),false);
  await page.locator('[data-tab=history]').click();await page.locator('#backup-options').evaluate(el=>{el.open=true;});
  const raw=await page.evaluate(k=>localStorage.getItem(k),seed.k);
  await page.locator('#import-file').setInputFiles({name:'synthetic-v2.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(D.makeBackup([],[entry],draft)))});
  await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.length>0);
  assert.match(await page.locator('#backup-status').innerText(),/目前只能查看|read-only/);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),seed.k),raw);
  await page.evaluate(({k,raw})=>localStorage.setItem(k,raw),seed);
  await page.reload();
  assert.equal(await page.locator('#record').evaluate(el=>el.inert),true);
  assert.equal(await page.locator('#tap-map').getAttribute('viewBox'),'756 0 774 1538');
  assert.match(await page.locator('#storage-warning').innerText(),/目前只能查看|read-only/);
  await page.locator('[data-tab=history]').click();
  assert.equal(await page.locator('article.entry svg[data-summary-view=B]').getAttribute('viewBox'),'756 0 774 1538');
  const shown=await page.locator('article.entry svg[data-summary-view=B] .area-paint').getAttribute('d');
  assert(shown.includes('1464.175')||Number(shown.match(/[-\d.]+/g)?.[1])>1448,'rear marker is rendered in the explicit v2 frame: '+shown);
  assert.equal(await page.locator('article.entry [data-action=delete-entry]').evaluate(el=>el.inert),true);
  await page.locator('#backup-options').evaluate(el=>{el.open=true;});
  assert.equal(await page.locator('#import-file').isDisabled(),true);
  const downloading=page.waitForEvent('download');await page.locator('#export-all').click();
  const download=await downloading;const exported=D.parseBackup(JSON.parse(fs.readFileSync(await download.path(),'utf8')));
  assert.deepEqual(exported.drawEntries,[entry]);assert.deepEqual(exported.drawDraft,draft);
  await page.goto(new URL('/legacy.html',url).href);
  await page.locator('[data-a=clr]').click();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),seed.k),seed.raw);
  assert.equal(await page.evaluate(()=>localStorage.getItem('bodymap.draft')),null);
  assert.equal(await page.evaluate(()=>localStorage.getItem('bodymap.v1')),null);
  assert.deepEqual(errors,[]);
  if(width===390){
   // Exercise missing artwork without replacing the v2 contour with a mismatched legacy shape.
   await page.route('**/assets/reference-pose-v2.js',r=>r.abort());
   await page.goto(url.href);await page.locator('[data-tab=history]').click();
   assert.equal(await page.locator('article.entry svg[data-summary-view=B] .area-paint').count(),0);
   assert.match(await page.locator('#storage-warning').innerText(),/未載入|unavailable/);
   assert.match(await page.locator('article.entry').innerText(),/左足|Left foot/);
  }
  await page.close();console.log('PASS reader-first',engine.name(),width);
 }}finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
