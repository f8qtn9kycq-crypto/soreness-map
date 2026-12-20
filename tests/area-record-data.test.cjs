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
