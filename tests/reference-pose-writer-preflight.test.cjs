'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const D=require('../assets/freehand-data.js');
const date='2026-12-20', area={key:'B:L:jFoot:whole',label:['左足','Left foot']};
const legacy={date,workout:'old',strokes:[{id:'old',view:'B',artVersion:'surface-v1',points:[[.41,.952]],width:.013,severity:3,part:null,note:'old coordinates',area}]};
const v2={date,workout:'new',strokes:[{...legacy.strokes[0],id:'v2',pose:'reference-feet-v2',note:'new coordinates'}]};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
const locks={request:async(_name,_options,fn)=>fn({})};
test('writer option is inert by default; verified reader can roll back without overwriting either pose',async()=>{
 const s=storage(), reader=D.createLockedVersionedStore(s,locks), writer=D.createLockedVersionedStore(s,locks,{allowV2Write:true});
 const old={...legacy,id:'legacy-entry'}, newer={...v2,id:'v2-entry'};
 assert.equal((await reader.saveEntry(old)).ok,true);
 assert.equal((await reader.saveEntry(newer)).error,D.READER_ONLY_MESSAGE);
 assert.equal((await writer.saveEntry(newer,writer.load().writeSnapshot)).ok,true);
 const raw=s.getItem(D.VERSIONED_STORAGE_KEY), reading=reader.load();
 assert.equal(reading.readOnlyV2,true);
 assert.deepEqual(reading.entries.find(e=>e.id===old.id),old);
 assert.deepEqual(reading.entries.find(e=>e.id===newer.id),newer);
 assert.equal((await reader.deleteEntry(old.id)).error,D.READER_ONLY_MESSAGE);
 assert.equal(s.getItem(D.VERSIONED_STORAGE_KEY),raw);
});
test('stale or missing writer observation cannot replace either tab’s newly written work',async()=>{
 const s=storage(), a=D.createLockedVersionedStore(s,locks,{allowV2Write:true}), b=D.createLockedVersionedStore(s,locks,{allowV2Write:true});
 const old=a.load().writeSnapshot;
 assert.equal(old,null);
 assert.equal((await a.saveDraft(v2,old)).ok,true);
 const raw=s.getItem(D.VERSIONED_STORAGE_KEY);
 assert.equal((await b.saveDraft(legacy,old)).error,'STALE_WRITE_SNAPSHOT');
 assert.equal((await b.deleteEntry('v2-entry')).error,'STALE_WRITE_SNAPSHOT');
 assert.equal(s.getItem(D.VERSIONED_STORAGE_KEY),raw);
 assert.deepEqual(a.load().draft,v2);
});
test('an observed writer still fails closed without a browser lock',async()=>{
 const s=storage(), writer=D.createLockedVersionedStore(s,null,{allowV2Write:true});
 assert.equal((await writer.saveDraft(v2,writer.load().writeSnapshot)).ok,false);
 assert.equal(s.getItem(D.VERSIONED_STORAGE_KEY),null);
});
test('one tab chains its own successful writes without adopting another tab’s observation',async()=>{
 const s=storage(), a=D.createLockedVersionedStore(s,locks,{allowV2Write:true}), b=D.createLockedVersionedStore(s,locks,{allowV2Write:true});
 const first=await a.saveDraft(v2,a.load().writeSnapshot);
 assert.ok(first.ok);
 assert.equal(first.writeSnapshot,s.getItem(D.VERSIONED_STORAGE_KEY));
 const second=await a.saveDraft({...v2,workout:'next'},first.writeSnapshot);
 assert.ok(second.ok);
 const third=await b.saveDraft({...v2,workout:'other tab'},b.load().writeSnapshot);
 assert.ok(third.ok); assert.notEqual(second.writeSnapshot,third.writeSnapshot);
 assert.equal((await a.saveDraft(v2,second.writeSnapshot)).error,'STALE_WRITE_SNAPSHOT');
 assert.equal(b.load().draft.workout,'other tab');
});
test('rapid same-page actions are serialized and input values are captured before the lock',async()=>{
 const s=storage(); let unlock, ready;
 const held=new Promise(r=>{unlock=r;}), observed=new Promise(r=>{ready=r;});
 let first=true;
 const gate={request:async(_name,_options,fn)=>{if(first){first=false;ready();await held;}return fn({});}};
 const w=D.createLockedVersionedStore(s,gate,{allowV2Write:true});
 const session=D.createPoseWriteSession(w,w.load().writeSnapshot);
 const launch={...v2,workout:'captured'};
 const one=session.saveDraft(launch);
 await observed;
 const two=session.saveDraft({...v2,workout:'second'});
 launch.workout='mutated after scheduling';
 assert.equal(session.isBusy(),true);
 unlock();
 assert.ok((await one).ok);assert.ok((await two).ok);
 assert.equal(session.isBusy(),false);
 assert.equal(w.load().draft.workout,'second');
 assert.equal(session.currentSnapshot(),w.load().writeSnapshot);
});
test('queued changes from a stale page never adopt a concurrent page state',async()=>{
 const s=storage(), w=D.createLockedVersionedStore(s,locks,{allowV2Write:true});
 const one=D.createPoseWriteSession(w,w.load().writeSnapshot);
 const two=D.createPoseWriteSession(w,w.load().writeSnapshot);
 assert.ok((await two.saveDraft(v2)).ok);
 assert.equal((await one.saveDraft(legacy)).error,'STALE_WRITE_SNAPSHOT');
 assert.equal((await one.saveEntry({...legacy,id:'stale-entry'})).error,'STALE_WRITE_SNAPSHOT');
 assert.deepEqual(w.load().draft,v2);
 assert.deepEqual(w.load().entries,[]);
 assert.equal(one.currentSnapshot(),null);
});

test('first v3 cutover rejects stale legacy draft or entry observations, preserving both raw keys',async()=>{
 for(const key of ['draft','entries']){
  const s=storage(), old=D.createStore(s), writer=D.createLockedVersionedStore(s,locks,{allowV2Write:true});
  assert.ok(old.saveDraft(legacy).ok);
  const observed=writer.load(), session=D.createPoseWriteSession(writer,observed.writeSnapshot);
  if(key==='draft')assert.ok(old.saveDraft({...legacy,workout:'legacy last update'}).ok);
  else {
   assert.ok(old.saveEntry({...legacy,id:'legacy-last-entry'}).ok);
   assert.ok(old.saveDraft(legacy).ok); // Isolate history changes from the draft key.
  }
  const before=Object.values(D.KEYS).map(k=>s.getItem(k));
  assert.notEqual(writer.load().writeSnapshot,observed.writeSnapshot);
  assert.equal((await session.saveDraft({...observed.draft,workout:'stale writer'})).error,'STALE_WRITE_SNAPSHOT');
  assert.equal(s.getItem(D.VERSIONED_STORAGE_KEY),null);
  assert.deepEqual(Object.values(D.KEYS).map(k=>s.getItem(k)),before);
  assert.deepEqual(writer.load().draft,old.load().draft);
  assert.deepEqual(writer.load().entries,old.load().entries);
 }
});
test('unchanged legacy observation supports no-op and first v3 write without modifying raw legacy',async()=>{
 const s=storage(), old=D.createStore(s), writer=D.createLockedVersionedStore(s,locks,{allowV2Write:true});
 assert.ok(old.saveEntry({...legacy,id:'existing'}).ok);
 assert.ok(old.saveDraft(legacy).ok);
 const before=Object.values(D.KEYS).map(k=>s.getItem(k)), observed=writer.load();
 assert.notEqual(observed.writeSnapshot,null);
 const noOp=await writer.saveDraft(observed.draft,observed.writeSnapshot);
 assert.ok(noOp.ok);
 assert.equal(noOp.writeSnapshot,observed.writeSnapshot);
 assert.equal(s.getItem(D.VERSIONED_STORAGE_KEY),null);
 const updated={...legacy,workout:'edit after exact observation'};
 const current=await writer.saveDraft(updated,noOp.writeSnapshot);
 assert.ok(current.ok);
 assert.equal(current.writeSnapshot,s.getItem(D.VERSIONED_STORAGE_KEY));
 assert.deepEqual(writer.load().draft,updated);
 assert.deepEqual(writer.load().entries,old.load().entries);
 assert.deepEqual(Object.values(D.KEYS).map(k=>s.getItem(k)),before);
});
