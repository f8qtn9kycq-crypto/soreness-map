const assert=require('node:assert/strict'), {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const fs=require('node:fs'), now=fs.readFileSync(require.resolve('../assets/freehand-data.js'),'utf8');
// Optionally substitute the actual previous deployment for the compatible v2 test adapter.
const old=process.env.DEPLOYED_V2_CODEC?fs.readFileSync(process.env.DEPLOYED_V2_CODEC,'utf8'):now;
const draft={date:'2026-12-20',workout:'',strokes:[{id:'s',view:'F',artVersion:'surface-v1',points:[[.3,.2]],width:.012,severity:0,part:null,note:''}]};
(async()=>{for(const engine of [chromium,webkit]){const browser=await engine.launch();try{
 const context=await browser.newContext();await context.route('https://soreness-v3-test.invalid/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><meta charset=utf-8>'}));
 const oldTab=await context.newPage(),newTab=await context.newPage();await oldTab.goto('https://soreness-v3-test.invalid/old');await newTab.goto('https://soreness-v3-test.invalid/new');await oldTab.addScriptTag({content:old});await newTab.addScriptTag({content:now});
 assert((await oldTab.evaluate(d=>FREEHAND_DATA.createStore(localStorage).saveEntry({...d,id:'old'}),draft)).ok);
 assert.equal((await newTab.evaluate(()=>FREEHAND_DATA.createLockedVersionedStore(localStorage,navigator.locks).load())).entries[0].id,'old');
 assert.equal(await newTab.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY)),null);
 const pose={...draft.strokes[0],pose:'reference-feet-v1',area:{key:'F:R:traps:whole',label:['右肩','Shoulder']}};
 assert((await newTab.evaluate(x=>FREEHAND_DATA.createLockedVersionedStore(localStorage,navigator.locks).saveEntry(x),{...draft,id:'new',strokes:[pose]})).ok);
 assert.deepEqual(await oldTab.evaluate(()=>FREEHAND_DATA.createStore(localStorage).load().entries.map(e=>e.id)),['old']);
 assert((await oldTab.evaluate(d=>FREEHAND_DATA.createStore(localStorage).saveEntry({...d,id:'old-late'}),draft)).ok);
 const newData=await newTab.evaluate(()=>FREEHAND_DATA.createLockedVersionedStore(localStorage,navigator.locks).load());
 assert(newData.legacyConflict);assert.deepEqual(newData.entries.map(e=>e.id),['old','new']);assert.deepEqual(newData.entries[1].strokes[0],pose);
 assert.equal((await newTab.evaluate(d=>FREEHAND_DATA.createLockedVersionedStore(localStorage,navigator.locks).saveDraft(d),draft)).ok,false);
 const backups=await newTab.evaluate(()=>{const d=FREEHAND_DATA,s=d.createLockedVersionedStore(localStorage,navigator.locks),n=s.load();return {current:d.makeBackup(n.importedLegacy,n.entries,n.draft),prior:s.legacyBackup()};});
 assert.equal(backups.current.v,3);assert.equal(backups.prior.v,2);assert.deepEqual(backups.prior.drawEntries.map(e=>e.id),['old','old-late']);
 if(process.env.DEPLOYED_V2_CODEC)assert.equal(await oldTab.evaluate(b=>FREEHAND_DATA.createStore(localStorage).importBackup(b).ok,backups.current),false);
 // A separate context gives both new tabs one origin without the intentional v2 conflict above.
 const shared=await browser.newContext();await shared.route('https://soreness-v3-test.invalid/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><meta charset=utf-8>'}));
 const saver=await shared.newPage(),drafter=await shared.newPage();
 for(const tab of [saver,drafter]){await tab.goto('https://soreness-v3-test.invalid/shared');await tab.addScriptTag({content:now});assert(await tab.evaluate(()=>!!navigator.locks));}
 await saver.evaluate(()=>{
   void navigator.locks.request(FREEHAND_DATA.STORAGE_LOCK_NAME,()=>new Promise(resolve=>{window.unlockStorage=resolve;}));
 });
 await saver.waitForFunction(()=>typeof window.unlockStorage==='function');
 await saver.evaluate(d=>{
   window.savedResult=FREEHAND_DATA.createLockedVersionedStore(localStorage,navigator.locks).saveEntry({...d,id:'new-history'});
 },draft);
 await saver.waitForFunction(async()=>(await navigator.locks.query()).pending.filter(x=>x.name===FREEHAND_DATA.STORAGE_LOCK_NAME).length===1);
 await drafter.evaluate(d=>{
   const value={...d,workout:'snapshot'};
   window.draftResult=FREEHAND_DATA.createLockedVersionedStore(localStorage,navigator.locks).saveDraft(value);
   value.workout='mutated while queued';
 },draft);
 await saver.waitForFunction(async()=>(await navigator.locks.query()).pending.filter(x=>x.name===FREEHAND_DATA.STORAGE_LOCK_NAME).length===2);
 assert.equal(await saver.evaluate(()=>localStorage.getItem(FREEHAND_DATA.VERSIONED_STORAGE_KEY)),null,'no read/write transaction starts when another tab holds the lock');
 await saver.evaluate(()=>window.unlockStorage());
 assert((await saver.evaluate(()=>window.savedResult)).ok);
 assert((await drafter.evaluate(()=>window.draftResult)).ok);
 const final=await drafter.evaluate(()=>FREEHAND_DATA.createLockedVersionedStore(localStorage,navigator.locks).load());
 assert.deepEqual(final.entries.map(e=>e.id),['new-history'],'a later draft must not erase newly saved history');
 assert.equal(final.draft.workout,'snapshot');
 await shared.close();
 console.log('PASS',engine.name(),'cross-tab exclusive Web Lock serializes save and autosave; request snapshot retained');
 console.log('PASS',engine.name(),process.env.DEPLOYED_V2_CODEC?'exact deployed v2':'v2 adapter','+ v3 independent storage, rollback gap, fork detection, both independent backups');
 }finally{await browser.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
