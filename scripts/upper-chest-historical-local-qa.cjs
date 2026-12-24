'use strict';
// Run with full exact source pins. Conditional reader pin is a local test,
// NOT a production floor; require actual released reader pin for activation.
const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process'),path=require('node:path');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright'),D=require('../assets/freehand-data');
const url=process.env.APP_URL||'http://127.0.0.1:8886/',origin=new URL(url).origin;
assert(['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname),'loopback fixture only');
const pins=['UPPER_READER_PIN','PRE_UPPER_PIN','DEPLOYED_V2_PIN'].map(k=>{const sha=process.env[k];assert(/^[0-9a-f]{40}$/.test(sha||''),k+' exact 40 digit commit required');assert.equal(execFileSync('git',['cat-file','-t',sha],{encoding:'utf8'}).trim(),'commit');return sha;});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webp':'image/webp','.md':'text/plain; charset=utf-8'};
const exact=head=>{
 const files=new Set(execFileSync('git',['ls-tree','-r','--name-only',head,'--','index.html','legacy.html','assets','prototypes','PRIVACY.md','THIRD-PARTY-NOTICES.md'],{encoding:'utf8'}).trim().split('\n'));
 const cache=new Map();
 return async route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  const file=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
  if(!files.has(file))return route.fulfill({status:404,body:'not in pinned tree'});
  if(!cache.has(file))cache.set(file,execFileSync('git',['show',head+':'+file],{maxBuffer:32*1024*1024}));
  return route.fulfill({status:200,body:cache.get(file),contentType:mime[path.extname(file)]||'application/octet-stream',headers:{'cache-control':'no-store'}});
 };
};
const source=fs.readFileSync('assets/freehand-app.js','utf8'),flag='const upperChestWriterBuildEnabled=false;';
assert.equal(source.split(flag).length,2);const src=source.replace(flag,'const upperChestWriterBuildEnabled=true;');
const arm=async p=>p.route('**/assets/freehand-app.js',r=>r.fulfill({body:src,contentType:'text/javascript'}));
const date='2026-12-23',stroke={id:'s',view:'F',artVersion:'surface-v1',points:[[.42,.25],[.44,.26]],width:.013,severity:4,part:null,note:'synthetic',pose:'reference-feet-v2',area:{key:'F:R:chest:upper',label:['右上胸','Right upper chest']}};
const base={date,workout:'synthetic'},d={...base,strokes:[stroke]},empty=D.emptyDraft(date);
const ordinary={...base,workout:'ordinary exact',strokes:[{id:'normal',view:'F',artVersion:'surface-v1',points:[[.4,.4]],width:.01,severity:4,part:null,note:''}]};
const mkMain=(draft,revision=1)=>JSON.stringify({v:2,revision,drawEntries:[],importedLegacy:[],drawDraft:draft});
const mkDraft=(draft,revision=1)=>JSON.stringify({v:2,revision,draft});
const hidden=()=>JSON.stringify({v:3,legacy:[null,null],active:[mkMain(empty,2),mkDraft(d)]});
const legacyDuplicate=()=>[mkMain(d),mkDraft(d)];
const raw=p=>p.evaluate(k=>[localStorage.getItem(k.VERSIONED_STORAGE_KEY),localStorage.getItem(k.KEYS.entries),localStorage.getItem(k.KEYS.draft)],{VERSIONED_STORAGE_KEY:D.VERSIONED_STORAGE_KEY,KEYS:D.KEYS});
const download=async(p,selector)=>{const result=p.waitForEvent('download');await p.locator(selector).evaluate(e=>e.click());return JSON.parse(fs.readFileSync(await(await result).path(),'utf8'));};
const idle=p=>p.waitForFunction(()=>!document.body.dataset.persisting&&!document.body.dataset.recordWrite);
const snapshot=p=>p.locator('#tap-map').evaluate(svg=>({
 zones:Object.fromEntries([...svg.querySelectorAll('path[data-zone]')].map(el=>[el.dataset.zone,el.getAttribute('d')])),
 rest:[...svg.querySelectorAll('path:not([data-zone])')].map(el=>el.getAttribute('d'))
}));
const tap=async(p,x,y)=>{const svg=p.locator('#tap-map');await svg.scrollIntoViewIfNeeded();const q=await svg.evaluate((g,xy)=>{const a=new DOMPoint(...xy).matrixTransform(g.getScreenCTM());return [a.x,a.y]},[x,y]);await p.touchscreen.tap(...q);await idle(p);};
async function geometry(b){
 const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const pinned=await ctx.newPage(),inactive=await ctx.newPage(),active=await ctx.newPage();
 await pinned.route('**/*',exact(pins[0]));await arm(active);
 for(const p of [pinned,inactive,active])await p.goto(url);
 let counts={};
 for(const view of ['F','B']){
  for(const p of [pinned,inactive,active])await p.locator('#tap-views [data-view='+view+']').click();
  const old=await snapshot(pinned),off=await snapshot(inactive),on=await snapshot(active);
  assert.deepEqual(off,old,'inactive exact vector geometry');
  assert.deepEqual(on.rest,old.rest,'active paint/clip/decoration paths unchanged');
  const changed=Object.keys(old.zones).filter(k=>old.zones[k]!==on.zones[k]).sort(),added=Object.keys(on.zones).filter(k=>!Object.hasOwn(old.zones,k)).sort();
  const expected=view==='F'?['F:R','F:L'].flatMap(side=>['inner','center','outer'].map(zone=>side+':chest:'+zone)).sort():[];
  assert.deepEqual(changed,expected,'only six chest polygons cropped by the new zone');
  assert.deepEqual(added,view==='F'?['F:L:chest:upper','F:R:chest:upper']:[]);
  counts[view]={old:Object.keys(old.zones).length,changed:changed.length,added:added.length};
 }
 await active.locator('#tap-views [data-view=F]').click();await active.locator('#tap-map-zoom').click();await active.locator('[data-zoom-slice=chest]').click();
 for(const side of ['R','L'])for(const [zone,x] of [['outer',228],['center',258],['inner',286]]){
  await tap(active,side==='R'?x:640-x,391);
  const stroke=await active.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}).load().draft.strokes.at(-1));
  assert.equal(stroke.area.key,'F:'+side+':chest:'+zone);
 }
 const before=await active.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}).load().draft);
 await active.reload();assert.deepEqual(await active.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}).load().draft),before);
 await ctx.close();return counts;
}
(async()=>{let count=0;for(const engine of [chromium,webkit]){const b=await engine.launch();try{
 console.log('PASS',engine.name(),'exact disabled geometry and six active old chest IDs',JSON.stringify(await geometry(b)));count++;
 const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,acceptDownloads:true}),writer=await ctx.newPage(),stale=await ctx.newPage();
 await arm(writer);await arm(stale);
 const earlier=[];for(const pin of pins){const p=await ctx.newPage();await p.route('**/*',exact(pin));await p.goto(url);earlier.push(p);}
 const [reader,preReader,oldCodec]=earlier;
 await stale.goto(url);const initial=await stale.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}).load().writeSnapshot);
 await writer.goto(url);
 assert((await writer.evaluate(d=>{const st=FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true});return st.saveDraft(d,st.load().writeSnapshot);},d)).ok);
 const before=await raw(writer);
 // Full old sites stay on same origin. Compatible reader recognizes upper
 // IDs and is actually inert; the pre-reader cannot safely decode them.
 await reader.reload();await reader.waitForFunction(()=>document.querySelector('#record').inert);
 assert.equal(await reader.locator('#import-file').evaluate(e=>e.disabled),true);
 const rb=await download(reader,'#export-upper-raw-recovery');assert.equal(rb.values[D.VERSIONED_STORAGE_KEY],before[0]);
 for(const p of [reader,preReader]){
  const checks=await p.evaluate(({empty,ordinary})=>{const st=FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true}),snap=st.load().writeSnapshot;return [st.saveDraft(empty,snap),st.saveEntry({...ordinary,id:'entry'},snap),st.deleteEntry('entry',snap),st.importBackup({v:2,entries:[],drawEntries:[]},snap)];},{empty,ordinary});
  assert(checks.every(r=>!r.ok),JSON.stringify(checks));
 }
 assert.equal((await stale.evaluate(({empty,initial})=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}).saveDraft(empty,initial),{empty,initial})).error,'STALE_WRITE_SNAPSHOT');
 assert.deepEqual(await raw(writer),before);
 console.log('PASS',engine.name(),'exact full predecessor sites, reader recovery and stale active observation');count++;
 // Old v2 codec can still update its own raw keys, never v3. After this
 // split, the new writer must reject ALL changes and export both exact raws.
 const advanced=await oldCodec.evaluate(ordinary=>FREEHAND_DATA.createStore(localStorage).saveDraft(ordinary),ordinary);assert(advanced.ok);
 const split=await raw(writer);assert.equal(split[0],before[0]);assert.notEqual(split[2],before[2]);
 const conflict=await writer.evaluate(({ordinary,empty})=>{
 const st=FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}),l=st.load(),snap=l.writeSnapshot;
 return {legacy:l.legacyConflict,results:[st.saveDraft(empty,snap),st.saveEntry({...ordinary,id:'next'},snap),st.deleteEntry('next',snap),st.importBackup({v:2,entries:[],drawEntries:[]},snap)],raw:st.upperRawRecovery()};
 },{ordinary,empty});
 assert(conflict.legacy);assert(conflict.results.every(x=>!x.ok));assert.equal(conflict.raw.values[D.VERSIONED_STORAGE_KEY],split[0]);assert.equal(conflict.raw.values[D.KEYS.draft],split[2]);assert.deepEqual(await raw(writer),split);
 console.log('PASS',engine.name(),'deployed pre-v3 codec split, all four new mutations reject, exact raws');count++;
 await ctx.close();
 for(const lang of ['zh','en'])for(const mode of ['hidden','frozen-duplicate']){
  const c=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true});
  const legacy=mode==='hidden'?[null,null]:legacyDuplicate(),envelope=mode==='hidden'?hidden():JSON.stringify({v:3,legacy,active:legacy});
  await c.addInitScript(({keys,legacy,raw,lang})=>{localStorage.setItem(keys[0],raw);for(let i=0;i<legacy.length;i++)if(legacy[i]!==null)localStorage.setItem(keys[i+1],legacy[i]);localStorage.setItem('bodymap.lang',JSON.stringify(lang));},{keys:[D.VERSIONED_STORAGE_KEY,D.KEYS.entries,D.KEYS.draft],raw:envelope,legacy,lang});
  const p=await c.newPage();await arm(p);await p.goto(url);
  assert.equal(await p.locator('#record').evaluate(e=>e.inert),true);assert.equal(await p.locator('#import-file').evaluate(e=>e.disabled),true);
  const seen=await raw(p),backup=await download(p,'#export-upper-raw-recovery');assert.equal(backup.values[D.VERSIONED_STORAGE_KEY],envelope);assert.equal(backup.values[D.KEYS.entries],legacy[0]);assert.equal(backup.values[D.KEYS.draft],legacy[1]);assert.deepEqual(await raw(p),seen);
  console.log('PASS',engine.name(),lang,mode,'guard + exact recovery');count++;await c.close();
 }
 const c=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true}),p=await c.newPage();await arm(p);await p.goto(url);await p.locator('[data-tab=history]').click();
 await p.locator('#import-file').setInputFiles({name:'synthetic-upper.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(D.makeBackup([],[],d)))});
 await p.waitForFunction(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}).load().draft.strokes.length===1);
 await idle(p);await p.locator('[data-tab=record]').click();await p.locator('#entry-options-title').evaluate(e=>e.parentElement.open=true);await p.locator('#workout').fill('intentional revised note');await idle(p);
 const changed=await p.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}).load());
 assert.equal(changed.draft.workout,'intentional revised note');assert.equal(changed.readOnlyUpper,undefined);
 await p.locator('#clear').click();await idle(p);assert.equal(await p.locator('#record').evaluate(e=>e.inert),false);
 const cleared=await p.evaluate(()=>FREEHAND_DATA.createVersionedStore(localStorage,{allowV2Write:true,allowUpperWrite:true}).load());assert.equal(cleared.draft.strokes.length,0);assert.equal(cleared.readOnlyUpper,undefined);
 const clearRaw=await raw(p);assert(!clearRaw[0].includes('chest:upper'));await c.close();
 console.log('PASS',engine.name(),'active UI import/edit/clear no new hidden upper');count++;
 }finally{await b.close();}}
 console.log('historical writer preflight',count,'/16',JSON.stringify(pins));assert.equal(count,16);
})().catch(e=>{console.error(e);process.exit(1)});
