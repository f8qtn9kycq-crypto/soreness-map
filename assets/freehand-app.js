/* 自由塗畫首頁：筆畫屬於主觀體表範圍，不推論肌肉或疾病。 */
(function(){
'use strict';
const D=window.FREEHAND_DATA,$=id=>document.getElementById(id),hasArt=!!window.FREEHAND_ART&&!!window.FEMALE_MAP;
if(!D||!window.detailedLocations){$('status').innerHTML='載入失敗 / Load failed. <a href="legacy.html">舊版記錄 / Legacy log</a>';return;}
const Summary=window.FREEHAND_SUMMARY;
let areaMap=null,recordMethod=new URLSearchParams(location.search).get('record')==='draw'?'draw':'area';
const A=hasArt?window.FREEHAND_ART:{version:'surface-v1',get:()=>({box:[0,0,320,1000],outline:'',decoration:'',labels:[]})};
const copy=x=>JSON.parse(JSON.stringify(x)),today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
const blank=()=>({date:today(),workout:'',strokes:[]});
let storage;try{storage=localStorage;}catch{storage={getItem(){throw Error('Unavailable');},setItem(){throw Error('Unavailable');},removeItem(){throw Error('Unavailable');}};}
// This integration is inert until a separately approved writer build changes this flag.
const writerBuildEnabled=true;
// Change only in a separately approved, reader-first activation release.
const upperChestWriterBuildEnabled=false;
const hasPoseArtwork=hasArt&&['F','B'].every(view=>{
 const a=A.get(view,'reference-feet-v2');
 return a?.pose==='reference-feet-v2'&&a.id===view&&typeof a.outline==='string'&&a.outline.trim()!==''&&Array.isArray(a.box)&&a.box.length===4&&a.box.every(Number.isFinite)&&a.box[2]>0&&a.box[3]>0;
});
const usePoseWriter=writerBuildEnabled&&hasPoseArtwork;
const useUpperWriter=upperChestWriterBuildEnabled&&usePoseWriter;
const store=D.createLockedVersionedStore(storage,navigator.locks,{allowV2Write:usePoseWriter,allowUpperWrite:useUpperWriter}),loaded=store.load();
const writes=usePoseWriter?D.createPoseWriteSession(store,loaded.writeSnapshot):store;
let lang='zh';try{lang=JSON.parse(storage.getItem('bodymap.lang'))==='en'?'en':'zh';}catch{}
function taggedReaderSide(draft){return draft?.strokes.find(s=>s.pose==='reference-feet-v2'&&['F','B'].includes(s.view))?.view;}
const S={lang,tab:'record',view:taggedReaderSide(loaded.draft)||'F',camera:null,mode:'draw',selected:null,draft:loaded.draft||blank(),entries:loaded.entries||[],importedLegacy:loaded.importedLegacy||[],undo:[],fresh:false,legacy:[],legacyInvalid:false,historyViews:{},historyMapId:null,range:30};
try{const raw=storage.getItem('bodymap.v1');S.legacy=raw===null?[]:D.parseBackup({v:1,entries:JSON.parse(raw)}).entries;}catch{S.legacyInvalid=true;}
const strings={
zh:{title:'痠痛記錄',record:'記錄',history:'歷史',trend:'趨勢',backup:'備份',F:'正面',B:'背面',RI:'右腿內側',RO:'右腿外側',LI:'左腿內側',LO:'左腿外側',drawHint:'在人體上塗出範圍，再點程度。點一下也能標記。',draw:'畫',pan:'移動',focus:'放大這裡',full:'全身',closer:'＋',farther:'−',undo:'復原',newStroke:'新增一筆',surfaceTitle:'腿部內側／外側',surfaceHint:'側面是腿部體表示意；各面獨立記錄，不會自動延伸到另一面。',pointTitle:'不用畫線，改用點選位置',pointHint:'調整水平／垂直位置後新增圓點；方向鍵可逐步調整。圓點須在人體內。',x:'水平位置',y:'垂直位置',addPoint:'新增圓點',entryOptions:'日期與訓練文字（選填）',date:'日期',workout:'訓練文字（選填）',save:'儲存本次紀錄',clear:'清空草稿',privacyHint:'資料只存在此瀏覽器；請定期匯出備份。',legacyLink:'舊版點選記錄／繼續舊草稿',historyTitle:'歷史紀錄',legacyTitle:'舊版紀錄',trendTitle:'部位趨勢',trendHint:'只顯示手動指定部位的有效分數；每筆獨立，不平均，不把缺值當零。舊版資料另保留在下方連結。',partLabel:'指定趨勢部位（選填）',noPart:'不指定部位',legacyTrend:'查看舊版部位趨勢',backupTitle:'備份與匯入',backupHint:'完整 JSON v2 包含舊紀錄、塗畫歷史及目前草稿。舊版程式不能還原 v2；另提供舊紀錄 v1。',exportAll:'完整 JSON v2',exportDraft:'下載草稿 JSON',exportOld:'舊紀錄 JSON v1',exportCSV:'塗畫 CSV',csvText:'CSV 包含訓練文字與備註（可能含敏感資訊）',csvHint:'CSV 每筆畫一列，只含已儲存紀錄，不能還原；預設排除自由文字。',importLabel:'匯入 JSON（上限 50 MiB）',medical:'僅供自我記錄，不提供診斷、治療或肌肉判定。側面輪廓為定位示意，非臨床驗證。',privacy:'隱私',art:'圖形來源與授權',close:'收起',strokeOptions:'備註與趨勢部位（選填）',note:'備註（選填）',remove:'移除此筆',unrated:'尚未評分',empty:'尚無紀錄',saved:'已儲存本次紀錄。',notSaved:'尚未儲存；草稿保留。可到備份下載草稿，再重試。',draftFailed:'草稿尚未寫入瀏覽器，請勿重新整理；可下載草稿備份。',needScores:'請先為所有筆畫評分，或移除未評分的筆畫。',needStroke:'請先在人體內畫出範圍。',outside:'此位置不在人體內，請調整位置。',restored:'已復原。',cleared:'已清空草稿，可復原。',removed:'已移除，可復原。',pickFocus:'點選人體上的位置以放大；Esc 可取消。',cancel:'取消放大',edit:'編輯',delete:'刪除紀錄',confirmDelete:'確定刪除？此動作無法復原。',imported:'已匯入；資料僅存於本機。',invalid:'檔案無效或資料衝突，未匯入。',blocked:'部分瀏覽器資料損壞或無法存取，已禁止覆寫。請先下載可讀資料備份；不要清除原始資料。',oldBlocked:'舊版資料無法讀取，已保留原始值。請於舊版檢查，完整備份暫停。',downloadFailed:'無法下載，請確認瀏覽器允許下載。',pending:'筆尚未評分',count:'筆',days:'天',focusMode:'選放大位置',drawingLabel:'痠痛範圍畫布，單指畫圖；也可使用下方點選位置',older:'舊資料',invalidDate:'請輸入有效日期。',readonly:'歷史圖（唯讀）'},
en:{title:'Soreness Map',record:'Log',history:'History',trend:'Trend',backup:'Backup',F:'Front',B:'Back',RI:'Right leg · inner',RO:'Right leg · outer',LI:'Left leg · inner',LO:'Left leg · outer',drawHint:'Paint where you feel soreness, then choose a level. A tap marks a spot.',draw:'Draw',pan:'Move',focus:'Zoom here',full:'Full body',closer:'＋',farther:'−',undo:'Undo',newStroke:'New stroke',surfaceTitle:'Inner / outer leg surfaces',surfaceHint:'Side views are surface schematics. Each surface is recorded separately; marks never extend to another view.',pointTitle:'Choose a spot without drawing',pointHint:'Adjust horizontal / vertical position, then add a spot. Arrow keys adjust each value. The spot must be inside the body.',x:'Horizontal position',y:'Vertical position',addPoint:'Add spot',entryOptions:'Date & workout (optional)',date:'Date',workout:'Workout (optional)',save:'Save this entry',clear:'Clear draft',privacyHint:'Stored only in this browser. Export a backup regularly.',legacyLink:'Legacy point selection / continue old draft',historyTitle:'History',legacyTitle:'Legacy entries',trendTitle:'Region trend',trendHint:'Only manually assigned regions with valid scores appear. Each observation stays separate; no averaging or missing-as-zero. Legacy trends remain available below.',partLabel:'Trend region (optional)',noPart:'No region assigned',legacyTrend:'View legacy region trends',backupTitle:'Backup & import',backupHint:'Full JSON v2 includes legacy records, drawing history and the current draft. Older app versions cannot restore v2. A legacy v1 export is also available.',exportAll:'Full JSON v2',exportDraft:'Draft JSON',exportOld:'Legacy JSON v1',exportCSV:'Drawing CSV',csvText:'Include workout text & notes in CSV (may be sensitive)',csvHint:'CSV contains one row per saved stroke and cannot restore data. Free text is excluded by default.',importLabel:'Import JSON (maximum 50 MiB)',medical:'For personal logging; no diagnosis, treatment or tissue identification. Side outlines are location schematics, not clinically validated.',privacy:'Privacy',art:'Artwork & licenses',close:'Close',strokeOptions:'Note & trend region (optional)',note:'Note (optional)',remove:'Remove stroke',unrated:'Not rated',empty:'No records yet',saved:'Entry saved.',notSaved:'Not saved. Draft retained; download a draft backup before retrying.',draftFailed:'Draft not written to browser. Do not refresh; download a draft backup.',needScores:'Rate every stroke or remove unrated strokes before saving.',needStroke:'Draw a region inside the body first.',outside:'This spot is outside the body. Adjust its position.',restored:'Undone.',cleared:'Draft cleared. Undo is available.',removed:'Removed. Undo is available.',pickFocus:'Tap the body to zoom. Escape cancels.',cancel:'Cancel zoom',edit:'Edit',delete:'Delete entry',confirmDelete:'Delete this entry? This cannot be undone.',imported:'Imported locally.',invalid:'Invalid or conflicting data. Nothing imported.',blocked:'Some browser data is damaged or inaccessible. Overwriting is blocked. Back up readable data; do not clear the original data.',oldBlocked:'Legacy data could not be read. Original values are retained; full export is paused.',downloadFailed:'Download failed. Check browser download permissions.',pending:'unrated',count:'strokes',days:'days',focusMode:'Choose zoom position',drawingLabel:'Soreness drawing canvas. Draw with one finger, or use the spot controls below.',older:'Legacy data',invalidDate:'Enter a valid date.',readonly:'History illustration (read only)'}
};
Object.assign(strings.zh,{history:'總結',historyTitle:'總結',legacyTitle:'先前紀錄',trendRegion:'選擇部位',legacyLink:'其他記錄方式',backupOptions:'備份與還原',currentDraft:'目前記錄',drawHint:'在人體上塗出範圍，再調整痠痛程度。',trendTitle:'痠痛變化',trendHint:'',partLabel:'部位（選填）',backupTitle:'備份與還原',backupHint:'下載備份，換裝置或需要時再還原。',exportAll:'下載備份',importLabel:'選擇備份檔還原',exportDraft:'備份目前未存的內容',exportOld:'下載先前紀錄',exportCSV:'下載表格',csvText:'表格包含訓練文字與備註',csvHint:'表格方便閱讀與分享；要還原紀錄，請使用備份檔。',legacyTrend:'查看先前紀錄',medical:'僅供自我記錄，不能取代醫療評估。',severityLabel:'痠痛程度',zero:'0 · 無痠痛',ten:'10 · 最嚴重',less:'降低程度',more:'提高程度',moreBackup:'其他下載選項',earlierTrend:'先前紀錄',compatibility:'先前紀錄的下載檔供舊版工具使用；還原完整紀錄請使用「下載備份」。'});
Object.assign(strings.en,{history:'Summary',historyTitle:'Summary',legacyTitle:'Earlier records',trendRegion:'Choose a region',legacyLink:'Other recording options',backupOptions:'Backup & restore',currentDraft:'Current entry',drawHint:'Paint a region, then adjust the soreness level.',trendTitle:'Soreness over time',trendHint:'',partLabel:'Body region (optional)',backupTitle:'Backup & restore',backupHint:'Download a backup to restore your records when needed or on another device.',exportAll:'Download backup',importLabel:'Choose a backup to restore',exportDraft:'Back up unsaved changes',exportOld:'Download earlier records',exportCSV:'Download spreadsheet',csvText:'Include workout text & notes',csvHint:'Spreadsheets are for reading and sharing. Use a backup to restore records.',legacyTrend:'View earlier records',medical:'For personal logging; not a substitute for medical assessment.',severityLabel:'Soreness level',zero:'0 · No soreness',ten:'10 · Most severe',less:'Decrease level',more:'Increase level',moreBackup:'More download options',earlierTrend:'Earlier records',compatibility:'Earlier-record downloads work with the older tool. Use Download backup to restore all records.'});
const t=k=>strings[S.lang][k],esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID?crypto.randomUUID():'s-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const partLabel=k=>{if(!k)return t('noPart');const[id,side]=k.split('.'),r=window.detailedLocations.regions.find(r=>r.id===id);return (S.lang==='zh'?(side==='R'?'右':'左'):(side==='R'?'Right ':'Left '))+(S.lang==='zh'?r.zh:r.en);};
const allKeys=window.detailedLocations.regions.flatMap(r=>['R','L'].map(side=>r.id+'.'+side));
function partOptions(selected,empty=true){return (empty?`<option value="">${t('noPart')}</option>`:'')+allKeys.map(k=>`<option value="${k}"${k===selected?' selected':''}>${esc(partLabel(k))}</option>`).join('');}
function announce(text){$('status').textContent=text;}
function checkpoint(){S.undo.push(copy(S.draft));if(S.undo.length>50)S.undo.shift();}
let pendingWrites=0,recordWrite=false,v2RecoveryDraft=null,writerConflict=false;
function writerConflictText(){return S.lang==='zh'?'另一個分頁已更新紀錄。此分頁尚未儲存的草稿不會覆蓋原資料。請先下載草稿，再重新整理。':'Another tab changed the records. This tab’s draft will not overwrite them. Download the draft, then reload.';}
async function write(method,input){
 const result=await writes[method](input);
 if(result.error===D.UPPER_READER_ONLY_MESSAGE){const changed=syncUpperRecovery();if(changed)render();renderWarnings();}
 if(usePoseWriter&&result.error==='STALE_WRITE_SNAPSHOT'){
   writerConflict=true;
   window.addEventListener('beforeunload',protectRecovery);
 }
 return result;
}
let readerWasReadOnly=loaded.readOnlyV2===true,upperWasReadOnly=loaded.readOnlyUpper===true;
const meaningful=d=>d&&(d.strokes.length||d.workout.length);
function retainLocalRecovery(incoming){
 if(v2RecoveryDraft)return;
 const local=meaningful(S.draft)?S.draft:S.undo.findLast(meaningful);
 if(local&&JSON.stringify(local)!==JSON.stringify(incoming.draft)){v2RecoveryDraft=copy(local);window.addEventListener('beforeunload',protectRecovery);}
}
function upperReadOnlyText(){return S.lang==='zh'?'偵測到新版上胸紀錄。只能查看與下載備份；不能新增、編輯、刪除或匯入。':'Upper-chest records detected. View and back up only; adding, editing, deleting and importing are disabled.';}
function syncUpperRecovery(snapshot=store.load()){
 if(!snapshot.readOnlyUpper)return false;
 if(!upperWasReadOnly){retainLocalRecovery(snapshot);upperWasReadOnly=true;}
 const changed=JSON.stringify(S.draft)!==JSON.stringify(snapshot.draft)||JSON.stringify(S.entries)!==JSON.stringify(snapshot.entries);
 if(changed){S.entries=snapshot.entries;S.importedLegacy=snapshot.importedLegacy;S.draft=snapshot.draft||blank();S.undo=[];S.selected=null;S.camera=null;S.view=taggedReaderSide(snapshot.draft)||S.view;}
 return changed;
}
function guard(){
 const snapshot=store.load(),changed=syncUpperRecovery(snapshot);
 if(changed)render();
 if(snapshot.readOnlyUpper||upperWasReadOnly){renderWarnings();announce(upperReadOnlyText());return true;}
 return writerConflict||snapshot.readOnlyV2||upperWasReadOnly;
}
async function persist(){
 const draft=copy(S.draft);
 if(guard())return false;
 pendingWrites++;document.body.dataset.persisting='true';window.addEventListener('beforeunload',protectPendingUpper);
 try{
   const r=await write('saveDraft',draft);
   if(!r.ok)announce(t('draftFailed'));
   renderWarnings();return r.ok;
 }finally{if(--pendingWrites===0){delete document.body.dataset.persisting;window.removeEventListener('beforeunload',protectPendingUpper);}}
}
async function commitRecord(action){
 if(recordWrite||guard())return;
 recordWrite=true;document.body.dataset.recordWrite='true';
 const controls=['record','history','editor','navigation'].map($);
 for(const el of controls)el.inert=true;
 try{return await action();}
 finally{for(const el of controls)el.inert=false;recordWrite=false;delete document.body.dataset.recordWrite;renderWarnings();}
}
function reload(){const l=store.load();S.entries=l.entries;S.importedLegacy=l.importedLegacy;S.draft=l.draft||blank();}
const recoveryCopy={
 zh:{title:'舊版分頁另有變更，已暫停儲存',help:'請下載可讀取的備份，再關閉舊版分頁。不要清除網站資料。',current:'下載新版備份',previous:'下載舊版分頁備份',unreadable:'有資料無法完整讀取，未建立備份。原始資料未變更；請勿清除網站資料。'},
 en:{title:'An older tab changed records; saving is paused',help:'Download the backups that can be read before closing the old tab. Do not clear site data.',current:'Download current-format backup',previous:'Download older-tab backup',unreadable:'Some data could not be fully read. No backup was created. Original data is unchanged; do not clear site data.'}
};
function readerOnlyText(){return S.lang==='zh'?'新版人體圖紀錄目前只能查看及下載備份；不能新增、編輯、刪除或匯入。':'New body-map records are read-only for now. You can view and back up, but not add, edit, delete or import.';}
function upperDeleteReadOnlyText(){return S.lang==='zh'?'偵測到未顯示的上胸草稿，已暫停刪除紀錄。編輯、儲存或匯入可能取代重複的隱藏草稿，但已儲存的相同紀錄仍會保留。請先下載原始復原備份，不要清除網站資料。':'A hidden upper-chest draft was detected. Record deletion is paused. Editing, saving or importing may replace a hidden duplicate draft, while the identical saved record stays. Download the raw recovery file first; do not clear site data.';}
function renderWarnings(){
 const l=store.load(),c=recoveryCopy[S.lang];
 if(syncUpperRecovery(l)){renderRecord();if(S.tab==='history')renderHistory();if(S.tab==='trend')renderTrend();}
 const readOnly=l.readOnlyV2===true||l.readOnlyUpper===true||upperWasReadOnly||writerConflict;
 $('upper-raw-recovery').hidden=!l.readOnlyUpper&&!l.upperDeleteReadOnly;
 $('upper-raw-recovery-text').textContent=S.lang==='zh'?'原始復原備份可能包含未顯示的紀錄、備註、訓練文字及已刪除的舊版紀錄。僅供復原，不是匯入檔；請妥善保管，分享前先檢查，不要刪除網站資料。':'The raw recovery file may contain hidden records, notes, workout text and previously deleted legacy records. For recovery only, not import. Keep it private, check before sharing, and do not clear site data.';
 $('export-upper-raw-recovery').textContent=S.lang==='zh'?'下載原始復原備份':'Download raw recovery file';
 $('v2-draft-recovery').hidden=!v2RecoveryDraft;
 $('v2-draft-recovery-text').textContent=S.lang==='zh'?'另一個分頁開啟了新版紀錄。這個分頁先前的草稿沒有覆蓋新版資料，只保留到關閉分頁前；請另外下載。':'Another tab opened newer records. This tab’s previous draft did not overwrite them. It is kept only until this tab closes; download it separately.';
 $('export-v2-draft-recovery').textContent=S.lang==='zh'?'下載此分頁原草稿':'Download this tab’s previous draft';
 $('record').inert=readOnly||recordWrite;
 $('editor').inert=readOnly||recordWrite;
 $('history').querySelectorAll('[data-action=resume],[data-action=delete-entry],[data-summary-stroke]').forEach(el=>{el.inert=readOnly||(l.upperDeleteReadOnly===true&&el.dataset.action==='delete-entry');});
 $('import-file').disabled=readOnly;
 const missingPoseArtwork=!hasPoseArtwork&&(l.readOnlyV2===true||writerBuildEnabled);
 $('storage-warning').hidden=!readOnly&&!l.upperDeleteReadOnly&&!missingPoseArtwork&&!l.blocked.length&&!S.legacyInvalid;
 $('storage-warning').textContent=[l.readOnlyUpper||upperWasReadOnly?upperReadOnlyText():writerConflict?writerConflictText():readOnly?readerOnlyText():l.upperDeleteReadOnly?upperDeleteReadOnlyText():null,missingPoseArtwork?(l.readOnlyV2?(S.lang==='zh'?'新版人體圖未載入，紀錄文字和備份仍可使用。':'New artwork is unavailable. Record text and backups are still available.'):(S.lang==='zh'?'新版人體圖未載入，目前仍使用原版人體圖記錄。':'New artwork is unavailable. You can still log on the previous map.')):null,l.legacyConflict?c.title:l.blocked.length?t('blocked'):'',S.legacyInvalid?t('oldBlocked'):''].filter(Boolean).join(' ');
 $('storage-recovery').hidden=!l.legacyConflict;
 $('storage-recovery-title').textContent=c.title;$('storage-recovery-help').textContent=c.help;
 $('export-recovery-current').textContent=c.current;$('export-recovery-previous').textContent=c.previous;
}
function checkWriterObservation(){
 const l=store.load();
 if(syncUpperRecovery(l)){render();return;}
 if(l.readOnlyUpper){renderWarnings();return;}
 if(l.writeSnapshot!==writes.currentSnapshot()){writerConflict=true;if(S.draft.strokes.length||S.draft.workout.length)window.addEventListener('beforeunload',protectRecovery);}
 renderWarnings();
}
// An inactive page can miss the storage event while inside the back/forward cache.
window.addEventListener('pageshow',event=>{if(event.persisted){if(syncUpperRecovery()){render();return;}if(usePoseWriter)checkWriterObservation();else renderWarnings();}});
window.addEventListener('storage',event=>{if(event.key===null||event.key===D.VERSIONED_STORAGE_KEY||Object.values(D.KEYS).includes(event.key)){
 if(syncUpperRecovery()){render();return;}
 if(store.load().readOnlyUpper){renderWarnings();return;}
 if(usePoseWriter){checkWriterObservation();return;}
 const l=store.load();
 if(l.readOnlyV2){
 if(!readerWasReadOnly&&!v2RecoveryDraft){
   const meaningful=d=>d&&(d.strokes.length||d.workout.length);
   const local=meaningful(S.draft)?S.draft:S.undo.findLast(meaningful);
   if(local&&JSON.stringify(local)!==JSON.stringify(l.draft)){v2RecoveryDraft=copy(local);window.addEventListener('beforeunload',protectRecovery);}
 }
 readerWasReadOnly=true;S.entries=l.entries;S.importedLegacy=l.importedLegacy;S.draft=l.draft||blank();S.view=taggedReaderSide(l.draft)||S.view;S.undo=[];S.selected=null;S.camera=null;render();}else{readerWasReadOnly=false;renderWarnings();}
}});
function protectRecovery(event){event.preventDefault();event.returnValue='';}
function protectPendingUpper(event){const l=store.load();if(l.readOnlyUpper){syncUpperRecovery(l);protectRecovery(event);}}

function b(action,value,caption,on=false){return `<button type="button" data-action="${action}" data-value="${value}" aria-pressed="${on}" class="${on?'on':''}">${esc(caption)}</button>`;}
function recordPose(strokes=S.draft.strokes){
 if(!strokes.length)return usePoseWriter?'reference-feet-v2':'reference-feet-v1';
 return strokes[0].pose||'legacy';
}
function poseTag(){const pose=recordPose();return pose==='legacy'?{}:{pose};}
function art(){return drawingArt(S.view,recordPose());}
function drawingArt(view,pose){const asset=A.get(view,pose);return asset||{...A.get(view,'reference-feet-v1'),unavailable:true,outline:'',decoration:'',labels:[]};}
function current(){return S.draft.strokes.find(s=>s.id===S.selected);}
function world(p,a=art()){return [a.box[0]+p[0]*a.box[2],a.box[1]+p[1]*a.box[3]];}
const Waist=window.REFERENCE_WAIST;
const waistBudget=()=>Waist?.budget();
const mapOmitted=()=>S.lang==='zh'?'部分圖上標記因顯示上限省略；文字清單與備份仍完整。':'Some map marks are omitted due to display limits. The list and backup remain complete.';
const historyMapLabel=open=>S.lang==='zh'?(open?'收起人體圖':'查看人體圖'):(open?'Hide body map':'View body map');
const summaryOmitted=(view,whole)=>S.lang==='zh'?t(view)+(whole?'人體圖超出顯示上限，未能顯示；文字清單與備份仍完整。':'部分圖上標記因顯示上限省略；文字清單與備份仍完整。'):t(view)+(whole?' body map could not be displayed due to display limits. The list and backup remain complete.':' map: some marks are omitted due to display limits. The list and backup remain complete.');
function renderOutline(a){return a.renderOutline||a.displayOutline||a.outline;}
function renderClip(a){return a.renderClip||a.outline;}
function displayPoint(p,a){return a.waist?Waist.forward(a.waist,...p):p;}
function dPath(s,a,budget){const pts=s.points.map(p=>world(p,a));return a.waist?Waist.pointsPath(a.waist,pts,budget):pts.length===1?`M${pts[0]}l.01 0`:'M'+pts.map(p=>p.join(' ')).join('L');}
function omittedSvg(a){return `<text class="waist-map-omitted" x="${a.box[0]+a.box[2]/2}" y="${a.box[1]+a.box[3]-15}" text-anchor="middle" font-size="${a.box[2]/38}" role="status">${S.lang==='zh'?'部分標記省略（清單完整）':'Some marks omitted (see list)'}</text>`;}
function color(n){return n===null?'#8c8c8c':`hsl(${125-n*12.5} 70% 48%)`;}
function strokesMarkup(strokes,view,a,clip,interactive=false,budget=waistBudget()){
 const visible=strokes.filter(s=>s.view===view&&!s.area?.key.includes(':head:')),sources=[...new Set(visible.map(s=>s.displaySourceView).filter(Boolean))];
 let omitted=false;const masks=sources.map(v=>{const points=Summary.clip(v,A).map(p=>world(p,a).join(' ')).join(' ');return `<clipPath id="${clip}-${v}"><polygon points="${points}"/></clipPath>`;}).join('');
 const markup=`<defs>${masks}</defs><g clip-path="url(#${clip})">${visible.map(s=>{const n=strokes.indexOf(s)+1,w=s.width*a.box[2],p=displayPoint(world(s.points[0],a),a),active=interactive&&s.id===S.selected;const d=dPath(s,a,budget);if(d===null){omitted=true;return '';}return `<g${s.displaySourceView?` clip-path="url(#${clip}-${s.displaySourceView})"`:''}>${active?`<path class="paint-outline" d="${d}" stroke-width="${w+4}"/>`:''}<path class="paint ${s.area?'area-paint':''} ${active?'active':''} ${s.severity===null?'unrated':''}" ${interactive?`data-stroke="${s.id}"`:''} data-render-id="${esc(s.id)}" d="${d}" stroke="${color(s.severity)}" stroke-width="${w}"/><circle class="number-bg" cx="${p[0]}" cy="${p[1]}" r="${Math.max(9,a.box[2]/45)}"/><text class="number" x="${p[0]}" y="${p[1]}" style="font-size:${a.box[2]/43}px">${n}</text></g>`;}).join('')}</g>`;return markup+(omitted?omittedSvg(a):'');
}
function displayStrokes(strokes){return hasArt&&Summary?strokes.map(s=>Summary.project(s,A,window.FEMALE_MAP)):strokes.filter(s=>['F','B'].includes(s.view));}
function renderCanvas(){const a=art(),svg=$('drawing');svg.setAttribute('viewBox',(S.camera||a.box).join(' '));svg.setAttribute('aria-label',t('drawingLabel'));svg.dataset.view=S.view;svg.innerHTML=`<defs><clipPath id="body-clip"><path d="${a.outline}"/></clipPath><clipPath id="body-display-clip"><path d="${renderClip(a)}"/></clipPath></defs><path id="body-outline" class="outline" d="${renderOutline(a)}"/>${a.decoration}${a.labels.map(l=>`<text class="surface-label" x="${l.x}" y="${l.y}">${esc(l[S.lang])}</text>`).join('')}${strokesMarkup(displayStrokes(S.draft.strokes),S.view,a,'body-display-clip',true)}<g clip-path="url(#body-display-clip)"><path id="preview" class="paint" stroke="${color(null)}"/></g>`;const omitted=svg.querySelector('.waist-map-omitted');omitted?.remove();let note=$('draw-waist-omitted');if(!note){note=document.createElement('p');note.id='draw-waist-omitted';note.className='hint';note.setAttribute('role','status');svg.parentElement.after(note);}note.hidden=!omitted;note.textContent=mapOmitted();$('mode-label').textContent=t(S.mode==='focus'?'focusMode':S.mode);}
function renderControls(){
 $('view-controls').innerHTML=['F','B'].map(v=>b('view',v,t(v),S.view===v)).join('');
 $('tools').innerHTML=b('mode','draw',t('draw'),S.mode==='draw')+b('mode','pan',t('pan'),S.mode==='pan')+b('fresh','',t('newStroke'),S.fresh)+`<button type="button" data-action="undo"${S.undo.length?'':' disabled'}>${t('undo')}</button>`;
 $('zoom-tools').innerHTML=b('mode',S.mode==='focus'?'draw':'focus',t(S.mode==='focus'?'cancel':'focus'),S.mode==='focus')+b('zoom','in',t('closer'))+b('zoom','out',t('farther'))+b('zoom','full',t('full'));

}
const anatomyCache=new WeakMap(),anatomyBounds=new Map();
function anatomyInfo(s){
 if(anatomyCache.has(s))return anatomyCache.get(s);
 const fallback={muscles:[],joints:[],location:s.location};
 if(!hasArt||!window.FREEHAND_ANATOMY||!['F','B'].includes(s.view))return fallback;
 const a=drawingArt(s.view,s.pose||'legacy');if(a.unavailable)return fallback;const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),paths=new Map();
 svg.setAttribute('viewBox',a.box.join(' '));svg.setAttribute('aria-hidden','true');svg.setAttribute('width','1');svg.setAttribute('height','1');svg.style.cssText='position:fixed;left:-10000px;top:0;pointer-events:none;visibility:hidden';
 const path=d=>{const n=document.createElementNS(svg.namespaceURI,'path');n.setAttribute('d',d);svg.append(n);return n;};
 const outline=path(a.outline),point=svg.createSVGPoint();document.body.append(svg);
 const inPath=(p,x,y)=>{point.x=x;point.y=y;return p.isPointInFill(point);};
 const art={...a,inside:(x,y)=>inPath(outline,x,y),legBounds:Summary?.legBounds};
 const hit=(location,x,y)=>{if(!anatomyBounds.has(location.path)){const node=path(location.path);paths.set(location.path,node);const b=node.getBBox();anatomyBounds.set(location.path,{x:b.x,y:b.y,width:b.width,height:b.height});}const b=anatomyBounds.get(location.path);if(x<b.x||x>b.x+b.width||y<b.y||y>b.y+b.height)return false;if(!paths.has(location.path))paths.set(location.path,path(location.path));return inPath(paths.get(location.path),x,y);};
 try{const info=window.FREEHAND_ANATOMY.analyze(s,art,window.FEMALE_MAP,hit),inferred=window.FREEHAND_LOCATION?.infer(s,art,window.FEMALE_MAP,hit);const result={...info,location:inferred?.location};anatomyCache.set(s,result);return result;}finally{svg.remove();}
}
function strokeLabel(s){if(s.area)return t(s.view)+' · '+s.area.label[S.lang==='zh'?0:1];const location=s.location||(!s.part?anatomyInfo(s).location:null);return location&&window.FREEHAND_LOCATION?window.FREEHAND_LOCATION.label(location,S.lang):s.part?partLabel(s.part):t(s.view);}
function inferLocation(stroke){
 if(!hasArt||!window.FREEHAND_LOCATION)return {};
 const a=drawingArt(stroke.view,stroke.pose||'legacy');if(a.unavailable)return {};const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),point=svg.createSVGPoint(),paths=new Map(),detector=document.createElementNS('http://www.w3.org/2000/svg','g'),outline=document.createElementNS('http://www.w3.org/2000/svg','path');svg.setAttribute('viewBox',a.box.join(' '));svg.setAttribute('aria-hidden','true');svg.style.cssText='position:fixed;left:-10000px;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none';outline.setAttribute('d',a.outline);svg.append(outline,detector);document.body.append(svg);
 const hit=(location,x,y)=>{if(!paths.has(location.path)){const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',location.path);detector.append(p);paths.set(location.path,p);}point.x=x;point.y=y;return paths.get(location.path).isPointInFill(point);};
 try{return window.FREEHAND_LOCATION.infer(stroke,{...a,inside:(x,y)=>{point.x=x;point.y=y;return outline.isPointInFill(point);},legBounds:Summary?.legBounds},window.FEMALE_MAP,hit);}finally{svg.remove();}
}
function nearbyMarkup(s){
 if(useUpperWriter&&D.containsUpper({strokes:[s]}))return '';
 const info=anatomyInfo(s),old=Summary?Summary.nearby(s,S.lang):{muscles:[],joints:[]};
 const sideName=x=>`${x.side?(S.lang==='zh'?(x.side==='R'?'右':'左'):(x.side==='R'?'Right ':'Left ')):''}${x[S.lang==='zh'?'zh':'en']}`;
 const n=['F','B'].includes(s.view)?{muscles:info.muscles.map(sideName),joints:info.joints.map(sideName)}:old;
 return [n.muscles.length?`<div><small>${S.lang==='zh'?'附近肌肉':'Nearby muscles'}</small><strong>${esc(n.muscles.join(S.lang==='zh'?'、':'; '))}</strong></div>`:'',n.joints.length?`<div><small>${S.lang==='zh'?'關節區域':'Joint area'}</small><strong>${esc(n.joints.join(S.lang==='zh'?'、':'; '))}</strong></div>`:''].filter(Boolean).map(x=>`<div class="anatomy-note">${x}</div>`).join('');
}
function bodyImages(strokes,prefix,editable=false,budget=waistBudget()){
 if(!hasArt)return '';
 const shown=displayStrokes(strokes);
 return ['F','B'].map(view=>{const a=drawingArt(view,recordPose(strokes)),clip=prefix+'-'+view,holder=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const svgOpen=`<svg class="summary-map" viewBox="${a.box.join(' ')}" data-summary-view="${view}" role="group" aria-label="${esc(t(view))}"><defs><clipPath id="${clip}"><path d="${renderClip(a)}"/></clipPath></defs><path class="outline" d="${renderOutline(a)}"/>${a.decoration}`;
 const bounded=!!(a.waist&&budget),before=bounded?budget.bytes:0,omittedMap=whole=>`<p class="hint" role="status">${esc(summaryOmitted(view,whole))}</p>`,wholeMap=()=>`<section class="summary-surface"><h3>${t(view)}</h3>${omittedMap(true)}</section>`;
 // Include decoration and full SVG shell. Use UTF-8 bytes, and retain headroom
 // for browser SVG/HTML serialization before accumulating more history maps.
 const bytes=markup=>new TextEncoder().encode(markup).length+1024;
 if(bounded){
  const reserve=bytes(svgOpen+'</svg>');
  if(before+reserve>Waist.limits.bytes)return wholeMap();
  budget.bytes+=reserve;
 }
 holder.innerHTML=a.unavailable?'':strokesMarkup(shown,view,a,clip,false,budget);const omitted=holder.querySelector('.waist-map-omitted');omitted?.remove();
 if(editable)holder.querySelectorAll('.paint').forEach((path,i)=>{const s=shown.find(s=>s.id===path.dataset.renderId&&s.view===view);if(!s)return;const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.dataset.summaryStroke=s.id;g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('aria-label',`${strokes.findIndex(x=>x.id===s.id)+1}. ${strokeLabel(s)} · ${s.severity===null?t('unrated'):s.severity+'/10'}`);const hit=document.createElementNS('http://www.w3.org/2000/svg','path');hit.setAttribute('class','summary-hit');hit.setAttribute('d',path.getAttribute('d'));hit.setAttribute('stroke-width',String(Math.max(Number(path.getAttribute('stroke-width')),a.box[3]*24/350)));path.replaceWith(g);g.append(hit,path);});
 const svgMarkup=svgOpen+holder.innerHTML+'</svg>';
 if(bounded){
  // A rendered path can have additional hit/number/accessibility markup.
  // Reconcile the full serialized SVG; never exceed the budget to include it.
  const actual=bytes(svgMarkup),charged=budget.bytes-before;
  if(actual>charged){
   if(before+actual>Waist.limits.bytes)return wholeMap();
   budget.bytes=before+actual;
  }
 }
 return `<section class="summary-surface"><h3>${t(view)}</h3>${svgMarkup}${omitted?omittedMap(false):''}</section>`;
 }).join('');
}
function projectionNote(strokes){return strokes.some(s=>!['F','B'].includes(s.view))?`<p class="hint">${S.lang==='zh'?'舊內外側筆畫以全身位置示意呈現，原始紀錄保持不變。':'Earlier side-view marks are shown as approximate locations; original records are unchanged.'}</p>`:'';}
function renderList(){const pending=S.draft.strokes.filter(s=>s.severity===null).length;$('stroke-list').innerHTML=(pending?`<p class="hint">${pending} ${t('pending')}</p>`:'')+S.draft.strokes.map((s,i)=>`<div class="stroke-row"><button type="button" data-action="select" data-value="${s.id}">${i+1}. ${esc(strokeLabel(s))} · ${s.severity===null?t('unrated'):s.severity+'/10'}</button>${nearbyMarkup(s)}</div>`).join('');$('clear').disabled=!S.draft.strokes.length;$('date').value=S.draft.date;$('workout').value=S.draft.workout;}
function renderEditor(){const s=current();$('editor').hidden=!s;document.body.classList.toggle('editing',!!s&&S.tab==='record');if(!s||S.tab!=='record'){$('editor').hidden=true;return;}$('editor-title').textContent=`${S.draft.strokes.indexOf(s)+1}. ${strokeLabel(s)} · ${s.severity===null?t('unrated'):s.severity+'/10'}`;$('severity-label').textContent=t('severityLabel');$('severity-value').textContent=s.severity===null?t('unrated'):s.severity+'/10';$('severity').value=s.severity??0;$('severity').setAttribute('aria-valuetext',s.severity===null?t('unrated'):s.severity+'/10');$('less').setAttribute('aria-label',t('less'));$('more').setAttribute('aria-label',t('more'));$('less').disabled=s.severity===0;$('more').disabled=s.severity===10;$('zero-label').textContent=t('zero');$('ten-label').textContent=t('ten');$('part').innerHTML=partOptions(s.part);$('note').value=s.note;}
function renderRecord(){renderCanvas();renderControls();renderList();renderEditor();renderArea();}
function renderTheme(){const b=$('theme-toggle');b.textContent=S.lang==='zh'?'深色模式':'Dark mode';b.setAttribute('aria-pressed',String(window.SORENESS_THEME?.current()==='dark'));}
document.addEventListener('themechange',renderTheme);
$('theme-toggle').addEventListener('click',()=>window.SORENESS_THEME.apply(window.SORENESS_THEME.current()==='dark'?'light':'dark',true));
function renderArea(){renderTheme();$('return-to-area').hidden=recordMethod==='area';$('return-to-area').textContent=S.lang==='zh'?'回到點選':'Back to tapping';
 $('area-record').hidden=recordMethod!=='area';$('freehand-record').hidden=recordMethod!=='draw';$('area-undo').hidden=recordMethod!=='area';
 $('area-undo').querySelector('button').disabled=!S.undo.length;
 $('area-undo').querySelector('button').textContent=t('undo');
 for(const b of $('record-method').querySelectorAll('button')){b.textContent=b.dataset.recordMethod==='area'?(S.lang==='zh'?'點選部位':'Tap an area'):(S.lang==='zh'?'手繪':'Draw');b.classList.toggle('on',b.dataset.recordMethod===recordMethod);b.setAttribute('aria-pressed',String(b.dataset.recordMethod===recordMethod));}
 $('area-draft-hint').textContent=S.lang==='zh'?'點選會保留在此瀏覽器的草稿；評分後按儲存才會加入紀錄。':'Selections stay in this browser’s draft. Rate them and press Save to add them to History.';
 if(!areaMap)return;
 areaMap.update({lang:S.lang,view:S.view,selections:S.draft.strokes.filter(s=>s.area&&(useUpperWriter||!D.containsUpper({strokes:[s]}))).map(s=>({...s,region:areaMap.region(s.area)})),strokes:S.draft.strokes,color});
}

function selectStroke(id){if(guard())return;ratingSnapshot=false;const s=S.draft.strokes.find(s=>s.id===id);if(!s)return;S.selected=id;const view=displayStrokes([s])[0]?.view||'F';if(S.view!==view)S.camera=null;S.view=view;S.mode='draw';S.fresh=false;$('stroke-options').open=false;renderRecord();}
function closeEditor(){S.selected=null;renderEditor();renderCanvas();(recordMethod==='area'?$('tap-map-zoom'):$('drawing')).focus({preventScroll:true});}
function renderHistory(){
 const snapshot=store.load(),readOnly=writerConflict||snapshot.readOnlyV2===true||snapshot.readOnlyUpper===true||upperWasReadOnly,draft=S.draft;
 const summaryText=(s,i)=>esc((i+1)+'. '+strokeLabel(s)+' · '+(s.severity===null?t('unrated'):s.severity+'/10'));
 $('summary-current').innerHTML=draft.strokes.length||(readOnly&&draft.workout)?`<h3>${t('currentDraft')} · ${esc(draft.date)}</h3>${readOnly&&draft.workout?`<p class="reader-note">${esc(draft.workout)}</p>`:''}${draft.strokes.length?`<div class="summary-surfaces">${bodyImages(draft.strokes,'summary',!readOnly)}</div>`:''}${projectionNote(draft.strokes)}${draft.strokes.map((s,i)=>`<div class="summary-observation">${readOnly?`<p>${summaryText(s,i)}</p>${s.note?`<p class="reader-note">${esc(s.note)}</p>`:''}`:`<button type="button" data-action="resume" data-value="${s.id}">${summaryText(s,i)}</button>`}${nearbyMarkup(s)}</div>`).join('')}`:'';
 $('history-list').innerHTML=S.entries.length?S.entries.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(e=>`<article class="entry"><h3>${esc(e.date)} · ${e.strokes.length} ${t('count')}</h3>${e.workout?`<p>${esc(e.workout)}</p>`:''}${hasArt?`<button type="button" data-action="history-map" data-value="${esc(e.id)}" aria-expanded="false" aria-controls="hist-maps-${esc(e.id)}">${esc(historyMapLabel(false))}</button><div class="summary-surfaces" id="hist-maps-${esc(e.id)}" hidden></div>`:''}${projectionNote(e.strokes)}${e.strokes.map((s,i)=>`<p>${i+1}. ${esc(strokeLabel(s))} · ${s.severity}/10 ${s.note?' · '+esc(s.note):''}</p>${nearbyMarkup(s)}`).join('')}${readOnly||snapshot.upperDeleteReadOnly?'':`<button data-action="delete-entry" data-value="${e.id}" type="button">${t('delete')}</button>`}</article>`).join(''):(draft.strokes.length?'':`<p>${t('empty')}</p>`);
 // Keep every observation visible in the list, while mounting one complete
 // historical entry's front/back pair at a time with its own fresh budget.
 // Prefer the latest record date; for equal dates the last stored entry is newest.
 if(S.historyMapId===null||(S.historyMapId&&!S.entries.some(e=>e.id===S.historyMapId)))S.historyMapId=S.entries.reduce((latest,e)=>!latest||e.date>=latest.date?e:latest,null)?.id||null;
 renderHistoryMaps();
 const old=mergedLegacy();$('legacy-history').innerHTML=old.length?old.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(e=>`<article class="entry"><h3>${esc(e.date)}</h3>${e.workout?`<p>${esc(e.workout)}</p>`:''}${Object.entries(e.parts).map(([k,p])=>`<p>${esc(partLabel(k))} · ${p.s>0?p.s+'/10':t('unrated')}${p.n?' · '+esc(p.n):''}</p>`).join('')}</article>`).join(''):`<p>${t('empty')}</p>`;
}
function renderHistoryMaps(){
 const host=$('history-list');
 for(const control of host.querySelectorAll('[data-action=history-map]')){
  const open=control.dataset.value===S.historyMapId,surfaces=$(control.getAttribute('aria-controls'));
  control.setAttribute('aria-expanded',String(open));control.textContent=historyMapLabel(open);
  if(!open){surfaces.replaceChildren();surfaces.hidden=true;}
 }
 // Remove all previously expanded maps before mounting the new pair so even
 // transient DOM size cannot accumulate across history entries.
 const entry=S.entries.find(e=>e.id===S.historyMapId);
 if(entry){const surfaces=$('hist-maps-'+entry.id);if(surfaces){surfaces.innerHTML=bodyImages(entry.strokes,'hist-'+entry.id,false,waistBudget());surfaces.hidden=false;}}
}
function mergedLegacy(){const m=new Map(S.legacy.map(e=>[e.id,e]));for(const e of S.importedLegacy)if(!m.has(e.id))m.set(e.id,e);return [...m.values()];}
function renderTrendOverview(){
 const host=$('trend-overview');if(!window.FREEHAND_TREND){host.textContent=t('empty');return;}
 const cards=window.FREEHAND_TREND.build(S.entries,S.range,today());$('trend-details-title').textContent=S.lang==='zh'?'查看單一部位':'View one region';
 host.innerHTML=cards.length?cards.map(c=>{const name=c.location?(window.FREEHAND_LOCATION?window.FREEHAND_LOCATION.label(c.location,S.lang):''):partLabel(c.part);const score=c.low===c.high?String(c.high):c.low+'–'+c.high;
 let change=S.lang==='zh'?'再記一次，就能比較變化':'Log another day to compare';
 if(c.days>1){change=c.delta===null?(S.lang==='zh'?'同日有不同分數，見圖中各筆記錄':'Multiple scores recorded; see each point'):c.delta===0?(S.lang==='zh'?'與上次相同':'Same as previous'):S.lang==='zh'?`比上次${c.delta<0?'低':'高'} ${Math.abs(c.delta)} 分`:`${Math.abs(c.delta)} ${c.delta<0?'lower':'higher'} than previous`;}
 const end=Date.parse(today()+'T00:00:00Z'),start=end-(S.range-1)*86400000,x=date=>24+(Date.parse(date+'T00:00:00Z')-start)/Math.max(86400000,end-start)*260;
 const dots=c.points.map(p=>`<circle cx="${x(p.date)}" cy="${96-p.severity*7}" r="5" fill="${color(p.severity)}"><title>${esc(p.date)} · ${p.severity}/10</title></circle>`).join('');
 return `<article class="trend-card"><h3>${esc(name)}</h3><p class="hint">${S.lang==='zh'?'最近一次':'Last recorded'} · ${c.lastDate}</p><div class="trend-latest"><strong>${score}<small>/10</small></strong><span>${esc(change)}</span></div><svg class="trend-chart" viewBox="0 0 310 125" role="img" aria-label="${esc(name+' · '+change)}"><path d="M24 26H288M24 96H288" class="trend-grid"/><text x="0" y="30">10</text><text x="7" y="100">0</text>${dots}<text x="24" y="120">${new Date(start).toISOString().slice(5,10)}</text><text x="284" y="120" text-anchor="end">${today().slice(5)}</text></svg></article>`;
 }).join(''):`<p class="empty">${S.lang==='zh'?'還沒有可比較的紀錄':'No records to compare yet'}</p><button type="button" data-trend-record>${S.lang==='zh'?'新增記錄':'Add a record'}</button>`;
}
function renderTrend(){
 const locations=new Map();for(const e of S.entries)for(const s of e.strokes)if(s.location){const l=s.location,k='loc:'+l.regions.slice().sort().join(',')+':'+(l.side||'-')+':'+(l.surface||'-');locations.set(k,l);}
 const prior=$('trend-part').value,part=(locations.has(prior)||allKeys.includes(prior))?prior:(locations.keys().next().value||'jKnee.R');
 $('trend-part').innerHTML=[...locations].map(([k,l])=>`<option value="${k}">${esc(window.FREEHAND_LOCATION?window.FREEHAND_LOCATION.label(l,S.lang):S.lang==='zh'?'位置':'Location')}</option>`).join('')+partOptions(part,false);$('trend-part').value=part;
 $('trend-ranges').innerHTML=[7,30,90].map(n=>b('range',n,n+' '+t('days'),n===S.range)).join('');const end=today(),startDate=new Date(end+'T12:00:00');startDate.setDate(startDate.getDate()-(S.range-1));const start=`${startDate.getFullYear()}-${String(startDate.getMonth()+1).padStart(2,'0')}-${String(startDate.getDate()).padStart(2,'0')}`;
 renderTrendOverview();
 const points=D.trend(S.entries,locations.has(part)?{location:locations.get(part)}:part).filter(p=>p.date>=start&&p.date<=end);$('trend-results').innerHTML=points.length?points.map(p=>`<div class="trend-row">${esc(p.date)} · ${p.severity}/10</div>`).join(''):`<p>${t('empty')}</p>`;
}
function render(){document.documentElement.lang=S.lang==='zh'?'zh-Hant':'en';document.title=t('title');$('title').textContent=t('title');$('language').textContent=S.lang==='zh'?'EN':'中文';$('language').setAttribute('aria-label',S.lang==='zh'?'Switch to English':'切換繁體中文');for(const n of $('navigation').querySelectorAll('button')){n.textContent=t(n.dataset.tab);n.setAttribute('aria-current',S.tab===n.dataset.tab?'page':'false');n.classList.toggle('on',S.tab===n.dataset.tab);}
 const labels={'draw-hint':'drawHint','point-title':'pointTitle','point-hint':'pointHint','point-x-label':'x','point-y-label':'y','add-point':'addPoint','entry-options-title':'entryOptions','date-label':'date','workout-label':'workout','save':'save','clear':'clear','privacy-hint':'privacyHint','legacy-link':'legacyLink','history-title':'historyTitle','legacy-title':'legacyTitle','trend-title':'trendTitle','trend-hint':'trendHint','trend-part-label':'trendRegion','legacy-trend':'legacyTrend','backup-title':'backupTitle','backup-options-title':'backupOptions','backup-hint':'backupHint','more-backup-title':'moreBackup','earlier-trend-title':'earlierTrend','compatibility-hint':'compatibility','export-all':'exportAll','export-draft':'exportDraft','export-old':'exportOld','export-csv':'exportCSV','csv-text-label':'csvText','csv-hint':'csvHint','import-label':'importLabel','medical':'medical','privacy-link':'privacy','art-link':'art','close-editor':'close','stroke-options-title':'strokeOptions','part-label':'partLabel','note-label':'note','remove':'remove'};
 for(const[id,key]of Object.entries(labels))$(id).textContent=t(key);for(const tab of ['record','history','trend'])$(tab).hidden=tab!==S.tab;renderRecord();if(S.tab==='history')renderHistory();if(S.tab==='trend')renderTrend();renderWarnings();}
function changeView(v){if(!['F','B'].includes(v))return;S.view=v;S.camera=null;S.mode='draw';S.selected=null;renderRecord();}
function zoom(factor,center){const a=art(),c=S.camera||a.box,w=Math.min(a.box[2]*2,Math.max(a.box[2]/8,c[2]*factor)),h=w*a.box[3]/a.box[2],p=center||[c[0]+c[2]/2,c[1]+c[3]/2];S.camera=[p[0]-w/2,p[1]-h/2,w,h];renderCanvas();}
function addStroke(points,width){if(guard())return;ratingSnapshot=false;if(S.draft.strokes.length>=200){announce(S.lang==='zh'?'本次已達200筆上限。':'Maximum 200 strokes per entry.');return;}checkpoint();const s={id:uid(),view:S.view,artVersion:A.version,...poseTag(),points,width,severity:7,part:null,note:''};const inferred=inferLocation(s);if(inferred.location)s.location=inferred.location;if(inferred.part)s.part=inferred.part;S.draft.strokes.push(s);S.selected=null;S.fresh=false;persist();$('stroke-options').open=false;renderRecord();}
let gesture=null;const pointers=new Map();
function localPoint(event){const svg=$('drawing'),matrix=svg.getScreenCTM();if(!matrix)return null;const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;const q=p.matrixTransform(matrix.inverse());return [q.x,q.y];}
function normalized(p){const a=art();if(a.waist)p=Waist.inverse(a.waist,...p);return [Math.max(0,Math.min(1,(p[0]-a.box[0])/a.box[2])),Math.max(0,Math.min(1,(p[1]-a.box[1])/a.box[3]))];}
function inside(p){const a=art();if(a.waist)p=Waist.inverse(a.waist,...p);const svg=$('drawing'),q=svg.createSVGPoint();q.x=p[0];q.y=p[1];return $('body-clip').firstElementChild.isPointInFill(q);}
function preview(){if(gesture?.type!=='draw')return;const a=art(),s={points:gesture.points};const d=dPath(s,a);$('preview').setAttribute('d',d||'');if(d===null)announce(mapOmitted());$('preview').setAttribute('stroke-width',gesture.width*a.box[2]);}
$('drawing').addEventListener('pointerdown',event=>{
 if(event.button!==0&&event.pointerType==='mouse')return;const p=localPoint(event);if(!p)return;event.preventDefault();$('drawing').setPointerCapture(event.pointerId);pointers.set(event.pointerId,[event.clientX,event.clientY]);
 if(pointers.size===2){const ps=[...pointers.values()];gesture={type:'pinch',distance:Math.hypot(ps[0][0]-ps[1][0],ps[0][1]-ps[1][1]),camera:[...(S.camera||art().box)]};$('preview').setAttribute('d','');return;}
 if(pointers.size>2)return;
 if(S.mode==='focus'){if(inside(p)){zoom(.4,p);S.mode='draw';renderControls();$('mode-label').textContent=t('draw');}else announce(t('outside'));gesture=null;return;}
 if(S.mode==='pan'){gesture={type:'pan',start:p,camera:[...(S.camera||art().box)]};return;}
 const hit=event.target.closest('[data-stroke]');if(hit&&!S.fresh){gesture={type:'select',id:hit.dataset.stroke};return;}
 const c=S.camera||art().box,screen=$('drawing').getScreenCTM(),width=Math.min(.2,Math.max(.001,18/Math.hypot(screen.a,screen.b)/art().box[2]));gesture={type:'draw',points:[normalized(p)],width,hasInside:inside(p)};preview();
});
$('drawing').addEventListener('pointermove',event=>{if(!pointers.has(event.pointerId)||!gesture)return;pointers.set(event.pointerId,[event.clientX,event.clientY]);event.preventDefault();
 if(gesture.type==='pinch'&&pointers.size>=2){const ps=[...pointers.values()],dist=Math.hypot(ps[0][0]-ps[1][0],ps[0][1]-ps[1][1]);if(dist<5||gesture.distance<5)return;const a=art(),old=gesture.camera,w=Math.max(a.box[2]/8,Math.min(a.box[2]*2,old[2]*gesture.distance/dist)),h=w*a.box[3]/a.box[2];S.camera=[old[0]+old[2]/2-w/2,old[1]+old[3]/2-h/2,w,h];$('drawing').setAttribute('viewBox',S.camera.join(' '));return;}
 const p=localPoint(event);if(!p)return;
 if(gesture.type==='pan'){const c=S.camera||art().box;S.camera=[c[0]+gesture.start[0]-p[0],c[1]+gesture.start[1]-p[1],c[2],c[3]];$('drawing').setAttribute('viewBox',S.camera.join(' '));return;}
 if(gesture.type==='draw'&&gesture.points.length<2000){gesture.hasInside ||= inside(p);const n=normalized(p),prev=gesture.points.at(-1);if(Math.hypot(n[0]-prev[0],n[1]-prev[1])>.0005)gesture.points.push(n);preview();}
});
function endPointer(event,cancel=false){if(!pointers.has(event.pointerId))return;pointers.delete(event.pointerId);const g=gesture;if(g?.type==='pinch'){if(!pointers.size){gesture=null;renderCanvas();}return;}gesture=null;if($('drawing').hasPointerCapture(event.pointerId))$('drawing').releasePointerCapture(event.pointerId);if(cancel){renderCanvas();return;}if(g?.type==='select'){selectStroke(g.id);return;}if(g?.type==='draw'){if(g.hasInside)addStroke(g.points,g.width);else{renderCanvas();announce(t('outside'));}}}
$('drawing').addEventListener('pointerup',e=>endPointer(e));$('drawing').addEventListener('pointercancel',e=>endPointer(e,true));
$('drawing').addEventListener('keydown',e=>{if(e.key==='Escape'){gesture=null;pointers.clear();S.mode='draw';renderRecord();}if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)&&S.mode==='pan'){e.preventDefault();const c=[...(S.camera||art().box)],step=c[2]/10;c[e.key==='ArrowLeft'||e.key==='ArrowRight'?0:1]+=step*(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1);S.camera=c;renderCanvas();}if(e.key==='+'||e.key==='='){e.preventDefault();zoom(.7);}if(e.key==='-'){e.preventDefault();zoom(1.4);}});
$('add-point').addEventListener('click',()=>{const c=S.camera||art().box,p=[c[0]+Number($('point-x').value)/100*c[2],c[1]+Number($('point-y').value)/100*c[3]];if(!inside(p)){announce(t('outside'));return;}addStroke([normalized(p)],.045);});
let ratingSnapshot=false;
function rate(value){const s=current(),n=Number(value);if(!s||!Number.isInteger(n)||n<0||n>10)return;if(!ratingSnapshot){checkpoint();ratingSnapshot=true;}s.severity=n;persist();$('severity-value').textContent=n+'/10';$('severity').value=n;$('severity').setAttribute('aria-valuetext',n+'/10');$('editor-title').textContent=`${S.draft.strokes.indexOf(s)+1}. ${strokeLabel(s)} · ${n}/10`;$('less').disabled=n===0;$('more').disabled=n===10;renderCanvas();renderList();renderControls();renderArea();}
$('severity').addEventListener('pointerdown',()=>{ratingSnapshot=false;});
$('severity').addEventListener('input',event=>rate(event.target.value));
$('severity').addEventListener('pointerup',()=>{if(current()?.severity===null)rate($('severity').value);ratingSnapshot=false;});
$('severity').addEventListener('keydown',event=>{if(event.isComposing)return;const v=current()?.severity??0;const next={ArrowLeft:v-1,ArrowDown:v-1,ArrowRight:v+1,ArrowUp:v+1,Home:0,End:10}[event.key];if(next!==undefined){event.preventDefault();ratingSnapshot=false;rate(Math.max(0,Math.min(10,next)));ratingSnapshot=false;}});
$('less').addEventListener('click',()=>{ratingSnapshot=false;rate(Math.max(0,(current()?.severity??1)-1));ratingSnapshot=false;});
$('more').addEventListener('click',()=>{ratingSnapshot=false;rate(Math.min(10,(current()?.severity??0)+1));ratingSnapshot=false;});
$('close-editor').addEventListener('click',closeEditor);
$('remove').addEventListener('click',()=>{if(guard()||!current())return;checkpoint();S.draft.strokes=S.draft.strokes.filter(s=>s.id!==S.selected);S.selected=null;const saved=persist();renderRecord();void saved.then(ok=>{if(ok&&!upperWasReadOnly)announce(t('removed'));});});
$('part').addEventListener('change',()=>{const s=current();if(!s)return;checkpoint();const next=$('part').value||null;if(next&&next!==s.part)delete s.location;s.part=next;persist();renderList();$('editor-title').textContent=`${S.draft.strokes.indexOf(s)+1}. ${strokeLabel(s)} · ${s.severity===null?t('unrated'):s.severity+'/10'}`;});
$('note').addEventListener('focus',()=>{if(current())checkpoint();});$('note').addEventListener('input',()=>{const s=current();if(s){s.note=$('note').value;persist();}});
$('date').addEventListener('change',()=>{try{const next={...S.draft,date:$('date').value};D.validateDraft(next);checkpoint();S.draft=next;persist();}catch{announce(t('invalidDate'));$('date').value=S.draft.date;}});
$('workout').addEventListener('focus',checkpoint);$('workout').addEventListener('input',()=>{S.draft.workout=$('workout').value;persist();});
$('clear').addEventListener('click',()=>{if(guard())return;checkpoint();S.draft=blank();S.selected=null;const saved=persist();renderRecord();void saved.then(ok=>{if(ok&&!upperWasReadOnly)announce(t('cleared'));});});
$('save').addEventListener('click',()=>{if(!S.draft.strokes.length){announce(t('needStroke'));return;}const pending=S.draft.strokes.find(s=>s.severity===null);if(pending){selectStroke(pending.id);announce(t('needScores'));return;}const entry={...copy(S.draft),id:uid()};void commitRecord(async()=>{const r=await write('saveEntry',entry);if(!r.ok){announce(t('notSaved'));renderWarnings();return;}reload();S.undo=[];S.selected=null;S.historyMapId=entry.id;S.tab='history';render();announce(t('saved')+(r.warning?' '+t('draftFailed'):''));});});
$('language').addEventListener('click',()=>{S.lang=S.lang==='zh'?'en':'zh';try{storage.setItem('bodymap.lang',JSON.stringify(S.lang));}catch{}announce('');render();});
$('trend-part').addEventListener('change',renderTrend);
function download(name,text,type='application/json'){if(new Blob([text]).size>50*1024*1024){announce(S.lang==='zh'?'備份超過50 MiB，下載未建立；原始資料未改動。':'Backup exceeds 50 MiB; download was not created. Original data is unchanged.');return false;}let url;try{url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;}catch{announce(t('downloadFailed'));return false;}}
$('export-v2-draft-recovery').addEventListener('click',()=>{if(!v2RecoveryDraft)return;try{
 const snapshot=D.makeBackup([],[],v2RecoveryDraft);
 if(download('soreness-recovery-this-tab-'+today()+'.json',JSON.stringify(snapshot,null,2)))window.removeEventListener('beforeunload',protectRecovery);
}catch{announce(recoveryCopy[S.lang].unreadable);}});
$('export-all').addEventListener('click',()=>{
 const snapshot=store.load();if(syncUpperRecovery(snapshot))render();
 if(snapshot.legacyConflict){announce(recoveryCopy[S.lang].title);return;}
 if(snapshot.blocked.length){announce(recoveryCopy[S.lang].unreadable);return;}
 try{
   const backup=D.makeBackup(currentBackupLegacy(snapshot.importedLegacy),snapshot.entries,(snapshot.readOnlyV2||snapshot.readOnlyUpper||upperWasReadOnly||writerConflict)?snapshot.draft:S.draft);
   download('soreness-v'+backup.v+'-'+today()+'.json',JSON.stringify(backup,null,2));
 }catch{announce(recoveryCopy[S.lang].unreadable);}
});
$('export-draft').addEventListener('click',()=>{try{
 const snapshot=store.load();if(syncUpperRecovery(snapshot))render();
 const local=v2RecoveryDraft||(!snapshot.readOnlyUpper&&writerConflict?S.draft:null);
 const backup=D.makeBackup([],[],local||(snapshot.readOnlyV2||snapshot.readOnlyUpper?snapshot.draft:S.draft));
 // In the upper recovery guard, only the explicitly labeled local recovery
 // download acknowledges unload protection, never a generic/current backup.
 if(download('soreness-draft-v'+backup.v+'-'+today()+'.json',JSON.stringify(backup,null,2))&&writerConflict&&!upperWasReadOnly&&!v2RecoveryDraft)window.removeEventListener('beforeunload',protectRecovery);
}catch{announce(recoveryCopy[S.lang].unreadable);}});
$('export-upper-raw-recovery').addEventListener('click',()=>{try{if(syncUpperRecovery())render();download('soreness-upper-raw-recovery-'+today()+'.json',JSON.stringify(store.upperRawRecovery(),null,2));}catch{announce(recoveryCopy[S.lang].unreadable);}});
$('export-old').addEventListener('click',()=>{if(S.legacyInvalid){announce(t('oldBlocked'));return;}download('soreness-legacy-'+today()+'.json',JSON.stringify({v:1,entries:mergedLegacy()},null,2));});
function currentBackupLegacy(imported){
 const raw=storage.getItem('bodymap.v1'),old=raw===null?[]:D.parseBackup({v:1,entries:JSON.parse(raw)}).entries;
 const merged=new Map(old.map(e=>[e.id,e]));
 for(const e of imported)if(!merged.has(e.id))merged.set(e.id,e);
 return [...merged.values()];
}
function recoveryBackup(older){
 try{
   const snapshot=store.load();if(!snapshot.legacyConflict)return;
   if(!older&&snapshot.blocked.some(key=>key!==D.VERSIONED_STORAGE_KEY)){announce(recoveryCopy[S.lang].unreadable);return;}
   const source=older?store.legacyBackup():{entries:snapshot.importedLegacy,drawEntries:snapshot.entries,drawDraft:snapshot.draft};
   const file=D.makeBackup(currentBackupLegacy(source.entries),source.drawEntries,source.drawDraft);
   download('soreness-recovery-'+(older?'older-tab':'current')+'-v'+file.v+'-'+today()+'.json',JSON.stringify(file,null,2));
 }catch{announce(recoveryCopy[S.lang].unreadable);}
}
$('export-recovery-current').addEventListener('click',()=>recoveryBackup(false));
$('export-recovery-previous').addEventListener('click',()=>recoveryBackup(true));
$('export-csv').addEventListener('click',()=>download('soreness-drawing-'+today()+'.csv',D.csv(S.entries,$('csv-text').checked),'text/csv;charset=utf-8'));
$('import-file').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>50*1024*1024)throw Error('Too large');const parsed=D.parseBackup(JSON.parse(await file.text()));if(!useUpperWriter&&(D.containsUpper(parsed.drawDraft)||parsed.drawEntries.some(D.containsUpper)))throw Error(D.UPPER_READER_ONLY_MESSAGE);if(guard())return;if(!usePoseWriter&&(parsed.drawEntries.some(e=>e.strokes.some(s=>s.pose==='reference-feet-v2'))||parsed.drawDraft?.strokes.some(s=>s.pose==='reference-feet-v2')))throw Error(D.READER_ONLY_MESSAGE);if(parsed.drawDraft&&(S.draft.strokes.length||S.draft.workout.length)&&JSON.stringify(parsed.drawDraft)!==JSON.stringify(S.draft)&&!confirm(S.lang==='zh'?'匯入將取代目前草稿。請先下載草稿備份；是否繼續？':'Import will replace the current draft. Back it up first. Continue?'))return;if(!parsed.drawDraft)parsed.drawDraft=copy(S.draft);await commitRecord(async()=>{const r=await write('importBackup',parsed);if(!r.ok)throw Error(r.error||'Import failed');reload();S.selected=null;S.undo=[];render();$('backup-status').textContent=t('imported');});}catch(error){$('backup-status').textContent=error.message===D.UPPER_READER_ONLY_MESSAGE?upperReadOnlyText():error.message===D.READER_ONLY_MESSAGE?readerOnlyText():t('invalid');}finally{event.target.value='';}});
document.addEventListener('click',event=>{
 const method=event.target.closest('[data-record-method]');if(method){recordMethod=method.dataset.recordMethod;S.selected=null;renderRecord();(recordMethod==='area'?$('tap-map-zoom'):$('drawing')).focus({preventScroll:true});return;}
 const tab=event.target.closest('[data-tab]');if(tab){S.tab=tab.dataset.tab;render();return;}
 if(event.target.closest('[data-trend-record]')){S.tab='record';render();return;}
 const summaryStroke=event.target.closest('[data-summary-stroke]');if(summaryStroke){S.tab='record';render();selectStroke(summaryStroke.dataset.summaryStroke);$('severity').focus({preventScroll:true});return;}
 const control=event.target.closest('[data-action]');if(!control)return;const{action,value}=control.dataset;
 if(action==='view'){changeView(value);return;}
 if(action==='mode'){S.mode=value;gesture=null;pointers.clear();renderControls();$('mode-label').textContent=t(value==='focus'?'focusMode':value);if(value==='focus')announce(t('pickFocus'));return;}
 if(action==='fresh'){S.selected=null;S.fresh=true;S.mode='draw';renderRecord();return;}
 if(action==='undo'||action==='area-undo'){if(guard()||!S.undo.length)return;S.draft=S.undo.pop();S.selected=null;const saved=persist();renderRecord();void saved.then(ok=>{if(ok&&!upperWasReadOnly)announce(t('restored'));});return;}
 if(action==='zoom'){if(value==='full'){S.view=['F','B'].includes(S.view)?S.view:'F';S.camera=null;renderRecord();}else zoom(value==='in'?.7:1.4);return;}
 if(action==='resume'){S.tab='record';render();selectStroke(value);return;}
 if(action==='select'){selectStroke(value);return;}

 if(action==='history-map'){S.historyMapId=S.historyMapId===value?'':value;renderHistoryMaps();control.scrollIntoView({block:'nearest'});return;}
 if(action==='range'){S.range=Number(value);renderTrend();return;}
 if(action==='history-view'){const[id,view]=value.split(':');S.historyViews[id]=view;renderHistory();return;}
 if(action==='delete-entry'){if(!confirm(t('confirmDelete')))return;void commitRecord(async()=>{const r=await write('deleteEntry',value);if(!r.ok){announce(store.load().upperDeleteReadOnly?upperDeleteReadOnlyText():t('notSaved'));renderWarnings();return;}const memoryDraft=S.draft;reload();S.draft=memoryDraft;renderHistory();});}
});
document.addEventListener('keydown',e=>{if(e.isComposing||e.keyCode===229)return;const mark=e.target.closest('[data-summary-stroke]');if(mark&&(e.key==='Enter'||e.key===' ')){e.preventDefault();S.tab='record';render();selectStroke(mark.dataset.summaryStroke);$('severity').focus({preventScroll:true});return;}if(e.key==='Escape'){if(S.mode==='focus'){S.mode='draw';renderControls();$('mode-label').textContent=t('draw');}else closeEditor();}});
if(!window.AREA_TAP)recordMethod='draw';
if(window.AREA_TAP&&hasArt)areaMap=window.AREA_TAP.mount($('area-record'),{
 prefix:'tap-',splitNeck:true,enableUpper:()=>useUpperWriter&&recordPose()==='reference-feet-v2',outlineAreaMarks:true,art:view=>drawingArt(view,recordPose()),
 prepareMap(view){
  // One actual map repaint owns one budget. Area marks and freehand share it
  // in that order; switching views never reuses spent work from the old map.
  const budget=waistBudget(),marks=new Map();
  for(const s of S.draft.strokes){if(!s.area||(!useUpperWriter&&D.containsUpper({strokes:[s]}))||s.view!==view)continue;const a=A.get(s.view,s.pose==='reference-feet-v2'?'reference-feet-v2':undefined);marks.set(s.id,s.area.key.includes(':head:')||!a?null:dPath(s,a,budget));}
  const a=drawingArt(view,recordPose()),paint=a.unavailable?'':strokesMarkup(displayStrokes(S.draft.strokes.filter(s=>!s.area||(!useUpperWriter&&D.containsUpper({strokes:[s]})))),view,a,'tap-display-clip',false,budget);
  return {marks,paint};
 },
 canAdd(){if(S.draft.strokes.length<200)return true;announce(S.lang==='zh'?'本次已達200筆上限。':'Maximum 200 strokes per entry.');return false;},
 onView(view){S.view=view;S.camera=null;},
 onDraw(){recordMethod='draw';renderRecord();$('drawing').focus({preventScroll:true});},
 onToggle(region,adding){
   if(guard())return;
   const same=S.draft.strokes.filter(s=>s.area?.key===[region.view,region.side,region.id,region.zone||'whole',...(region.lane?[region.lane]:[])].join(':'));
   if(!adding&&same.length>1){selectStroke(same.at(-1).id);return;}
   checkpoint();ratingSnapshot=false;
   if(adding){const mark=areaMap.serialize(region),s={id:uid(),view:region.view,artVersion:A.version,...poseTag(),...mark,severity:null,part:null,note:''};const inferred=inferLocation(s);if(inferred.location)s.location=inferred.location;S.draft.strokes.push(s);}
   else S.draft.strokes=S.draft.strokes.filter(s=>s.id!==region.strokeId);
   S.selected=null;persist();renderList();renderEditor();renderArea();
 }
});
render();if(!hasArt)announce(S.lang==='zh'?'圖形無法載入；備份與歷史文字仍可使用，請透過舊版入口記錄。':'Artwork unavailable. Backup and history text remain available; use the legacy entry link to log.');
})();
