'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),D=require('../assets/freehand-data.js');
const date='2026-12-23',base={date,workout:'fixture'},s={id:'s1',view:'F',artVersion:'surface-v1',points:[[.40,.23],[.42,.24]],width:.013,severity:4,part:null,note:'fixture',pose:'reference-feet-v2'};
const upper={...s,area:{key:'F:R:chest:upper',label:['右上胸','Right upper chest']}},other={...s,area:{key:'F:R:chest:outer',label:['右胸外','Right outer chest']}};
const draft={...base,strokes:[upper]},entry={...draft,id:'e1'},old={...base,strokes:[other]};
const rawDraft=(draft,revision=1)=>JSON.stringify({v:2,revision,draft});
const rawMain=(draft,entries=[],revision=1)=>JSON.stringify({v:2,revision,drawEntries:entries,importedLegacy:[],drawDraft:draft});
const empty=D.emptyDraft(date);
function environment(active,legacy=[null,null],frozen=legacy){
 const values=new Map([[D.VERSIONED_STORAGE_KEY,JSON.stringify({v:3,legacy:frozen,active})]]);
 [D.KEYS.entries,D.KEYS.draft].forEach((k,i)=>{if(legacy[i]!==null)values.set(k,legacy[i]);});
 let writes=0;const adapter={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;values.set(k,v);},removeItem:k=>values.delete(k)};
 const store=D.createLockedVersionedStore(adapter,{request:async(_,__,cb)=>cb({})},{allowV2Write:true});
 return {values,adapter,store,writes:()=>writes};
}
async function checkBlocked(env){
 const {store,values}=env,before=Array.from(values),snapshot=store.load();
 assert.equal(snapshot.readOnlyUpper,true);
 for(const [fn,val] of [['saveDraft',old],['saveEntry',{id:'old',...old}],['deleteEntry','e1'],['importBackup',D.makeBackup([],[],empty)]]){
  assert.deepEqual(await store[fn](val,snapshot.writeSnapshot),{ok:false,error:D.UPPER_READER_ONLY_MESSAGE});
 }
 assert.deepEqual(Array.from(values),before);assert.equal(env.writes(),0);
 const raw=store.upperRawRecovery();assert.equal(raw.kind,'soreness-upper-recovery-raw');
 for(const key of [D.VERSIONED_STORAGE_KEY,D.KEYS.entries,D.KEYS.draft])assert.equal(raw.values[key],values.get(key)??null);
 assert.throws(()=>D.parseBackup(raw));
}
test('accept exactly two upper IDs for reader; preserve labels, and reject malformed zone/lane/view/side',()=>{
 assert.deepEqual(D.validateDraft(draft),draft);
 for(const key of ['F:L:chest:upper','F:R:chest:upper'])assert.equal(D.validateDraft({...draft,strokes:[{...upper,area:{...upper.area,key}}]}).strokes[0].area.key,key);
 for(const key of ['F:C:chest:upper','F:R:chest:upper:inner','B:R:chest:upper','F:R:deltoid:upper'])assert.throws(()=>D.validateDraft({...draft,strokes:[{...upper,area:{...upper.area,key}}]}));
});
test('upper active entry and draft can be read and backed up without changes',async()=>{
 const env=environment([rawMain(draft,[entry]),rawDraft(draft)]);
 const snap=env.store.load();assert.deepEqual(snap.entries,[entry]);assert.deepEqual(snap.draft,draft);
 const parsed=D.parseBackup(D.makeBackup([],snap.entries,snap.draft));assert.deepEqual(parsed.drawEntries,[entry]);assert.deepEqual(parsed.drawDraft,draft);
 await checkBlocked(env);
});
test('reject mutation when upper hidden by a newer draft revision, or upper hidden by matching draft shadow',async()=>{
 for(const active of [[rawMain(old,[],2),rawDraft(draft,1)],[rawMain(draft),rawDraft(old)]])await checkBlocked(environment(active));
});
test('reject mutation with unique upper in current or frozen legacy raw payload',async()=>{
 const active=[rawMain(old),rawDraft(old)],legacy=[rawMain(draft,[entry]),rawDraft(draft)];
 await checkBlocked(environment(active,legacy,legacy));
 await checkBlocked(environment(active,[null,null],legacy));
 await checkBlocked(environment(active,legacy,[null,null]));
});
test('non-upper normal pose writer remains functional, but new upper saves/import rejected',async()=>{
 const env=environment([rawMain(old),rawDraft(old)]),store=env.store;
 assert.equal(store.load().readOnlyUpper,undefined);
 assert((await store.saveDraft(old,store.load().writeSnapshot)).ok);
 const raw=Array.from(env.values),n=env.writes();
 for(const [fn,val] of [['saveDraft',draft],['saveEntry',entry],['importBackup',D.makeBackup([],[entry])],['importBackup',D.makeBackup([],[],draft)]]){
  assert.deepEqual(await store[fn](val,store.load().writeSnapshot),{ok:false,error:D.UPPER_READER_ONLY_MESSAGE});
 }
 assert.equal(env.writes(),n);assert.deepEqual(Array.from(env.values),raw);
});
test('queue stale write checks upper guard under lock before mutation',async()=>{
 const env=environment([rawMain(old),rawDraft(old)]),before=env.store.load().writeSnapshot;
 let grant;const store=D.createLockedVersionedStore(env.adapter,{request:(_,__,cb)=>new Promise(resolve=>{grant=()=>resolve(cb({}));})},{allowV2Write:true});
 const work=store.saveDraft({...old,workout:'unsaved'},before);
 const raw=JSON.stringify({v:3,legacy:[null,null],active:[rawMain(draft,[entry]),rawDraft(draft)]});
 env.values.set(D.VERSIONED_STORAGE_KEY,raw);grant();
 assert.deepEqual(await work,{ok:false,error:D.UPPER_READER_ONLY_MESSAGE});assert.equal(env.values.get(D.VERSIONED_STORAGE_KEY),raw);assert.equal(env.writes(),0);
});
