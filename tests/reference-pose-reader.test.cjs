'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),vm=require('node:vm'),fs=require('node:fs'),D=require('../assets/freehand-data.js');
const date='2026-12-20',base={date,workout:''},s={id:'test-stroke',view:'B',artVersion:'surface-v1',points:[[.42,.95],[.43,.97]],width:.014,severity:4,part:null,note:''};
const draft={...base,strokes:[{...s,pose:'reference-feet-v2'}]},entry={id:'test-entry',...draft};
function environment(){let n=0;const values=new Map(),adapter={getItem:k=>values.get(k)??null,setItem:(k,v)=>{n++;values.set(k,v);},removeItem:k=>values.delete(k)};return{values,adapter,writes:()=>n};}
function seededV2(env){
 const inner=D.createStore({getItem:env.adapter.getItem,setItem:env.adapter.setItem});
 assert(inner.saveEntry(entry).ok);assert(inner.saveDraft(draft).ok);
 const active=[D.KEYS.entries,D.KEYS.draft].map(k=>env.adapter.getItem(k));
 env.values.clear();env.values.set(D.VERSIONED_STORAGE_KEY,JSON.stringify({v:3,legacy:[null,null],active}));
}
test('reader-only normal mode retains legacy/v1 writes and refuses any path that would create v2',async()=>{
 const env=environment(),store=D.createLockedVersionedStore(env.adapter,{request:async(_,__,f)=>f({})});
 assert((await store.saveDraft({...base,strokes:[{...s,pose:'reference-feet-v1'}]})).ok);
 assert((await store.importBackup(D.makeBackup([],[{id:'legacy-entry',...base,strokes:[s]}]))).ok);
 const raw=env.values.get(D.VERSIONED_STORAGE_KEY),n=env.writes();
 for(const [method,value] of [['saveDraft',draft],['saveEntry',entry],['importBackup',D.makeBackup([],[entry])],['importBackup',{entries:[],drawEntries:[],drawDraft:draft}]]){
  assert.deepEqual(await store[method](value),{ok:false,error:D.READER_ONLY_MESSAGE});
 }
 assert.equal(env.values.get(D.VERSIONED_STORAGE_KEY),raw);assert.equal(env.writes(),n);
});
test('existing v2 is read/export only; lock checks fresh storage and rejects all mutations',async()=>{
 const env=environment(),store=D.createLockedVersionedStore(env.adapter,{request:async(_,__,f)=>f({})});
 assert.equal(store.load().readOnlyV2,undefined);seededV2(env);const n=env.writes();
 const raw=env.values.get(D.VERSIONED_STORAGE_KEY),loaded=store.load();
 assert.equal(loaded.readOnlyV2,true);assert.deepEqual(loaded.entries,[entry]);assert.deepEqual(loaded.draft,draft);
 assert.deepEqual(D.parseBackup(JSON.stringify(D.makeBackup([],loaded.entries,loaded.draft))).drawEntries,[entry]);
 for(const [method,value] of [['deleteEntry',entry.id],['saveDraft',{...base,strokes:[]}],['saveEntry',entry],['importBackup',{v:2,entries:[],drawEntries:[]}]]){
  assert.deepEqual(await store[method](value),{ok:false,error:D.READER_ONLY_MESSAGE});
 }
 assert.equal(env.values.get(D.VERSIONED_STORAGE_KEY),raw);assert.equal(env.writes(),n);
});
test('v2 asset resolves only for explicit front/back tag; unknown tags and mixed records reject',()=>{
 const c=vm.createContext({window:{}});for(const f of ['female-map','reference-pose-v2','freehand-art'])vm.runInContext(fs.readFileSync('assets/'+f+'.js','utf8'),c);
 const {get}=c.window.FREEHAND_ART;
 assert.deepEqual(Array.from(get('B','reference-feet-v2').box),[756,0,774,1538]);
 assert.deepEqual(Array.from(get('B','reference-feet-v1').box),[756,0,774,1448]);
 assert.notEqual(get('B','legacy').outline,get('B','reference-feet-v2').outline);
 assert.throws(()=>D.validateDraft({...draft,strokes:[{...s,pose:'future-pose'}]}));
 assert.throws(()=>D.validateDraft({...draft,strokes:[...draft.strokes,{...s,id:'other'}]}));
});
