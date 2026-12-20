'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const url=new URL('/',process.env.APP_URL||'http://127.0.0.1:8770/').href;
const fixture={id:'previous-tab',date:'2026-12-20',workout:'',strokes:[{id:'s',view:'F',artVersion:'surface-v1',points:[[.3,.2]],width:.012,severity:0,part:null,note:''}]};
async function backup(page,id){
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator(id).click()]);
 return JSON.parse(await fs.readFile(await download.path(),'utf8'));
}
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{
   const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
   const page=await context.newPage(),oldTab=await context.newPage();
   await page.goto(url);await oldTab.goto(url);
   assert(await page.locator('#storage-recovery').isHidden());
   assert(await page.evaluate(()=>localStorage.length===0));
   const tap=await page.locator('#tap-map').evaluate(svg=>{
    const p=new DOMPoint(216,298).matrixTransform(svg.getScreenCTM());return [p.x,p.y];
   });
   await page.mouse.click(...tap);
   await page.waitForFunction(()=>Boolean(localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY)));
   assert.equal(await page.evaluate(()=>localStorage.getItem(FREEHAND_DATA.KEYS.draft)),null);
   const legacy=[{id:101,date:'2026-10-01',workout:'synthetic older entry',parts:{'jKnee.R':{s:3,t:['sore'],n:''}}}];
   await oldTab.evaluate(data=>localStorage.setItem('bodymap.v1',JSON.stringify(data)),legacy);
   let count=0;
   for(const lang of ['zh','en']){
    if(lang==='en')await page.locator('#language').click();
    if(lang==='zh')assert((await oldTab.evaluate(f=>FREEHAND_DATA.createStore(localStorage).saveEntry(f),fixture)).ok);
    await page.locator('#storage-recovery').waitFor({state:'visible'});
    const title=await page.locator('#storage-recovery-title').textContent();
    assert.match(title,lang==='zh'?/暫停儲存/:/saving is paused/);
    const [latest,previous]=[await backup(page,'#export-recovery-current'),await backup(page,'#export-recovery-previous')];
    assert.equal(latest.v,3);assert.equal(latest.drawDraft.strokes.length,1);
    assert(latest.drawDraft.strokes[0].area);
    assert.deepEqual(previous.drawEntries,[fixture]);assert.equal(previous.v,2);
    assert.deepEqual(latest.entries,legacy);assert.deepEqual(previous.entries,legacy);
    assert.deepEqual(await page.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load().draft.strokes),latest.drawDraft.strokes);
    count++;
   }
   const raw=await page.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY));
   for(const slot of [0,1]){
    const damaged=await oldTab.evaluate(({raw,slot})=>{
     const envelope=JSON.parse(raw);envelope.active[slot]='{broken-json';
     const data=JSON.stringify(envelope);localStorage.setItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY,data);return data;
    },{raw,slot});
    await page.reload();
    const falseDownloads=[];const onDownload=d=>falseDownloads.push(d);
    page.on('download',onDownload);
    await page.locator('#export-recovery-current').click();
    assert.match(await page.locator('#status').textContent(),/No backup was created/);
    const stillReadable=await backup(page,'#export-recovery-previous');
    page.off('download',onDownload);
    assert.equal(falseDownloads.length,1,'only the remaining healthy older-tab export is downloaded');
    assert.deepEqual(stillReadable.drawEntries,[fixture]);
    assert.equal(await page.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY)),damaged);
   }
   await oldTab.evaluate(raw=>localStorage.setItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY,raw),raw);
   await oldTab.close();await page.reload();
   assert(await page.locator('#storage-recovery').isVisible());
   console.log('PASS',engine.name(),count,'locales: stale-tab recovery, live v1 read, healthy exports and blocked corrupt history/draft');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
