/* 手繪紀錄資料契約：不存取 DOM，不自動讀寫任何儲存區。 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FREEHAND_DATA = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const KEYS = Object.freeze({entries:'bodymap.draw.v2',draft:'bodymap.draw.draft.v2'});
  const PARTS = Object.freeze(['scm','traps','chest','deltoid','biceps','forearmF','abs','obliques','hipFlexor','quads','adductors','itBand','shin','rhomboid','lats','erector','rearDelt','rotator','triceps','forearmE','gluteMax','gluteMed','hamstrings','calf','achilles','jNeck','jShoulder','jElbow','jWrist','jHand','jThoracic','jLumbar','jSI','jHip','jKnee','jAnkle','jFoot'].flatMap(id => ['R','L'].map(side => id+'.'+side)));
  const LOCATION_REGIONS = Object.freeze(['neck','shoulder','chest','upperArm','elbow','forearm','wrist','hand','abdomen','upperBack','lowerBack','pelvis','hip','buttock','thigh','knee','lowerLeg','ankle','foot']);
  const VIEWS = Object.freeze(['F','B','RI','RO','LI','LO']);
  const LEGACY_TYPES = ['sore','pain','tight','sharp','numb'];
  const LEGACY_MAP = {neck:'jNeck',shoulder:'jShoulder',scapula:'rhomboid',upperBack:'jThoracic',lowerBack:'jLumbar',elbow:'jElbow',hip:'jHip',glute:'gluteMax',thighF:'quads',thighB:'hamstrings',knee:'jKnee',ankle:'jAnkle'};
  const MAX_ENTRIES = 10000, MAX_TEXT = 10000;
  const own = (object,key) => Object.prototype.hasOwnProperty.call(object,key);
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const clone = value => JSON.parse(JSON.stringify(value));
  const fail = message => { throw new Error(message); };
  const safeId = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9-]{0,127}$/.test(value);
  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value+'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
  }
  function today() {
    const date = new Date();
    return new Date(date-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
  }
  function emptyDraft(date = today()) { return {date,workout:'',strokes:[]}; }
  function text(value) {
    if (typeof value !== 'string' || value.length > MAX_TEXT) fail('文字格式不正確或超過 10000 字元。');
    return value;
  }
  // 與 freehand-location 的封閉白名單同步；不依賴 DOM 或另一支 script。
  function validateLocation(value) {
    if (!record(value) || !Array.isArray(value.regions) || !value.regions.length || value.regions.length > LOCATION_REGIONS.length || value.regions.some(id => !LOCATION_REGIONS.includes(id)) || new Set(value.regions).size !== value.regions.length || ![null,'R','L'].includes(value.side) || ![null,'inner','outer','front','back'].includes(value.surface)) fail('體表位置格式不正確。');
    return {regions:[...value.regions],side:value.side,surface:value.surface};
  }
  // Optional numeric area marks share the existing v2 stroke contract.
  // No imported SVG/HTML is accepted. Absent metadata preserves old records.
  const AREA_IDS = new Set([...PARTS.map(p=>p.split('.')[0]),'head','neckBase','sternum','lateralRibs','gaohuang','backWaistSide','backWaistMiddle','hipSide','hipBackInner','kneeOuter','kneeInner','kneeBelow','ankleOuter','ankleInner']);
  const UPPER_AREAS=new Set(['F:R:chest:upper','F:L:chest:upper']);
  const containsUpper=entry=>Array.isArray(entry?.strokes)&&entry.strokes.some(s=>UPPER_AREAS.has(s?.area?.key));
  function validateArea(area,view) {
    if(!record(area)||typeof area.key!=='string'||!Array.isArray(area.label)||area.label.length!==2||area.label.some(s=>typeof s!=='string'||!s.trim()||s.length>120))fail('點選區域格式不正確。');
    if(view==='F'&&UPPER_AREAS.has(area.key))return {key:area.key,label:[...area.label]};
    const [v,side,id,zone,lane,...rest]=area.key.split(':');
    if(v!==view||!['F','B'].includes(v)||!['R','L','C'].includes(side)||!AREA_IDS.has(id)||!['whole','inner','center','outer'].includes(zone)||rest.length||(lane!==undefined&&!['inner','center','outer'].includes(lane))||((side==='C')!==['head','neckBase','sternum'].includes(id)))fail('點選區域格式不正確。');
    return {key:area.key,label:[...area.label]};
  }
  function stroke(value, saved) {
    if (!record(value) || !safeId(value.id) || !VIEWS.includes(value.view) || value.artVersion !== 'surface-v1') fail('筆畫識別或人體圖版本不正確。');
    if (!Array.isArray(value.points) || value.points.length < 1 || value.points.length > 2000) fail('每筆畫需要 1 至 2000 個座標。');
    if(own(value,'pose')&&!['reference-feet-v1','reference-feet-v2'].includes(value.pose))fail('足部圖形版本不正確。');
    const points = value.points.map(point => {
      if (!Array.isArray(point) || point.length !== 2 || point.some(n => typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 1)) fail('筆畫座標必須介於 0 與 1。');
      return [...point];
    });
    if (typeof value.width !== 'number' || !Number.isFinite(value.width) || value.width < 0.001 || value.width > 0.2) fail('筆畫寬度不正確。');
    if (!(value.severity === null && !saved) && !(Number.isInteger(value.severity) && value.severity >= 0 && value.severity <= 10)) fail('請為每一筆畫評分（0 至 10）。');
    if (value.part !== null && !PARTS.includes(value.part)) fail('部位標籤不正確。');
    return {id:value.id,view:value.view,artVersion:'surface-v1',points,width:value.width,severity:value.severity,part:value.part,note:text(value.note),...(own(value,'pose')?{pose:value.pose}:{}),...(own(value,'area')?{area:validateArea(value.area,value.view)}:{}),...(own(value,'location') ? {location:validateLocation(value.location)} : {})};
  }
  function normalize(value, saved) {
    if (!record(value) || !validDate(value.date) || !Array.isArray(value.strokes) || value.strokes.length > 200 || (saved && !value.strokes.length)) fail('日期或筆畫數量不正確。');
    if (saved && !safeId(value.id)) fail('紀錄識別不正確。');
    const ids = new Set();
    const strokes = value.strokes.map(value => {
      const item = stroke(value,saved);
      if (ids.has(item.id)) fail('同一紀錄內的筆畫識別不可重複。');
      ids.add(item.id);
      return item;
    });
    if(new Set(strokes.map(s=>s.pose||'legacy')).size>1)fail('同一紀錄不能混合不同足姿版本。');
    return {...(saved ? {id:value.id} : {}),date:value.date,workout:text(value.workout),strokes};
  }
  const validateDraft = value => normalize(value,false);
  const validateEntry = value => normalize(value,true);
  function normalizeLegacy(value) {
    if (!record(value) || !Number.isSafeInteger(value.id) || value.id < 0 || !validDate(value.date) || typeof value.workout !== 'string' || !record(value.parts)) fail('舊版紀錄格式不正確。');
    const parts = {};
    for (const [key,item] of Object.entries(value.parts)) {
      const [part,side,...extra] = key.split('.');
      const mapped = (own(LEGACY_MAP,part) ? LEGACY_MAP[part] : part)+'.'+side;
      if (extra.length || !PARTS.includes(mapped) || own(parts,mapped) || !record(item) || !Number.isInteger(item.s) || item.s < 0 || item.s > 10 || !Array.isArray(item.t) || item.t.some(type => !LEGACY_TYPES.includes(type)) || typeof item.n !== 'string') fail('舊版部位格式不正確。');
      parts[mapped] = {s:item.s,t:[...new Set(item.t)],n:item.n};
    }
    return {id:value.id,date:value.date,workout:value.workout,parts};
  }
  function list(value, normalizer) {
    if (!Array.isArray(value) || value.length > MAX_ENTRIES) fail('紀錄清單格式不正確或超過 10000 筆。');
    return value.map(normalizer);
  }
  // 固定欄位順序後比較內容；筆畫順序代表繪製順序，不能重排。
  function mergeEntries(existing,incoming) {
    const merged = [], ids = new Map();
    for (const entry of [...list(existing,validateEntry),...list(incoming,validateEntry)]) {
      const serialized = JSON.stringify(entry);
      if (ids.has(entry.id)) {
        if (ids.get(entry.id) !== serialized) fail('相同紀錄識別含不同內容；整批匯入已取消。');
      } else { ids.set(entry.id,serialized); merged.push(entry); }
    }
    if (merged.length > MAX_ENTRIES) fail('紀錄超過 10000 筆。');
    return merged;
  }
  // 保留既有 v1 行為：跨備份碰到同一舊版 ID 時以現有紀錄為準。
  function mergeLegacy(existing,incoming) {
    const merged = [], ids = new Set();
    for (const entry of [...list(existing,normalizeLegacy),...list(incoming,normalizeLegacy)]) {
      if (!ids.has(entry.id)) { ids.add(entry.id); merged.push(entry); }
    }
    if (merged.length > MAX_ENTRIES) fail('舊版紀錄超過 10000 筆。');
    return merged;
  }
  function legacyList(value) {
    const entries = list(value,normalizeLegacy), ids = new Set();
    for (const entry of entries) {
      if (ids.has(entry.id)) fail('舊版備份含重複識別。');
      ids.add(entry.id);
    }
    return entries;
  }
  function parseBackup(value) {
    if (typeof value === 'string') {
      value = JSON.parse(value);
    }
    if (Array.isArray(value)) return {entries:legacyList(value),drawEntries:[]};
    if (!record(value)) fail('備份格式不正確。');
    if (value.v === undefined || value.v === 1) return {entries:legacyList(value.entries),drawEntries:[]};
    if (value.v !== 2 && value.v !== 3) fail('不支援此備份版本。');
    return {entries:legacyList(value.entries),drawEntries:mergeEntries([],value.drawEntries),...(own(value,'drawDraft') ? {drawDraft:validateDraft(value.drawDraft)} : {})};
  }
  function makeBackup(legacyEntries,drawEntries,drawDraft) {
    const entries = mergeLegacy([],legacyEntries), saved = mergeEntries([],drawEntries);
    const draft = drawDraft === undefined ? undefined : validateDraft(drawDraft);
    const hasNewMetadata = entry => entry.strokes.some(item => own(item,'area') || own(item,'pose'));
    // Older v2 readers silently strip these fields. Mark affected backups so they refuse the file instead.
    const v = saved.some(hasNewMetadata) || (draft !== undefined && hasNewMetadata(draft)) ? 3 : 2;
    return {v,entries,drawEntries:saved,...(draft === undefined ? {} : {drawDraft:draft})};
  }
  function trend(entries,part) {
    const selector=record(part)&&own(part,'location')?validateLocation(part.location):null;
    if(!selector&&part!==null&&!PARTS.includes(part))fail('趨勢部位不正確。');
    const key=value=>JSON.stringify({regions:[...value.regions].sort(),side:value.side,surface:value.surface});
    return mergeEntries([],entries).flatMap(entry=>entry.strokes.filter(item=>selector?own(item,'location')&&key(item.location)===key(selector):item.part===part).map(item=>({entryId:entry.id,strokeId:item.id,date:entry.date,severity:item.severity}))).sort((a,b)=>a.date.localeCompare(b.date));
  }
  function csv(entries,includeText = false) {
    const cell = value => {
      let valueText = String(value === null ? '' : value);
      if (/^[\s\uFEFF]*[=+\-@]/.test(valueText)) valueText = "'"+valueText;
      return '"'+valueText.replace(/"/g,'""')+'"';
    };
    const normalized = mergeEntries([],entries), hasLocation = normalized.some(entry => entry.strokes.some(item => own(item,'location')));
    // 舊資料不補位置；新資料匯出已保存的體表描述，原有欄位順序不變。
    const side = item => ['RI','RO'].includes(item.view) ? 'R' : ['LI','LO'].includes(item.view) ? 'L' : own(item,'location') ? item.location.side || '' : item.part === null ? '' : item.part.split('.')[1];
    const rows = [['entry_id','date','stroke_id','view','side','part','severity',...(includeText ? ['workout','note'] : []),...(hasLocation ? ['location'] : [])]];
    for (const entry of normalized) for (const item of entry.strokes) rows.push([entry.id,entry.date,item.id,item.view,side(item),item.part,item.severity,...(includeText ? [entry.workout,item.note] : []),...(hasLocation ? [own(item,'location') ? JSON.stringify(item.location) : ''] : [])]);
    return rows.map(row => row.map(cell).join(',')).join('\r\n');
  }
  function createStore(storage) {
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') fail('需要可用的瀏覽器儲存介面。');
    const blocked = new Set();
    const initial = () => ({v:2,revision:0,drawEntries:[],importedLegacy:[],drawDraft:emptyDraft()});
    function read(key,validate,fallback) {
      try {
        const raw = storage.getItem(key);
        return raw === null ? fallback : validate(JSON.parse(raw));
      } catch (_) { blocked.add(key); return fallback; }
    }
    function envelope(value) {
      if (!record(value) || value.v !== 2 || !Number.isSafeInteger(value.revision) || value.revision < 0) fail('儲存格式不正確。');
      return {v:2,revision:value.revision,drawEntries:mergeEntries([],value.drawEntries),importedLegacy:legacyList(value.importedLegacy),drawDraft:validateDraft(value.drawDraft)};
    }
    function readState() {
      const main = read(KEYS.entries,envelope,initial());
      const draftRecord = read(KEYS.draft,value => {
        if (!record(value) || value.v !== 2 || !Number.isSafeInteger(value.revision) || value.revision < 0) fail('草稿儲存格式不正確。');
        return {revision:value.revision,draft:validateDraft(value.draft)};
      },null);
      return {main,draft:draftRecord && draftRecord.revision === main.revision ? draftRecord.draft : main.drawDraft};
    }
    function load() {
      const state = readState();
      return clone({entries:state.main.drawEntries,draft:state.draft,importedLegacy:state.main.importedLegacy,blocked:[...blocked]});
    }
    function write(key,value) {
      if (blocked.has(key)) return {ok:false,error:'既有資料無法安全讀取，已停止覆寫；請先備份原始網站資料。'};
      try { storage.setItem(key,JSON.stringify(value)); return {ok:true}; }
      catch (_) { return {ok:false,error:'瀏覽器未能保存變更，請保留頁面並匯出備份後重試。'}; }
    }
    function attempt(action) { try { return action(); } catch (error) { return {ok:false,error:error.message}; } }
    function commit(state,entries,legacy,draft) {
      if (state.main.revision === Number.MAX_SAFE_INTEGER) fail('儲存版本已達上限；請先匯出完整備份。');
      return write(KEYS.entries,{v:2,revision:state.main.revision+1,drawEntries:entries,importedLegacy:legacy,drawDraft:draft});
    }
    function saveDraft(value) {
      return attempt(() => {
        const draft = validateDraft(value), state = readState();
        if (blocked.has(KEYS.entries)) return {ok:false,error:'歷史資料無法安全讀取，暫停儲存草稿以避免混淆。'};
        return write(KEYS.draft,{v:2,revision:state.main.revision,draft});
      });
    }
    function saveEntry(value) {
      return attempt(() => {
        const entry = validateEntry(value), state = readState();
        const result = commit(state,mergeEntries(state.main.drawEntries,[entry]),state.main.importedLegacy,emptyDraft(entry.date));
        if (!result.ok) return result;
        // 新 revision 已使舊草稿失效；清除失敗不會讓儲存的紀錄變成失敗或重現草稿。
        if (blocked.has(KEYS.draft)) return {ok:true,warning:'紀錄已儲存；無法讀取的舊草稿原始資料仍保留。'};
        try {
          if (typeof storage.removeItem === 'function') storage.removeItem(KEYS.draft);
          else storage.setItem(KEYS.draft,JSON.stringify({v:2,revision:state.main.revision+1,draft:emptyDraft(entry.date)}));
          return result;
        } catch (_) { return {ok:true,warning:'紀錄已儲存；舊草稿清理失敗，但不會再次載入。'}; }
      });
    }
    function importBackup(value) {
      return attempt(() => {
        // 接受 parseBackup 的回傳，也接受原始備份；驗證整批後才進行單次寫入。
        const parsed = parseBackup(record(value) && !own(value,'v') && own(value,'drawEntries') ? {v:2,...value} : value);
        const state = readState();
        return commit(state,mergeEntries(state.main.drawEntries,parsed.drawEntries),mergeLegacy(state.main.importedLegacy,parsed.entries),own(parsed,'drawDraft') ? parsed.drawDraft : state.draft);
      });
    }
    function deleteEntry(id) {
      return attempt(() => {
        if (!safeId(id)) fail('紀錄識別不正確。');
        const state = readState();
        return commit(state,state.main.drawEntries.filter(entry => entry.id !== id),state.main.importedLegacy,state.draft);
      });
    }
    return Object.freeze({load,saveDraft,saveEntry,importBackup,deleteEntry});
  }
  const VERSIONED_STORAGE_KEY = 'bodymap.draw.v3';
  // Keep both v2 values untouched. They are also the exact cutover snapshot: the
  // old app can modify its draft without changing the v2 main revision.
  const READER_ONLY_MESSAGE='V2_POSE_READ_ONLY',UPPER_READER_ONLY_MESSAGE='UPPER_CHEST_READ_ONLY';
  // Check known record slots, including revision-hidden drafts and the frozen
  // legacy copy. A hidden upper record must never be overwritten by this reader.
  function rawContainsUpper(raw){
    if(raw===null)return false;
    try{const value=JSON.parse(raw);
    return containsUpper(value?.draft)||containsUpper(value?.drawDraft)||(Array.isArray(value?.drawEntries)&&value.drawEntries.some(containsUpper));}catch{return false;}
  }
  function introducesUpper(method,value){
    if(method==='saveDraft'||method==='saveEntry')return containsUpper(value);
    if(method==='importBackup'){
      const data=parseBackup(record(value)&&!own(value,'v')&&own(value,'drawEntries')?{v:2,...value}:value);
      return containsUpper(data.drawDraft)||data.drawEntries.some(containsUpper);
    }
    return false;
  }
  const containsV2 = entry => entry?.strokes?.some(s=>s.pose==='reference-feet-v2') === true;
  const hasReadOnlyV2 = value => containsV2(value?.draft)||value?.entries?.some(containsV2)===true;
  function introducesV2(method,value){
    if(method==='saveDraft'||method==='saveEntry')return containsV2(value);
    if(method==='importBackup'){
      const data=parseBackup(record(value)&&!own(value,'v')&&own(value,'drawEntries')?{v:2,...value}:value);
      return containsV2(data.drawDraft)||data.drawEntries.some(containsV2);
    }
    return false;
  }
  const validUpperPose=item=>!containsUpper(item)||item.strokes.filter(s=>UPPER_AREAS.has(s.area?.key)).every(s=>s.pose==='reference-feet-v2'&&s.view==='F');
  function upperInputAllowed(method,value){
    if(method==='saveDraft'||method==='saveEntry')return validUpperPose(value);
    if(method==='importBackup'){
      const data=parseBackup(record(value)&&!own(value,'v')&&own(value,'drawEntries')?{v:2,...value}:value);
      return validUpperPose(data.drawDraft)&&data.drawEntries.every(validUpperPose);
    }
    return true;
  }
  function uniqueUpperShadow(raws,data){
    if(data.blocked.length)return true;
    const logicalDrafts=new Set([data.draft,...data.entries].map(item=>JSON.stringify(validateDraft(item))));
    const logicalEntries=new Set(data.entries.map(item=>JSON.stringify(validateEntry(item))));
    if(!validUpperPose(data.draft)||!data.entries.every(validUpperPose))return true;
    try{
      for(const raw of raws){
        if(!rawContainsUpper(raw))continue;
        const value=JSON.parse(raw);
        for(const draft of [value.draft,value.drawDraft]){
          if(containsUpper(draft)&&(!validUpperPose(draft)||!logicalDrafts.has(JSON.stringify(validateDraft(draft)))))return true;
        }
        for(const entry of (value.drawEntries||[])){
          if(containsUpper(entry)&&(!validUpperPose(entry)||!logicalEntries.has(JSON.stringify(validateEntry(entry)))))return true;
        }
      }
      return false;
    }catch{return true;}
  }
  // Saved-entry deletion does not authorize deleting an already hidden draft.
  // A draft matching a saved entry (but not the visible draft) is permitted by
  // the canonical duplicate guard; a delete would silently discard that raw
  // slot even if the user selected an unrelated entry. Refuse that operation.
  function hasHiddenUpperDraft(active,visibleDraft){
    const visible=JSON.stringify(validateDraft(visibleDraft));
    for(const raw of active){
      if(!rawContainsUpper(raw))continue;
      const value=JSON.parse(raw);
      for(const draft of [value.drawDraft,value.draft]){
        if(containsUpper(draft)&&JSON.stringify(validateDraft(draft))!==visible)return true;
      }
    }
    return false;
  }
  // A valid, already-visible upper draft can be imported into the main slot.
  // An intentional edit/clear then writes the matching revision draft slot.
  // Do not turn that previously visible copy into a newly hidden recovery
  // record on the next load. Only reconcile upper draft slots after the
  // pre-mutation unique-shadow guard passed; frozen/live legacy strings are
  // never changed. Non-upper payloads follow the original codec unchanged.
  function reconcileSupersededUpperDraft(values,inner) {
    const next=inner.load();
    const rawMain=values.get(KEYS.entries),rawDraft=values.get(KEYS.draft);
    const main=rawMain===null?null:JSON.parse(rawMain);
    const draft=rawDraft===null?null:JSON.parse(rawDraft);
    if(containsUpper(main?.drawDraft)&&JSON.stringify(validateDraft(main.drawDraft))!==JSON.stringify(next.draft)){
      values.set(KEYS.entries,JSON.stringify({...main,drawDraft:next.draft}));
    }
    if(containsUpper(draft?.draft)&&draft.revision!==(main?.revision??0))values.set(KEYS.draft,null);
  }
  function createVersionedStore(storage,{allowV2Write=false,allowUpperWrite=false}={}) {
    const upperEnabled=allowV2Write===true&&allowUpperWrite===true;
    const keys = [KEYS.entries,KEYS.draft];
    const validRaw = value => Array.isArray(value) && value.length === 2 && value.every(raw => raw === null || typeof raw === 'string');
    function readRaw() { return keys.map(key => storage.getItem(key)); }
    function transaction() {
      const original = storage.getItem(VERSIONED_STORAGE_KEY);
      const legacy = readRaw();
      const saved = original === null ? {v:3,legacy,active:legacy} : JSON.parse(original);
      if (!record(saved) || saved.v !== 3 || !validRaw(saved.legacy) || !validRaw(saved.active)) fail('儲存格式不正確。');
      const conflict = saved.legacy.some((raw,index) => raw !== legacy[index]);
      const values = new Map(keys.map((key,index) => [key,saved.active[index]]));
      const inner = createStore({
        getItem:key=>values.get(key),
        setItem:(key,value)=>values.set(key,value),
        removeItem:key=>values.set(key,null)
      });
      // Before the first v3 envelope, the editor rendered the legacy keys.
      // A stale writer must not treat all pre-cutover states as the same null.
      const observation=original!==null?original:legacy.some(raw=>raw!==null)?JSON.stringify(legacy):null;
      // Deduplicate identical strings for this transaction only; never cache raw records across loads.
      const rawSources=[...new Set([...legacy,...saved.legacy,...saved.active])],hasUpper=rawSources.some(rawContainsUpper);
      // An upper value in the pre-cutover raw slots is anomalous: no
      // supported prior writer could create it. Keep it recovery-only even
      // if a visible active copy matches, so ordinary edits never strand it.
      const legacyUpper=[...new Set([...legacy,...saved.legacy])].some(rawContainsUpper);
      const upperReadOnly=hasUpper&&(!upperEnabled||legacyUpper||uniqueUpperShadow(rawSources,inner.load()));
      const upperDeleteReadOnly=upperEnabled&&!upperReadOnly&&hasUpper&&hasHiddenUpperDraft(saved.active,inner.load().draft);
      return {original,observation,saved,conflict,values,inner,upperReadOnly,upperDeleteReadOnly,hasUpper,legacy};
    }
    function load() {
      try {
        const {observation,conflict,inner,upperReadOnly,upperDeleteReadOnly} = transaction();
        const read = inner.load();
        const data = allowV2Write ? {...read,writeSnapshot:observation}
          : hasReadOnlyV2(read)?{...read,readOnlyV2:true}:read;
        const result=upperReadOnly?{...data,readOnlyUpper:true}:upperDeleteReadOnly?{...data,upperDeleteReadOnly:true}:data;
        return conflict ? {...result,blocked:[...result.blocked,VERSIONED_STORAGE_KEY],legacyConflict:true} : result;
      } catch (_) {
        return {entries:[],draft:emptyDraft(),importedLegacy:[],blocked:[VERSIONED_STORAGE_KEY]};
      }
    }
    function mutate(method,value,writeSnapshot) {
      try {
        const {original,observation,saved,conflict,values,inner,upperReadOnly,upperDeleteReadOnly,hasUpper,legacy} = transaction();
        if(upperReadOnly||(!upperEnabled&&introducesUpper(method,value))||(upperEnabled&&!upperInputAllowed(method,value)))fail(UPPER_READER_ONLY_MESSAGE);
        // Writer callers supply the exact observed state; null means empty pre-cutover storage.
        // Compare inside the lock, before touching either a draft or an entry.
        if(allowV2Write&&(writeSnapshot===undefined||writeSnapshot!==observation))fail('STALE_WRITE_SNAPSHOT');
        if (conflict) fail('偵測到舊版另有變更，已停止儲存；請保留兩個版本的備份。');
        // The v3 envelope is one write: do not replace it if either active payload is unreadable.
        const data=inner.load();
        if (data.blocked.length) fail('無法安全讀取既有資料，已停止儲存。');
        if(!allowV2Write&&(hasReadOnlyV2(data)||introducesV2(method,value)))fail(READER_ONLY_MESSAGE);
        if(method==='deleteEntry'&&upperDeleteReadOnly)fail(UPPER_READER_ONLY_MESSAGE);
        const result = inner[method](value);
        if (!result.ok) return result;
        // In active mode, guard both before and after the proposed write. A
        // surviving distinct frozen/live legacy upper value must not become
        // newly hidden by an otherwise legitimate edit; refuse atomically.
        if(upperEnabled&&(hasUpper||keys.some(key=>rawContainsUpper(values.get(key))))){
          reconcileSupersededUpperDraft(values,inner);
          if(uniqueUpperShadow([...legacy,...saved.legacy,...keys.map(key=>values.get(key))],inner.load()))fail(UPPER_READER_ONLY_MESSAGE);
        }
        const active = keys.map(key => values.get(key));
        if (sameRaw(saved.active,active)) return allowV2Write?{...result,writeSnapshot:observation}:result;
        const payload = JSON.stringify({v:3,legacy:saved.legacy,active});
        if (storage.getItem(VERSIONED_STORAGE_KEY) !== original || !sameRaw(saved.legacy,readRaw())) fail('資料已在其他分頁變更，已停止儲存；請保留備份。');
        storage.setItem(VERSIONED_STORAGE_KEY,payload);
        // Return what this operation wrote, never a later tab’s value.
        return allowV2Write?{...result,writeSnapshot:payload}:result;
      } catch(error) { return {ok:false,error:error.message}; }
    }
    function sameRaw(expected, actual) { return expected.every((raw,index)=>raw===actual[index]); }
    function legacyBackup() {
      const raw = readRaw();
      const data = createStore({getItem:key=>raw[keys.indexOf(key)],setItem:()=>fail('備份只讀。')}).load();
      if (data.blocked.length || !sameRaw(raw,readRaw())) fail('無法安全備份舊版儲存資料。');
      return makeBackup(data.importedLegacy,data.entries,data.draft);
    }
    function upperRawRecovery(){
      const {original,legacy,hasUpper}=transaction();
      if(!hasUpper||storage.getItem(VERSIONED_STORAGE_KEY)!==original||!sameRaw(legacy,readRaw()))fail('Recovery snapshot unavailable.');
      // Recovery-only, not a normal import file. Retain every exact stored string.
      return {kind:'soreness-upper-recovery-raw',values:{[VERSIONED_STORAGE_KEY]:original,...Object.fromEntries(keys.map((key,i)=>[key,legacy[i]]))}};
    }
    return Object.freeze({load,legacyBackup,upperRawRecovery,...Object.fromEntries(['saveDraft','saveEntry','importBackup','deleteEntry'].map(method=>[method,(value,snapshot)=>mutate(method,value,snapshot)]))});
  }
  const STORAGE_LOCK_NAME = 'bodymap.draw.v3-write';
  function createLockedVersionedStore(storage,locks,options) {
    const local = createVersionedStore(storage,options);
    async function mutate(method,value,writeSnapshot) {
      if (!locks || typeof locks.request !== 'function') {
        return {ok:false,error:'此瀏覽器無法安全協調分頁儲存；請下載備份。'};
      }
      try {
        // Capture the user's input immediately, not later when a queued lock is granted.
        const snapshot = structuredClone(value);
        return await locks.request(STORAGE_LOCK_NAME,{mode:'exclusive'},lock => {
          if (!lock) fail('無法取得安全儲存鎖；請下載備份再重試。');
          // The entire fresh read, validation, and write happen under the same lock.
          return local[method](snapshot,writeSnapshot);
        });
      } catch (_) {
        return {ok:false,error:'無法取得安全儲存鎖或保留變更；請下載備份再重試。'};
      }
    }
    return Object.freeze({load:local.load,legacyBackup:local.legacyBackup,upperRawRecovery:local.upperRawRecovery,...Object.fromEntries(
      ['saveDraft','saveEntry','importBackup','deleteEntry'].map(method=>[method,(value,snapshot)=>mutate(method,value,snapshot)])
    )});
  }
  // Isolated per-page writer queue. The page must bind its starting snapshot to
  // the exact data it renders, and must not re-adopt a remote snapshot implicitly.
  function createPoseWriteSession(writer,initialSnapshot) {
    let snapshot=initialSnapshot, tail=Promise.resolve(), pending=0;
    const methods=['saveDraft','saveEntry','importBackup','deleteEntry'];
    function queue(method,value) {
      let captured;
      try { captured=structuredClone(value); }
      catch (_) { return Promise.resolve({ok:false,error:'WRITE_INPUT_UNAVAILABLE'}); }
      pending++;
      const job=tail.then(async()=>{
        const result=await writer[method](captured,snapshot);
        if(result.ok){
          if(!own(result,'writeSnapshot'))fail('WRITER_SNAPSHOT_MISSING');
          snapshot=result.writeSnapshot;
        }
        return result;
      }).catch(error=>({ok:false,error:error.message})).finally(()=>{pending--;});
      tail=job;
      return job;
    }
    return Object.freeze({
      isBusy:()=>pending!==0,
      currentSnapshot:()=>snapshot,
      settle:()=>tail,
      ...Object.fromEntries(methods.map(method=>[method,value=>queue(method,value)]))
    });
  }
  return Object.freeze({KEYS,PARTS,VIEWS,validateLocation,validDate,emptyDraft,validateDraft,validateEntry,parseBackup,mergeEntries,makeBackup,csv,trend,createStore,createVersionedStore,createLockedVersionedStore,VERSIONED_STORAGE_KEY,STORAGE_LOCK_NAME,READER_ONLY_MESSAGE,UPPER_READER_ONLY_MESSAGE,containsUpper,createPoseWriteSession});
});
