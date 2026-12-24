'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),D=require('../assets/freehand-data');
const base={date:'2026-12-23',workout:'fixture'},s={id:'s',view:'F',artVersion:'surface-v1',points:[[.42,.252],[.44,.261]],width:.013,severity:4,part:null,note:'',pose:'reference-feet-v2'};
const upper={...s,area:{key:'F:R:chest:upper',label:['右上胸','Right upper chest']}},draft={...base,strokes:[upper]},entry={...draft,id:'entry'},ordinary={...base,strokes:[s]},empty=D.emptyDraft(base.date);
const main=(draft,entries=[],revision=1)=>JSON.stringify({v:2,revision,drawEntries:entries,importedLegacy:[],drawDraft:draft});
const shadow=(draft,revision=1)=>JSON.stringify({v:2,revision,draft});
function fixture(active,legacy=[null,null],frozen=legacy,enable=true){
 const values=new Map([[D.VERSIONED_STORAGE_KEY,JSON.stringify({v:3,legacy:frozen,active})]]);
 [D.KEYS.entries,D.KEYS.draft].forEach((k,i)=>{if(legacy[i]!==null)values.set(k,legacy[i]);});
 const adapter={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const store=D.createVersionedStore(adapter,{allowV2Write:true,allowUpperWrite:enable});return {store,values};
}
const blocked={ok:false,error:D.UPPER_READER_ONLY_MESSAGE};
test('explicit active writer requires current pose writer plus exact observed storage; ordinary writes remain',()=>{
 const {store,values}=fixture([main(empty),null]),head=store.load().writeSnapshot;
 assert.equal(store.saveDraft(draft).error,'STALE_WRITE_SNAPSHOT');
 assert(store.saveDraft(draft,head).ok);assert.deepEqual(store.load().draft,draft);
 assert.equal(store.saveDraft(ordinary,head).error,'STALE_WRITE_SNAPSHOT');
 assert(store.saveEntry(entry,store.load().writeSnapshot).ok);assert.deepEqual(store.load().entries,[entry]);
 const reader=D.createVersionedStore({getItem:k=>values.get(k)??null,setItem:()=>assert.fail('mutation')},{allowV2Write:true,allowUpperWrite:false});assert.deepEqual(reader.deleteEntry(entry.id,reader.load().writeSnapshot),blocked);
});
test('active rejects V1 and untagged upper, even on import; default flag off keeps reader',()=>{
 const {store,values}=fixture([main(empty),null]),before=Array.from(values);
 for(const pose of ['reference-feet-v1',undefined]){
  const stroke={...upper};if(pose)stroke.pose=pose;else delete stroke.pose;
  const bad={...draft,strokes:[stroke]};
  assert.deepEqual(store.saveDraft(bad,store.load().writeSnapshot),blocked);
  assert.deepEqual(store.importBackup(D.makeBackup([],[],bad),store.load().writeSnapshot),blocked);
 }
 assert.deepEqual(Array.from(values),before);
 const disabled=D.createVersionedStore({getItem:k=>values.get(k)??null,setItem:()=>assert.fail('mutation')},{allowV2Write:false,allowUpperWrite:true});
 assert.deepEqual(disabled.saveDraft(draft,disabled.load().writeSnapshot),blocked);
});
test('unique hidden upper remains guarded in active mode, duplicate shadow or saved identical draft allowed',()=>{
 const distinct={...draft,workout:'distinct backup'};
 for(const active of [[main(ordinary,[],2),shadow(distinct,1)],[main(distinct),shadow(ordinary)]]){
  const {store,values}=fixture(active),before=Array.from(values),l=store.load();
  assert.equal(l.readOnlyUpper,true);
  for(const [method,value] of [['saveDraft',ordinary],['saveEntry',{...ordinary,id:'e2'}],['deleteEntry','entry'],['importBackup',D.makeBackup([],[],ordinary)]]){
   assert.deepEqual(store[method](value,l.writeSnapshot),blocked);
  }
  assert.deepEqual(Array.from(values),before);assert.equal(store.upperRawRecovery().values[D.VERSIONED_STORAGE_KEY],before[0][1]);
 }
 const {store}=fixture([main(empty,[entry],2),shadow(draft,1)]);
 assert.equal(store.load().readOnlyUpper,undefined);
 assert(store.saveDraft(ordinary,store.load().writeSnapshot).ok);
});
test('upper in distinct frozen legacy or incompatible active pose is guarded, no auto repair',()=>{
 const {store}=fixture([main(empty),null],[null,null],[main(draft),shadow(draft)]);
 assert.equal(store.load().readOnlyUpper,true);assert.deepEqual(store.saveDraft(ordinary,store.load().writeSnapshot),blocked);
 const bad={...draft,strokes:[{...upper,pose:'reference-feet-v1'}]};
 const {store:invalid}=fixture([main(bad),null]);assert.equal(invalid.load().readOnlyUpper,true);
});

test('active import/edit/clear of visible upper draft never manufactures a unique shadow',()=>{
 const {store,values}=fixture([main(empty),null]);
 assert(store.importBackup(D.makeBackup([],[],draft),store.load().writeSnapshot).ok);
 assert.deepEqual(store.load().draft,draft);
 const edited={...draft,workout:'deliberately edited'};
 assert(store.saveDraft(edited,store.load().writeSnapshot).ok);
 assert.equal(store.load().readOnlyUpper,undefined);
 assert.deepEqual(store.load().draft,edited);
 assert(store.saveDraft(empty,store.load().writeSnapshot).ok);
 assert.equal(store.load().readOnlyUpper,undefined);
 assert.deepEqual(store.load().draft,empty);
 assert(store.saveDraft(ordinary,store.load().writeSnapshot).ok);
 const raw=JSON.parse(values.get(D.VERSIONED_STORAGE_KEY));
 assert(!raw.active.some(x=>x?.includes('chest:upper')));
});
test('active replacement of visible upper shadow is atomic and does not make a revision-hidden draft',()=>{
 const {store}=fixture([main(empty,[],1),shadow(draft,1)]);
 assert.deepEqual(store.load().draft,draft);
 const replacement={...ordinary,workout:'explicit replacement'};
 assert(store.importBackup(D.makeBackup([],[],replacement),store.load().writeSnapshot).ok);
 assert.deepEqual(store.load().draft,replacement);
 assert.equal(store.load().readOnlyUpper,undefined);
 assert(store.saveEntry({...replacement,id:'next'},store.load().writeSnapshot).ok);
});
test('even a duplicate upper in frozen legacy is recovery-only and raw backup exact',()=>{
 const frozen=[main(draft),null],{store,values}=fixture([main(draft),null],frozen,frozen);
 const before=Array.from(values);
 assert.equal(store.load().readOnlyUpper,true);
 assert.deepEqual(store.saveDraft(ordinary,store.load().writeSnapshot),blocked);
 assert.deepEqual(store.importBackup(D.makeBackup([],[],ordinary),store.load().writeSnapshot),blocked);
 assert.deepEqual(Array.from(values),before);
 assert.equal(store.upperRawRecovery().values[D.VERSIONED_STORAGE_KEY],before[0][1]);
 assert.deepEqual(store.load().draft,draft);
});
