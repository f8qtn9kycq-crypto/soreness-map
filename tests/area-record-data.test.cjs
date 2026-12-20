'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('../assets/freehand-data.js');
const area={key:'F:R:traps:whole',label:['右肩頸外側','Right outer neck and shoulder']};
const s={id:'area-example',view:'F',artVersion:'surface-v1',points:[[.3,.2],[.4,.15]],width:.012,severity:7,part:null,note:'',area};
const draft={date:'2026-12-20',workout:'',strokes:[s]};
test('點選與舊筆畫共存；草稿、歷史、完整備份往返保真',()=>{
 const old={...s,id:'old',severity:0};delete old.area;
 const input={...draft,strokes:[old,s]},entry={...input,id:'saved'};
 const store=D.createStore(new MapStorage());assert(store.saveDraft(input).ok);assert.deepEqual(store.load().draft,input);
 assert(store.saveEntry(entry).ok);assert.deepEqual(store.load().entries,[entry]);
 const parsed=D.parseBackup(JSON.parse(JSON.stringify(D.makeBackup([],store.load().entries,input))));
 assert.deepEqual(parsed.drawEntries,[entry]);assert.deepEqual(parsed.drawDraft,input);
 assert.deepEqual(D.validateDraft(input),input);
});
test('封閉欄位、視角、側別與文字驗證；拒絕 SVG／HTML 幾何',()=>{
 for(const change of [null,{}, {...area,key:'B:R:traps:whole'},{...area,key:'F:C:traps:whole'},{...area,key:'F:R:head:whole'},{...area,key:'F:R:traps:whole:'},{...area,key:'F:R:unknown:whole'},{...area,label:['x'.repeat(121),'x']},{...area,label:['x',null]}])assert.throws(()=>D.validateDraft({...draft,strokes:[{...s,area:change}]}));
 assert.throws(()=>D.validateDraft({...draft,strokes:[{...s,points:'<svg/>'}]}));
 const result=D.validateDraft({...draft,strokes:[{...s,area:{...area,svg:'<path/>'}}]});assert(!('svg' in result.strokes[0].area));
});
test('舊 v1 仍可匯入；舊草稿無新增欄位',()=>{
 const old={...s};delete old.area;assert(!('area' in D.validateDraft({...draft,strokes:[old]}).strokes[0]));
 assert.deepEqual(D.parseBackup({v:1,entries:[]}).entries,[]);
});
function MapStorage(){this.map=new Map();this.getItem=k=>this.map.get(k)??null;this.setItem=(k,v)=>this.map.set(k,v);this.removeItem=k=>this.map.delete(k);}
test('四足前後與左右獨立保存，與既有未評分草稿共存',()=>{
 const feet=['F:R','F:L','B:R','B:L'].map((prefix,i)=>({...s,id:'foot-'+i,view:prefix[0],severity:i===0?0:7,area:{key:prefix+':jFoot:whole',label:[prefix+'足部',prefix+' foot']}}));
 const old={...s,id:'old-null',severity:null};delete old.area;
 const input={...draft,strokes:[old,...feet]},store=D.createStore(new MapStorage());assert(store.saveDraft(input).ok);
 assert.deepEqual(store.load().draft,input);assert.deepEqual(D.parseBackup(D.makeBackup([],[],input)).drawDraft,input);
});
test('足姿版本可選且保真，未知版本拒絕；舊紀錄不補版本',()=>{
 const v={...draft,strokes:[{...s,pose:'reference-feet-v1'}]};assert.deepEqual(D.validateDraft(v),v);assert.deepEqual(D.parseBackup(D.makeBackup([],[],v)).drawDraft,v);
 assert.throws(()=>D.validateDraft({...v,strokes:[{...s,pose:'unknown'}]}));assert(!('pose' in D.validateDraft(draft).strokes[0]));
});
test('不同足姿同一紀錄拒絕混合，不以錯誤底圖展示',()=>{
 assert.throws(()=>D.validateDraft({...draft,strokes:[s,{...s,id:'new',pose:'reference-feet-v1'}]}));
});

test('含區域或足姿的備份標記 v3；相容資料仍匯出 v2',()=>{
 const {area: ignored,...old}=s;
 const pose={...old,pose:'reference-feet-v1',severity:0};
 const legacy={id:1,date:draft.date,workout:'',parts:{'jKnee.R':{s:0,t:[],n:''}}};
 const located={...old,severity:0,location:{regions:['knee'],side:'R',surface:'outer'}};
 const saved={...draft,id:'legacy-freehand',strokes:[located]};
 const oldBackup=D.makeBackup([legacy],[saved],{...draft,strokes:[old]});
 assert.equal(oldBackup.v,2);
 assert.deepEqual(D.parseBackup(oldBackup),{entries:[legacy],drawEntries:[saved],drawDraft:{...draft,strokes:[old]}});
 for(const stroke of [s,pose]){
   const modern={...draft,id:'new',strokes:[stroke]};
   const modernDraft={...draft,strokes:[{...stroke,severity:null}]};
   assert.equal(D.makeBackup([], [modern]).v,3);
   assert.equal(D.makeBackup([], [], modernDraft).v,3);
   const backup=D.makeBackup([legacy],[saved,modern],modernDraft);
   const parsed=D.parseBackup(JSON.stringify(backup));
   assert.deepEqual(parsed,{entries:[legacy],drawEntries:[saved,modern],drawDraft:modernDraft});
   // Files produced during preview before tagging may still be labelled v2.
   assert.deepEqual(D.parseBackup({...backup,v:2}),parsed);
   const storage=new MapStorage(),store=D.createStore(storage);
   assert.deepEqual(store.load().entries,[]);
   assert.equal(storage.map.size,0);
   assert(store.importBackup(backup).ok);
   assert.deepEqual(store.load(),{entries:[saved,modern],draft:modernDraft,importedLegacy:[legacy],blocked:[]});
   const snapshot=[...storage.map];
   assert.equal(store.importBackup({...backup,v:4}).ok,false);
   assert.deepEqual([...storage.map],snapshot);
 }
});
test('v3 儲存區首次操作才寫入，舊版歷史與 0 分逐值保留',()=>{
 const storage=new MapStorage(), oldTab=D.createStore(storage), next=D.createVersionedStore(storage);
 const {area: ignored,...old}=s;
 const saved={...draft,id:'old',strokes:[{...old,severity:0}]}, oldDraft={...draft,strokes:[{...old,severity:null}]};
 assert(oldTab.saveEntry(saved).ok);assert(oldTab.saveDraft(oldDraft).ok);
 const before=[...storage.map];
 assert.deepEqual(next.load(),{entries:[saved],draft:oldDraft,importedLegacy:[],blocked:[]});
 assert.deepEqual([...storage.map],before);
 assert(next.saveDraft({...draft,strokes:[{...s,severity:null}]}).ok);
 assert.deepEqual([...storage.map].filter(([key])=>key!==D.VERSIONED_STORAGE_KEY),before);
 assert(next.saveEntry({...draft,id:'new'}).ok);
 assert.deepEqual(next.load().entries,[saved,{...draft,id:'new'}]);
 assert.deepEqual(oldTab.load().entries,[saved]); // Downgrade cannot read the v3 history.
 const exported=D.makeBackup([],next.load().entries,next.load().draft);
 assert.equal(exported.v,3);
 assert.deepEqual(D.parseBackup(JSON.stringify(exported)).drawEntries,next.load().entries);
 const currentRaw=storage.getItem(D.VERSIONED_STORAGE_KEY);
 assert(oldTab.saveDraft({...oldDraft,workout:'old tab only'}).ok); // Same v2 revision.
 assert.equal(next.load().legacyConflict,true);
 assert.deepEqual(next.load().entries,[saved,{...draft,id:'new'}]);
 assert.equal(next.saveEntry({...draft,id:'blocked'}).ok,false);
 assert.equal(next.deleteEntry('new').ok,false);
 assert.equal(next.importBackup(exported).ok,false);
 assert.equal(storage.getItem(D.VERSIONED_STORAGE_KEY),currentRaw);
 assert.equal(oldTab.load().draft.workout,'old tab only');
 const raw=[...storage.map];
 assert.deepEqual(D.parseBackup(next.legacyBackup()),{entries:[],drawEntries:[saved],drawDraft:{...oldDraft,workout:'old tab only'}});
 assert.deepEqual([...storage.map],raw);
});
test('v2 寫入即使插入 v3 升級中也無法覆蓋 v3，後續封鎖',()=>{
 const storage=new MapStorage(), oldTab=D.createStore(storage), next=D.createVersionedStore(storage);
 const {area: ignored,...old}=s;
 const before={...draft,id:'before',strokes:[old]}, concurrent={...draft,id:'concurrent',strokes:[old]};
 assert(oldTab.saveEntry(before).ok);
 const write=storage.setItem;
 storage.setItem=(key,value)=>{if(key===D.VERSIONED_STORAGE_KEY)assert(oldTab.saveEntry(concurrent).ok);write(key,value)};
 assert(next.saveEntry({...draft,id:'modern'}).ok);
 assert.deepEqual(next.load().entries.map(e=>e.id),['before','modern']);
 assert.deepEqual(oldTab.load().entries.map(e=>e.id),['before','concurrent']);
 assert.equal(next.load().legacyConflict,true);
 assert.equal(next.saveDraft(draft).ok,false);
});
test('v3 升級遇到驗證失敗或空間不足，完全不變更舊值',()=>{
 const storage=new MapStorage(), oldTab=D.createStore(storage), next=D.createVersionedStore(storage);
 const {area: ignored,...old}=s;
 assert(oldTab.saveDraft({...draft,strokes:[old]}).ok);
 const before=[...storage.map];
 assert.equal(next.saveDraft({...draft,strokes:[{...s,severity:50}]}).ok,false);
 storage.setItem=()=>{throw Error('quota')};
 assert.equal(next.saveDraft(draft).ok,false);
 assert.deepEqual([...storage.map],before);
 assert.deepEqual(next.load().draft,{...draft,strokes:[old]});
});

test('舊分支備份遇到損壞原值拒絕，不偽造空白備份',()=>{
 const storage=new MapStorage(), next=D.createVersionedStore(storage);
 storage.setItem(D.KEYS.draft,'{broken'); const raw=[...storage.map];
 assert.throws(()=>next.legacyBackup(),/無法安全備份/);
 assert.deepEqual([...storage.map],raw);
});
test('安全儲存鎖不可用時所有新版變更拒絕，不寫入；仍可讀取與備份',async()=>{
 const storage=new MapStorage(), previous=D.createStore(storage);
 const {area: ignored,...old}=s;assert(previous.saveEntry({...draft,id:'old',strokes:[old]}).ok);
 const before=[...storage.map];
 for(const locks of [undefined,{request:()=>Promise.reject(Error('denied'))},{request:(_n,_o,cb)=>cb(null)}]){
   const current=D.createLockedVersionedStore(storage,locks);
   assert.equal(current.load().entries[0].id,'old');
   assert.equal(current.legacyBackup().drawEntries[0].id,'old');
   for(const action of [current.saveDraft(draft),current.saveEntry({...draft,id:'new'}),current.deleteEntry('old'),current.importBackup({v:1,entries:[]})]){
     assert.equal((await action).ok,false);
   }
   assert.deepEqual([...storage.map],before);
 }
});
test('新版變更排隊時固定輸入，進鎖後才開始讀取和寫入',async()=>{
 const storage=new MapStorage(), requests=[];
 const locks={request(name,options,fn){assert.equal(name,D.STORAGE_LOCK_NAME);assert.deepEqual(options,{mode:'exclusive'});return new Promise(resolve=>requests.push(()=>resolve(fn({name}))))}};
 const current=D.createLockedVersionedStore(storage,locks);
 const editable={...draft,workout:'before'}, pending=current.saveDraft(editable);
 editable.workout='mutated';
 const saved=current.saveEntry({...draft,id:'saved'}), autosave=current.saveDraft({...draft,workout:'later'});
 assert.deepEqual([...storage.map],[]);
 requests.shift()();assert((await pending).ok);assert.equal(current.load().draft.workout,'before');
 requests.shift()();assert((await saved).ok);
 requests.shift()();assert((await autosave).ok);
 assert.deepEqual(current.load().entries.map(e=>e.id),['saved']);
 assert.equal(current.load().draft.workout,'later');
});
test('現有 v3 歷史或草稿不合法時，封鎖全部變更且原始封套逐位元保留',async()=>{
 const locks={request:async(name,{mode},callback)=>callback({name,mode})};
 for(const index of [0,1]){
   const storage=new MapStorage(), current=D.createLockedVersionedStore(storage,locks);
   assert((await current.saveEntry({...draft,id:'saved'})).ok);
   assert((await current.saveDraft(draft)).ok);
   const envelope=JSON.parse(storage.getItem(D.VERSIONED_STORAGE_KEY));
   envelope.active[index]='{broken';
   storage.setItem(D.VERSIONED_STORAGE_KEY,JSON.stringify(envelope));
   const before=[...storage.map];
   assert.deepEqual(current.load().blocked,[index===0?D.KEYS.entries:D.KEYS.draft]);
   for(const result of [current.saveDraft(draft),current.saveEntry({...draft,id:'new'}),current.deleteEntry('saved'),current.importBackup({v:1,entries:[]})]){
     assert.equal((await result).ok,false);
   }
   assert.deepEqual([...storage.map],before);
 }
});
