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
    assert.deepEqual(await page.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage).load().draft.strokes),latest.drawDraft.strokes);
    count++;
   }
   await oldTab.close();await page.reload();
   assert(await page.locator('#storage-recovery').isVisible());
   console.log('PASS',engine.name(),count,'locales: blank upgrade, stale-tab notice, non-destructive dual exports and post-close recovery');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
