(function(){
'use strict';
function mount(root=document, options={}) {
  const splitNeck=!!options.splitNeck;
  const $=id=>root.querySelector('#'+(options.prefix||'')+id), svg=$('map'), NS='http://www.w3.org/2000/svg';
  const map=window.FEMALE_MAP, regions=new Map(window.detailedLocations.regions.map(r=>[r.id,r]));
  const labels={
    zh:{eyebrow:'互動預覽 · 不會儲存',title:'點選痠痛部位',area:'點選部位',draw:'手繪',F:'正面',B:'背面',tip:'點一下人體，即可選取整塊。',brush:'用手指畫出範圍；不會儲存。',outside:'這裡沒有可選部位。',pick:'這裡有重疊部位，請選一個。',picker:'選擇部位',alternate:'也可用部位清單',map:'人體示意',removed:'已取消',removeLabel:'移除',drawn:'已標出手繪範圍。',clear:'清除手繪',limit:'此圖只記錄感覺的位置，不辨識肌肉傷病，也不會讀取或儲存任何紀錄。',R:'右',L:'左',traps:'肩頸外側',adductors:'大腿內側',itBand:'大腿外側',inner:'胸內側（靠胸骨）',outer:'胸外側（靠手臂）'},
    en:{eyebrow:'Interactive preview · nothing is saved',title:'Select a sore area',area:'Tap an area',draw:'Draw',F:'Front',B:'Back',tip:'Tap once to select an entire area.',brush:'Draw a range with one finger. Nothing is saved.',outside:'No selectable area here.',pick:'These areas overlap. Pick one.',picker:'Choose an area',alternate:'Choose from a list',map:'body diagram',removed:'Removed',removeLabel:'Remove',drawn:'Drawing marked.',clear:'Clear drawing',limit:'This diagram logs where you feel discomfort. It does not identify an injury, and no records are read or saved.',R:'Right ',L:'Left ',traps:'outer neck and shoulder',adductors:'inner thigh',itBand:'outer thigh',inner:'inner chest (near sternum)',outer:'outer chest (near arm)'}
  };
  Object.assign(labels.zh,{insideGap:'這裡還沒有可直接選的區域。可試局部放大，或用清單選。',tip:'點一下你覺得痠痛的位置。',alternate:'用清單選',more:'更多',area:'回到點選',draw:'手繪範圍',limit:'只標記感覺的位置，不辨識肌肉傷病。',inner:'胸內側（靠正中）',outer:'胸外側',directions:'人體方向',headArms:'肩頸與手臂',torso:'胸腹與背部',legs:'髖腿與腳',other:'其他部位',summary:n=>'已選 '+n+' 處'});
  Object.assign(labels.en,{insideGap:'No direct region here. Try zooming in or choosing from the list.',tip:'Tap where you feel sore.',alternate:'Choose from a list',more:'More',area:'Back to tapping',draw:'Draw an area',limit:'Marks where you feel sore, not a muscle injury.',inner:'inner chest (near center)',outer:'outer chest',directions:'Body view',headArms:'Neck, shoulders and arms',torso:'Chest, belly and back',legs:'Hips, legs and feet',other:'Other areas',summary:n=>n+' areas selected'});
  const plain={
    scm:['頸前側','front of neck'],deltoid:['肩外側','outer shoulder'],rearDelt:['肩後側（三角肌後側）','back of shoulder (rear deltoid area)'],rotator:['肩胛外側','outer shoulder blade'],
    biceps:['上臂前側','front of upper arm'],triceps:['上臂後側','back of upper arm'],forearmF:['前臂掌側','palm side of forearm'],forearmE:['前臂背側','back of forearm'],
    lateralRibs:['腋下側肋（前鋸肌附近）','side ribs under the arm (near serratus anterior)'],
    abs:['腹部前側','front of belly'],obliques:['腹部外側','side of belly'],rhomboid:['上背內側（菱形肌附近）','inner upper back (rhomboid area)'],gaohuang:['膏肓附近','inner shoulder blade, lower area'],lats:['背外側','outer back'],erector:['脊椎旁','beside spine'],
    hipFlexor:['髖前側','front of hip'],gluteMax:['臀部','buttock'],gluteMed:['髖外上側','upper outer hip'],quads:['大腿中間（前側）','middle thigh (front)'],hamstrings:['大腿中間（後側）','middle thigh (back)'],
    jFoot:['足部','foot'],jAnkle:['踝關節','ankle joint'],shin:['小腿前側','shin'],calf:['小腿後側','calf'],achilles:['腳跟後方','back of heel']
  };
  const zones={
    headArms:['head','neckBase','jNeck','scm','traps','deltoid','rearDelt','rotator','biceps','triceps','forearmF','forearmE'],
    torso:['chest','sternum','lateralRibs','abs','obliques','rhomboid','gaohuang','lats','erector','backWaistSide','backWaistMiddle'],
    legs:['jFoot','kneeOuter','kneeInner','kneeBelow','jAnkle','ankleOuter','ankleInner','hipFlexor','gluteMax','gluteMed','hipSide','hipBackInner','quads','adductors','itBand','hamstrings','shin','calf','achilles']
  };
  let lang='zh', view='F', mode='area', pathList=[], drawingLayer, selectionLayer, outline, gesture=null;
  let zoom=null, zoomOpen=false, recordedSelections=null, preparedMap=null;
  const zoomNames={zh:{open:'局部放大',close:'顯示全身',group:'放大部位',upper:'上半身',neck:'肩頸',chest:'胸部',back:'上背',ribs:'側肋',knee:'膝',ankle:'踝',feet:'足部',heel:'腳跟'},en:{open:'Zoom in',close:'Full body',group:'Zoom region',upper:'Upper body',neck:'Neck and shoulders',chest:'Chest',back:'Upper back',ribs:'side ribs',knee:'knee',ankle:'ankle',feet:'Feet',heel:'heel'}};
  const zoomFrames={F:{ribs:[240,450,215,220],knee:[260,1016,180,185],ankle:[276,1314,155,195],feet:[270,1380,165,145]},B:{heel:[1100,1304,155,195],feet:[1090,1380,165,145]}};
  const headBottom={F:222,B:207};
  const centerZoomFrames={F:{neck:[320,220,412,400],chest:[320,391,275,150]},B:{neck:[1143,220,412,400],back:[1143,418,275,145]}};
  const zoomName=({part,side})=>side?t(side)+zoomNames[lang][part]:zoomNames[lang][part];
  const selected=new Map(), strokes={F:[],B:[]};
  const laneLabels={zh:{outer:'外側',center:'中間',inner:'內側'},en:{outer:'outer',center:'middle',inner:'inner'}};
  const limbIds=new Set(['biceps','forearmF','shin','triceps','forearmE','calf']);
  const railHitIds=new Set(limbIds);
  const armJointIds=new Set(['jElbow','jWrist']);
  // Authored tangents in screen-left coordinates, mirrored for screen-right.
  // They describe surface landmarks, not anatomy, pain level or diagnosis.
  const markDirection=Object.freeze({
    scm:[.2,-1,12], traps:[3,-1.5,42], chest:[3,-1.2,16], deltoid:[.2,-1,25],
    biceps:[.22,-1,26], forearmF:[.52,-1,26], abs:[1,0,23], obliques:[.12,-1,20],
    hipFlexor:[1,.6,18], quads:[.12,1,30], adductors:[.12,1,30], itBand:[.08,1,30], shin:[.04,1,26],
    rhomboid:[.12,1,22], lats:[.18,1,22], erector:[.08,1,20], rearDelt:[.2,-1,25], rotator:[.2,-1,16],
    triceps:[.22,-1,26], forearmE:[.55,-1,26], gluteMax:[1,.6,21], gluteMed:[1,.65,21],
    hamstrings:[.1,1,29], calf:[.07,1,26], achilles:[.04,1,13],
    jNeck:[.18,1,14], jShoulder:[.2,-1,13], jElbow:[1,.4,12], jWrist:[1,.45,10], jHand:[.55,-1,9],
    kneeOuter:[.1,1,9], kneeInner:[.1,1,12], kneeBelow:[1,.1,13], ankleOuter:[.08,1,12], ankleInner:[.08,1,12],
    jHip:[1,.55,13], jKnee:[1,0,13], jAnkle:[1,.1,10], jFoot:[.55,-1,11],
    neckBase:[0,1,26], sternum:[0,1,26], jThoracic:[0,1,12], jLumbar:[1,0,12], jSI:[1,.5,11]
  });
  const t=k=>labels[lang][k];
  const name=(r,language=lang)=>{const t=k=>labels[language][k];return r.storedLabel?.[language==='zh'?0:1]||(r.side==='C'?'':t(r.side))+(r.surfaceLabel?.[language==='zh'?0:1]||t(r.zone||r.id)||plain[r.id]?.[language==='zh'?0:1]||regions.get(r.id)?.[language]||r.id)+(r.lane?(language==='zh'?' · ':' — ')+laneLabels[language][r.lane]:'');};
  const selectionKey=r=>key(r)+(r.lane?':'+r.lane:'');
  const pointAt=(x,y)=>new DOMPoint(x,y);
  const key=r=>[r.view,r.side,r.id,r.zone||'whole'].join(':');
  const say=message=>{$('status').textContent=message;};
  function make(tag,at={}) {
    const el=document.createElementNS(NS,tag);
    for (const [k,v] of Object.entries(at)) el.setAttribute(k,v);
    return el;
  }
  function node(tag,title,action) {
    const item=document.createElement(tag);
    item.textContent=title;
    if(action){item.type='button';item.addEventListener('click',action);}
    return item;
  }
  function fitCue(el){
    el.classList.remove('cue-docked');
    if(el.hidden)return;
    const box=el.getBoundingClientRect(), viewport=window.visualViewport;
    const bottom=viewport?viewport.offsetTop+viewport.height:window.innerHeight;
    if(box.top<0||box.bottom>bottom-8)el.classList.add('cue-docked');
  }
  window.addEventListener('resize',()=>{fitCue($('candidates'));fitCue($('head-notice'));});
  let expanded=false;
  function syncMarkWidth(){
    const m=svg.getScreenCTM();if(!m)return;
    const scale=Math.hypot(m.a,m.b);if(!scale)return;
    svg.style.setProperty('--mobile-outline-width',(1.5/scale)+'px');
    svg.style.setProperty('--mark-edge-extra',(2/scale)+'px');
    svg.querySelectorAll('.selected-mark').forEach(p=>{
      const width=Number(p.getAttribute('stroke-width')||8);
      const group=p.closest('.tap-mark-pair')||p;
      group.style.setProperty('--mark-width',width+'px');
      group.style.setProperty('--mobile-mark-width',(p.dataset.mark.includes(':traps:')?12/scale:Math.min(10/scale,Math.max(6/scale,width*1.3)))+'px');
    });
  }
  window.addEventListener('resize',syncMarkWidth);
  function repaintSelection(restoreFocus=false){
    for(const {r,shape} of pathList) shape.setAttribute('aria-selected',String([...selected.values()].some(item=>key(item)===key(r))));
    const visible=(recordedSelections||[...selected.values()]).filter(r=>r.view===view).map(r=>preparedMap?{...r,mark:preparedMap.marks.get(r.strokeId)??null}:r);
    selectionLayer.replaceChildren(...visible.filter(r=>r.mark).map(r=>{
      const mark=make('path',{class:'selected-mark',d:r.mark,'data-mark':selectionKey(r)});
      if(!options.outlineAreaMarks)return mark;
      const width=r.width? r.width*(options.art?.(view)||window.FREEHAND_ART.get(view)).box[2] : 8;
      mark.setAttribute('stroke-width',width);
      const pair=make('g',{class:'tap-mark-pair'});
      pair.append(make('path',{class:'selected-mark-edge',d:r.mark,'aria-hidden':'true'}),mark);
      return pair;
    }));
    syncMarkWidth();
    const omitted=recordedSelections&&visible.some(r=>r.mark===null&&r.id!=='head');
    let omissionNote=$('waist-omitted');
    if(!omissionNote&&(omitted||svg.dataset.waistPaintOmitted==='true')){omissionNote=document.createElement('p');omissionNote.id=(options.prefix||'')+'waist-omitted';omissionNote.className='hint';omissionNote.setAttribute('role','status');svg.after(omissionNote);}
    if(omissionNote){omissionNote.hidden=!(omitted||svg.dataset.waistPaintOmitted==='true');omissionNote.textContent=lang==='zh'?'部分圖上標記因顯示上限省略；文字清單與備份仍完整。':'Some map marks are omitted due to display limits. The list and backup remain complete.';}
    const root=$('selected'), items=[...selected.values()];
    root.replaceChildren();
    let list=root, disclosure;
    if(items.length>1){
      const details=node('details');details.open=expanded;
      disclosure=node('summary',t('summary')(items.length));
      list=node('div');list.className='row';
      details.append(disclosure,list);root.append(details);
      details.addEventListener('toggle',()=>{expanded=details.open;});
    }else expanded=false;
    for(const r of items){
      const item=node('button',name(r)+(r.view!==view?' · '+t(r.view):'')+' ×',()=>{
        selected.delete(selectionKey(r));options.onToggle?.(r,false);say(t('removed')+'：'+name(r));repaintSelection(true);
      });
      item.className='remove';item.setAttribute('aria-label',t('removeLabel')+'：'+name(r));
      list.append(item);
    }
    if(strokes[view].length && mode==='draw') root.append(node('button',t('clear'),()=>{strokes[view]=[];renderMap();say(t('brush'));$('back-to-tap').focus();}));
    if(restoreFocus)(options.prefix?$('map-zoom'):(disclosure||root.querySelector('button')||$('views').querySelector('[aria-pressed="true"]'))).focus();
    const head=[...selected.values()].find(r=>r.view===view&&r.id==='head');
    const notice=$('head-notice');
    notice.hidden=!head||mode!=='area';
    notice.textContent=head?(lang==='zh'?'已選：':'Selected: ')+name(head):'';
    fitCue(notice);
    $('tip').hidden=selected.size>0||mode==='draw'||!$('feedback').hidden;
  }
  function feedback(message=''){
    const el=$('feedback');el.textContent=message;el.hidden=!message;
    $('tip').hidden=selected.size>0||mode==='draw'||!!message;
    fitCue($('candidates'));
    if(message)say(message);
  }
  function toggle(r, restoreFocus=false) {
    const id=selectionKey(r);
    const adding=!selected.has(id),previous=selected.get(id);
    if(adding&&options.canAdd&&!options.canAdd())return;
    if(selected.has(id)){ selected.delete(id);say(t('removed')+'：'+name(r)); }
    else { selected.set(id,r);say(name(r)); }
    $('candidates').hidden=true;feedback();
    options.onToggle?.(adding?r:previous,adding);
    repaintSelection(restoreFocus);
    say(selected.has(id)?name(r):t('removed')+'：'+name(r));
  }
  function syncMapZoom(){
    // Preserve a tagged reader's coordinate frame without changing legacy zooms.
    const a=options.art?.(view)||window.FREEHAND_ART.get(view),whole=a.box;
    const [x,y,w,h]=whole;
    let box=whole;
    if(mode==='area'&&zoom){
      if(zoom.part==='upper') box=[x+w*.04,y+h*.11,w*.92,h*.50];
      else if(!zoom.side){
        const [cx,cy,width,height]=centerZoomFrames[view][zoom.part];
        box=[cx-width/2,cy-height/2,width,height];
      }else {
        const [center,cy,width,height]=a.pose==='reference-feet-v2'&&zoom.part==='feet'?(view==='F'?[268,1390,184,170]:[1090,1428,218,204]):zoomFrames[view][zoom.part];
        const left=view==='F'?'R':'L', middle=view==='F'?320:1143;
        const cx=zoom.side===left?center:2*middle-center;
        box=[cx-width/2,cy-height/2,width,height];
      }
    }
    svg.setAttribute('viewBox',box.join(' '));syncMarkWidth();
    const button=$('map-zoom'), zoomOptions=$('zoom-options'), words=zoomNames[lang];
    button.hidden=mode!=='area';
    button.textContent=zoom?words.close:words.open;
    button.setAttribute('aria-controls',zoom?'map':'zoom-options');
    if(zoom) button.removeAttribute('aria-expanded');
    else button.setAttribute('aria-expanded',String(zoomOpen));
    zoomOptions.hidden=mode!=='area'||!zoomOpen||!!zoom;
    zoomOptions.setAttribute('aria-label',words.group);
    zoomOptions.replaceChildren();
    if(zoomOptions.hidden)return;
    const targets=[{part:'upper'},...Object.keys(centerZoomFrames[view]).map(part=>({part})),...Object.keys(zoomFrames[view]).flatMap(part=>['L','R'].map(side=>({part,side})))];
    for(const target of targets){
      const option=node('button',zoomName(target),()=>{
        zoom=target;zoomOpen=false;syncMapZoom();
        say(words.group+'：'+zoomName(target));button.focus();
      });
      option.dataset.zoomSlice=target.part+(target.side?':'+target.side:'');
      zoomOptions.append(option);
    }
  }
  function renderMap(){
    const art=options.art?options.art(view):window.FREEHAND_ART.get(view);
    syncMapZoom();
    svg.setAttribute('aria-label',t(view)+' '+t('map'));
    svg.dataset.mode=mode;svg.replaceChildren();pathList=[];
    const defs=make('defs'), bodyClip=make('clipPath',{id:(options.prefix||'')+'body-clip'});
    outline=make('path',{d:art.outline});
    bodyClip.append(outline);defs.append(bodyClip);
    const displayClip=make('clipPath',{id:(options.prefix||'')+'display-clip'});
    displayClip.append(make('path',{d:art.renderClip||art.outline}));defs.append(displayClip);svg.append(defs);
    svg.append(make('path',{d:art.renderOutline||art.displayOutline||art.outline,fill:'#fcebdc',stroke:'#72594c','stroke-width':3}));
    const areas=make('g',{'clip-path':'url(#'+(options.prefix||'')+'body-clip)',class:'on-body'});svg.append(areas);
    // Surface-location shapes are broad landmarks, not individual muscle paths.
    // Coordinates are authored in the unchanged front/back artwork. Mirroring
    // respects the person's actual side (their right is screen-left only in front).
    const horizontalCenter=view==='F'?320:1143;
    const upperActive=view==='F'&&art.pose==='reference-feet-v2'&&options.enableUpper?.()===true;
    function location(side,id,zone,points){
      const onScreenLeft=side==='C'||(view==='F'?side==='R':side==='L');
      const path=points.map(([x,y],i)=>(i?'L':'M')+(onScreenLeft?x:2*horizontalCenter-x)+' '+y).join(' ')+'Z';
      return {view,side,id,zone,path,surface:true};
    }
    // Three adjacent surface bands share the same edges. They use the
    // original thigh envelope, not the hip or knee hit regions.
    function thighLocations(side) {
      const [top,bottom,upper,lower]=view==='F'
        ? [726,969,[155,230,255,320],[171,250,279,315]]
        : [740,966,[929,1044,1078,1143],[981,1064,1098,1138]];
      const ids=['itBand',view==='F'?'quads':'hamstrings','adductors'];
      return ids.map((id,i)=>({
        ...location(side,id,null,[[upper[i],top],[upper[i+1],top],[lower[i+1],bottom],[lower[i],bottom]]),
        thighSurface:true
      }));
    }
    // Disjoint shoulder surface landmarks share their polygon edges.
    // Shape labels are felt locations, not diagnoses or internal anatomy.
    function shoulderLocations(side) {
      const positions=view==='F'?[
        ['traps',[[150,265],[284,249],[292,316],[226,328],[202,321],[183,308],[155,306]]],
        ['jShoulder',[[155,306],[183,308],[202,321],[196,337],[173,340],[151,331]]],
        ['deltoid',[[151,331],[173,340],[196,337],[217,343],[212,354],[185,375],[170,387],[150,381]]]
      ]:[
        ['traps',[[979,269],[1113,246],[1124,316],[1051,337],[1033,326],[1011,309],[975,307]]],
        ['jShoulder',[[975,307],[1011,309],[1033,326],[1020,338],[994,338],[972,329]]],
        ['rearDelt',[[972,329],[994,338],[1020,338],[1033,326],[1051,337],[1040,356],[1013,369],[975,370]]]
      ];
      return positions.map(([id,points])=>{
        const r={...location(side,id,null,points),shoulderSurface:true};
        if(id!=='traps')return r;
        const left=view==='F'?side==='R':side==='L',axis=horizontalCenter,rows=[];
        // Follow this side's actual silhouette, not a mirrored neck estimate.
        // A narrow inset band connects the shoulder to the outside of the neck.
        for(let y=headBottom[view]+4;y<=300;y+=2){
          let x=axis+(left?-155:155),step=left?1:-1;
          while(Math.abs(x-axis)>12&&!outline.isPointInFill(pointAt(x,y)))x+=step;
          if(Math.abs(x-axis)>20)rows.push([x,y]);
        }
        const rail=rows.map(([x,y])=>[x+(left?6:-6),y]);
        const band=[...rows.slice().reverse(),...rows.map(([x,y])=>[x+(left?12:-12),y])];
        const d=band.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ')+'Z';
        if(splitNeck){
          const cut=266;
          // Clip the existing shoulder polygon at the shared felt-location seam.
          const clipped=[];
          for(let i=0;i<points.length;i++){
            const a=points[i],b=points[(i+1)%points.length],ai=a[1]>=cut,bi=b[1]>=cut;
            if(ai)clipped.push(a);
            if(ai!==bi)clipped.push([a[0]+(b[0]-a[0])*(cut-a[1])/(b[1]-a[1]),cut]);
          }
          const shoulder=location(side,'traps','outer',clipped);
          const neckRows=rows.filter(p=>p[1]<cut);
          const neckPoints=[...neckRows,...neckRows.slice().reverse().map(([,y])=>[axis+(left?-4:4),y])];
          const neckPath=neckPoints.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ')+'Z';
          return [{...r,...shoulder,neckRail:rail.filter(p=>p[1]>=cut),splitShoulder:true,surfaceLabel:['肩上方','upper shoulder']},
            {view,side,id:'jNeck',zone:'outer',path:neckPath,neckRail:rail.filter(p=>p[1]<cut),neckSideSurface:true,surface:true,surfaceLabel:['頸外側','side of neck']}];
        }
        return {...r,path:r.path+' '+d,neckBand:d,neckRail:rail};
      }).flat();
    }
    // Authored surface cross-sections: outer edge, two lane splits, midline.
    // These are selectable felt locations, not individual anatomy.
    // Split the original chest envelope at the new upper-row seam. Interpolate
    // all lane boundaries so the split cannot discard an old chest location or
    // silently move the existing chest/shoulder overlap.
    const frontChestRows=[[342,208,247,270,304],[388,210,247,272,304],[412,220,247,272,304],[440,215,247,270,304]];
    const upperChestCut=368;
    const chestCutRow=frontChestRows[0].map((value,i)=>i===0?upperChestCut:value+(frontChestRows[1][i]-value)*(upperChestCut-frontChestRows[0][0])/(frontChestRows[1][0]-frontChestRows[0][0]));
    function torsoLocations(side) {
      const specs=view==='F'?[
        [upperActive?[chestCutRow,...frontChestRows.slice(1)]:frontChestRows,
         [['chest','outer','胸外側','outer chest'],['chest','center','胸中間','middle chest'],['chest','inner','胸內側（靠正中）','inner chest (near center)']]],
        [[[446,219,251,283,320],[523,228,255,284,320],[590,223,252,283,320]],
         [['obliques',null,'腹外側','outer abdomen'],['abs',null,'腹中間','middle abdomen'],['abs','inner','腹內側','inner abdomen']]],
        [[[603,211,246,281,320],[660,190,233,274,320],[725,168,224,268,320]],
         [['hipSide',null,'髖外側','outer hip'],['jHip',null,'髖中間','middle hip'],['hipFlexor',null,'髖內側','inner hip']]]
      ]:[
        [[[347,1032,1063,1096,1143],[397,1038,1067,1100,1143],[414,1057,1069,1101,1143],[419,1055,1069,1102,1143],[430,1052,1070,1103,1143],[447,1044,1070,1105,1143],[465,1038,1071,1108,1143]],
         [['lats',null,'上背外側','outer upper back'],['rotator',null,'上背中間','middle upper back'],['rhomboid',null,'上背內側（菱形肌附近）','inner upper back (rhomboid area)']]],
        [[[473,1036,1072,1110,1143],[535,1049,1078,1110,1143],[594,1044,1075,1110,1143]],
         [['backWaistSide',null,'腰背外側','outer lower back'],['backWaistMiddle',null,'腰背中間','middle lower back'],['erector',null,'腰背內側','inner lower back']]],
        [[[602,1038,1070,1107,1143],[669,1007,1053,1098,1143],[737,990,1043,1093,1143]],
         [['gluteMed',null,'後髖外側','outer back hip'],['gluteMax',null,'後髖中間','middle back hip'],['hipBackInner',null,'後髖內側','inner back hip']]]
      ];
      return specs.flatMap(([rows,ids])=>ids.flatMap(([id,zone,zh,en],i)=>{
        const makeBand=(key,bands,label)=>{
          const pts=[...bands.map(row=>[row[i+1],row[0]]),...[...bands].reverse().map(row=>[row[i+2],row[0]])];
          return {...location(side,key,zone,pts),torsoSurface:true,surfaceLabel:label};
        };
        if(id!=='rhomboid')return [makeBand(id,rows,[zh,en])];
        // Split the inside band at a shared edge, not a new muscle outline.
        const split=rows.findIndex(row=>row[0]===419);
        return [makeBand(id,rows.slice(0,split+1),[zh,en]),
          makeBand('gaohuang',rows.slice(split),plain.gaohuang)];
      }));
    }
    function jointSurroundLocations(side){
      if(view!=='F')return [];
      const specs=[
        ['kneeOuter','膝外側','outer knee',[[229,972],[249,972],[247,985],[232,986]]],
        ['kneeInner','膝內側','inner knee',[[269,973],[295,978],[296,1016],[270,1015]]],
        ['kneeBelow','膝下方','below the knee',[[243,1026],[286,1026],[285,1057],[241,1057]]],
        ['ankleOuter','外踝附近','outer ankle',[[254,1306],[269,1306],[268,1340],[254,1340]]],
        ['ankleInner','內踝附近','inner ankle',[[284,1306],[298,1306],[298,1340],[284,1340]]]
      ];
      return specs.map(([id,zh,en,points])=>({
        ...location(side,id,null,points),jointSurround:true,surfaceLabel:[zh,en]
      }));
    }
    const surface=['R','L'].flatMap(side=>[...thighLocations(side),...shoulderLocations(side),...torsoLocations(side),...jointSurroundLocations(side),...(upperActive?[
      {...location(side,'chest','upper',[[frontChestRows[0][1],frontChestRows[0][0]],[frontChestRows[0][4],frontChestRows[0][0]],[chestCutRow[4],chestCutRow[0]],[chestCutRow[1],chestCutRow[0]]]),torsoSurface:true,upperChest:true,surfaceLabel:['上胸（鎖骨下方）','upper chest (below collarbone)']}
    ]:[]),...(view==='F' ? [
      // Side-rib landmark carved out of the outer chest/abdomen transition.
      // Its front-view path does not extend into the back or change the artwork.
      {...location(side,'lateralRibs',null,[[215,426],[239,426],[249,448],[249,478],[243,501],[225,501],[222,460]]), lateralSurface:true},
      location(side,'forearmF',null,[[115,516],[178,516],[158,570],[121,643],[65,643],[99,557]]),
      location(side,'shin',null,[[210,1065],[320,1065],[320,1305],[233,1305]])
    ] : [
      // Keep rear-arm and rear-leg rails on continuous surface lanes, not
      // disconnected interior detail paths. Elbow/wrist/knee/ankle remain separate.
      location(side,'triceps',null,[[978,392],[1040,392],[1040,426],[1037,464],[962,464],[965,420]]),
      location(side,'forearmE',null,[[946,507],[1015,507],[1011,541],[974,603],[948,626],[889,626],[906,581],[929,533]]),
      location(side,'calf',null,[[1048,1051],[1123,1051],[1136,1140],[1128,1265],[1125,1300],[1073,1300],[1042,1160]])
    ])]);
    // Keep the detailed locations available through the optional list. The
    // new broad areas take precedence on the figure and never ask a user to
    // distinguish anatomy just to select a place near a surface landmark.
    const replaced=new Set(['traps','jShoulder','deltoid','rearDelt','chest','abs','obliques','hipFlexor','jHip','rhomboid','lats','erector','rotator','gluteMax','gluteMed','adductors','itBand','quads','hamstrings',...(view==='F'?['forearmF','shin']:['triceps','forearmE','calf'])]);
    const axis=horizontalCenter;
    const centerPatch=(id,rows,label)=>{
      const pts=[...rows.map(([y,w])=>[axis-w,y]),...[...rows].reverse().map(([y,w])=>[axis+w,y])];
      return {...location('C',id,null,pts),headNeckSurface:true,surfaceLabel:label};
    };
    // The visible jaw/nape ends at different heights in each view. The head
    // never extends down the exposed neck; the artwork itself stays unchanged.
    surface.push(centerPatch('head',[[0,112],[headBottom[view],112]],['頭部','head']));
    // The center patch starts under the neck; side-neck landmarks keep their
    // original area and don't have to compete with another center target.
    surface.push(centerPatch('neckBase',[[headBottom[view],6],[250,4],[269,4],[287,5],[303,6],[307,27],[315,28],[323,25],[338,21]],['頸部正中','center of neck']));
    if(view==='F'){
      const center=location('C','sternum',null,[[304,342],[336,342],[336,440],[304,440]]);
      surface.push({...center,midlineSurface:true,surfaceLabel:['胸口正中（胸骨）','chest center (sternum)']});
    }
    const footEnd=art.pose==='reference-feet-v2'?(view==='F'?1470:1526):1450;
    for(const side of ['R','L'])surface.push({...location(side,'jFoot',null,[[horizontalCenter-150,1354],[horizontalCenter,1354],[horizontalCenter,footEnd],[horizontalCenter-150,footEnd]]),footSurface:true});
    replaced.add('jFoot');
    const regionShapes=map.locations.filter(r=>r.view===view&&!replaced.has(r.id));
    for(const r of [...regionShapes,...surface]){
      const shape=make('path',{d:r.path,class:'selection','data-zone':key(r),'data-surface':String(!!r.surface)});
      const neckShape=r.neckBand?make('path',{d:r.neckBand,fill:'transparent',stroke:'none','pointer-events':'none','aria-hidden':'true'}):null;
      areas.append(shape);if(neckShape)areas.append(neckShape);pathList.push({r,shape,neckShape});
    }
    const decoration=make('g',{class:'on-body'});
    decoration.innerHTML=art.decoration;
    svg.append(decoration);
    selectionLayer=make('g',{'clip-path':'url(#'+(options.prefix||'')+'display-clip)',class:'on-body'});
    drawingLayer=make('g',{'clip-path':'url(#'+(options.prefix||'')+'display-clip)',class:'on-body'});
    svg.append(selectionLayer,drawingLayer);
    preparedMap=options.prepareMap?.(view)||null;
    repaintStrokes();repaintSelection();
    const opts=new Map();
    for(const {r} of pathList){
      const group=Object.keys(zones).find(g=>zones[g].includes(r.id))||'other';
      if(!opts.has(group)){const opt=node('optgroup');opt.label=t(group);opts.set(group,opt);}
      opts.get(group).append(new Option(name(r),key(r)));
    }
    $('picker').replaceChildren(new Option(t('picker'),''), ...['headArms','torso','legs','other'].map(g=>opts.get(g)).filter(Boolean));
    $('candidates').hidden=true;
  }
  function repaintStrokes(){
    if(preparedMap||options.paint){drawingLayer.innerHTML=preparedMap?preparedMap.paint:options.paint(view);const omitted=drawingLayer.querySelector('.waist-map-omitted');svg.dataset.waistPaintOmitted=String(!!omitted);omitted?.remove();drawingLayer.querySelectorAll('.paint').forEach(p=>p.classList.add('recorded-freehand'));return;}
    const lines=[...strokes[view], ...(gesture?.points ? [gesture.points]:[])];
    drawingLayer.replaceChildren(...lines.map(points=>make('path',{
      d:points.length===1?`M ${points[0].x} ${points[0].y} l .1 0`:points.map((p,i)=>`${i?'L':'M'} ${p.x} ${p.y}`).join(' '),
      class:'draw-stroke'
    })));
  }
  function selectionAt({r,shape},p){
    // Keep the head selectable via text, without placing a mark on the artwork.
    if(r.id==='head')return {...r,mark:null};
    const inside=(x,y)=>shape.isPointInFill(pointAt(x,y))&&outline.isPointInFill(pointAt(x,y));
    const box=shape.getBBox();
    let at=(r.thighSurface||r.shoulderSurface||r.torsoSurface||r.midlineSurface||r.headNeckSurface||r.lateralSurface||r.jointSurround||r.id==='achilles'||r.id==='jKnee'||armJointIds.has(r.id))?null:p;
    if(!at&&r.labelPoint&&inside(...r.labelPoint))at=pointAt(...r.labelPoint);
    if(!at)for(const yy of [.50,.35,.65,.2,.8]){
      for(const xx of [.50,.35,.65,.2,.8]){
        const x=box.x+box.width*xx,y=box.y+box.height*yy;
        if(inside(x,y)){at=pointAt(x,y);break;}
      }
      if(at)break;
    }
    if(!at)return null;
    const sideLeft=r.view==='F'?r.side==='R':r.side==='L';
    const lane=p&&limbIds.has(r.id)&&(window.areaTapLineLane.trace({
      x:p.x,y:p.y,outerOnLeft:sideLeft,inside,height:box.height
    })||window.areaTapLineLane.mark({
      x:p.x,y:p.y,outerOnLeft:sideLeft,inside,length:Math.min(58,box.height*.54)
    }));
    const path=samples=>samples.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ');
    if(r.thighSurface||r.lateralSurface||(r.torsoSurface&&r.id!=='chest')){
      const rail=window.areaTapLineLane.trace({x:at.x,y:at.y,outerOnLeft:sideLeft,inside,height:box.height,preferSide:'center'});
      return rail?{...r,mark:path(rail.samples)}:null;
    }
    if(r.footSurface){
      const y=view==='B'&&r.side==='L'&&options.art?.(view).pose==='reference-feet-v2'?1464:1402;let lo=box.x,hi=box.x+box.width;while(lo<hi&&!inside(lo,y))lo++;while(hi>lo&&!inside(hi,y))hi--;
      const samples=Array.from({length:21},(_,i)=>{const u=(i-10)/10;return [(lo+hi)/2+u*(hi-lo)*.32,y+u*u*6];});
      if(samples.every(p=>inside(...p)))return {...r,mark:path(samples)};
    }
    if(r.neckRail?.length>5)return {...r,mark:path(r.neckRail)};
    if(r.shoulderSurface){
      // Trace an inset from the painted silhouette within this exact region.
      // The tops run across; the outer shoulder follows the side downward.
      const across=r.id==='traps', start=across?box.x:box.y;
      const span=across?box.width:box.height, minor=across?box.y:box.x, sweep=across?box.height:box.width;
      let run=[], best=[];
      const retain=()=>{if(run.length>best.length)best=run;run=[];};
      const toPoint=(major,edge)=>across?[major,edge]:[edge,major];
      const segmentSafe=(from,to)=>{
        const dx=to[0]-from[0],dy=to[1]-from[1],steps=Math.ceil(Math.hypot(dx,dy)*4);
        for(let i=1;i<steps;i++)if(!inside(from[0]+dx*i/steps,from[1]+dy*i/steps))return false;
        return true;
      };
      const outerShoulder=r.id==='deltoid'||r.id==='rearDelt';
      const inset=across||outerShoulder?3:7;
      const step=outerShoulder?1:2;
      for(let major=start+inset;major<=start+span-inset;major+=step){
        // Follow the outer neck while keeping the center-neck patch separate.
        if(r.id==='traps'&&Math.abs(major-(r.view==='F'?320:1143))<26){retain();continue;}
        const row=[];
        for(let j=1;j<sweep;j++){
          const edge=minor+(across||sideLeft?j:sweep-j);
          if(inside(...toPoint(major,edge)))row.push(edge);
          else if(row.length)break;
        }
        if(row.length<6){retain();continue;}
        const fraction=.29;
        const pt=toPoint(major,row[Math.max(2,Math.floor(row.length*fraction))]);
        if(run.length){
          const prev=run.at(-1);
          if(!segmentSafe(prev,pt))retain();
        }
        run.push(pt);
      }
      retain();
      if(best.length>=5){
        const smooth=best.map((pt,i)=>{
          if(i<2||i>best.length-3)return pt;
          const neighbors=best.slice(i-2,i+3);
          const average=[0,1].map(axis=>neighbors.reduce((sum,p)=>sum+p[axis],0)/neighbors.length);
          return inside(...average)?average:pt;
        });
        const safe=smooth.every((pt,i)=>!i||segmentSafe(smooth[i-1],pt));
        return {...r,mark:path(safe?smooth:best)};
      }
    }
    if(r.id==='jKnee'){
      // One stable, shallow joint arc for all taps in this knee surface.
      // Clip against the real visible region; do not enlarge the hit zone.
      let lo=at.x,hi=at.x;
      while(lo-1>=box.x&&inside(lo-1,at.y))lo--;
      while(hi+1<=box.x+box.width&&inside(hi+1,at.y))hi++;
      const middle=(lo+hi)/2;
      for(const fraction of [.86,.78,.68]){
        const samples=Array.from({length:17},(_,i)=>{
          const u=(i-8)/8;
          return [middle+u*(hi-lo)*fraction/2,at.y+(u*u-.5)*box.height*.16*(r.view==='F'?1:-1)];
        });
        if(samples.every(xy=>inside(...xy)))return {...r,mark:path(samples)};
      }
    }
    if(r.upperChest){
      const axis=320,mirrored=sideLeft?1:-1;
      // Stable short ~30 degree down-and-out cue. It marks location, not a direction of pain.
      const samples=Array.from({length:25},(_,i)=>{const u=(i-12)/12;return [axis+mirrored*(-56-15*u),355+8.66*u+1.2*(u*u-.5)];});
      if(samples.every(xy=>inside(...xy)))return {...r,mark:path(samples)};
      return null;
    }
    if(r.torsoSurface&&r.id==='chest'){
      // A short, mirrored surface cue, not a muscle-fiber direction or a pain path.
      // Each chest column keeps its existing hit polygon and stable interior anchor.
      const outward=sideLeft?-1:1;
      // Outer chest follows the near-axillary silhouette; inside columns
      // use a shallower short cue like the approved surface illustration.
      const outer=r.zone==='outer';
      const halfX=outer?8:Math.min(15,box.width*.46);
      const halfY=outer?22:halfX*.76;
      // Small anchor offsets keep adjacent rounded strokes visibly separate
      // even at 320px. All anchors remain within their own surface column.
      const centerY=at.y+(r.zone==='inner'?10:r.zone==='center'?-10:-17);
      for(const factor of [1,.85,.7,.5,.33]){
        const samples=Array.from({length:25},(_,i)=>{
          const u=(i-12)/12;
          return [at.x+outward*u*halfX*factor,centerY+(u+.12*(u*u-.5))*halfY*factor];
        });
        if(samples.every(xy=>inside(...xy)))return {...r,mark:path(samples)};
      }
    }
    if(lane?.samples?.length>2)return {...r,lane:lane.side,mark:path(lane.samples)};
    const profile=markDirection[r.id];
    if(!profile)return null;
    const [vx,vy,limit]=r.torsoSurface&&r.id==='chest'?[.9,-2.8,19]:profile, norm=Math.hypot(vx,vy);
    const ux=vx*(sideLeft?1:-1)/norm, uy=vy/norm;
    const atLane=lane?.samples?.[0];
    const x=atLane? atLane[0]+.1 : at.x, y=atLane?atLane[1]:at.y;
    const half=r.zone==='inner'&&!r.torsoSurface?Math.min(11,limit):Math.min(limit*1.28,limit+9);
    const sample=d=>[x+ux*d,y+uy*d];
    for(const distance of [half,half*.75,half*.50,half*.33,3]){
      const samples=Array.from({length:13},(_,i)=>sample((i-6)*distance/6));
      if(samples.every(xy=>inside(...xy)))return {...r,...(lane?{lane:lane.side}:{}),mark:path([samples[0],samples.at(-1)])};
    }
    // Near the boundary a short one-sided stroke can keep the authored tangent.
    // Never substitute a generic horizontal/vertical dash.
    for(const direction of [1,-1]){
      const samples=Array.from({length:7},(_,i)=>sample(i*direction));
      if(samples.every(xy=>inside(...xy)))return {...r,...(lane?{lane:lane.side}:{}),mark:path([samples[0],samples.at(-1)])};
    }
    return null;
  }
  function selectHit(hit,p,restoreFocus=false){
    // A valid edge hit may not have room for a readable line at the exact
    // pixel. In that case mark the same region at its verified interior.
    const candidate=selectionAt(hit,p)||(p?selectionAt(hit,null):null);
    if(candidate)toggle(candidate,restoreFocus);else feedback(t('insideGap'));
  }
  function point(event){
    const m=svg.getScreenCTM();if(!m)return null;
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(m.inverse());
    const art=options.art?.(view)||window.FREEHAND_ART.get(view);
    return art.waist?new DOMPoint(...window.REFERENCE_WAIST.inverse(art.waist,p.x,p.y)):p;
  }
  const exceedsTapSlop=(event,start)=>Math.hypot(event.clientX-start.x,event.clientY-start.y)>10;
  // Once movement exceeds the tap slop, returning to the origin is not a tap.
  // Track on the document so moving across the SVG edge also cancels.
  document.addEventListener('pointermove',event=>{
    if(gesture?.id===event.pointerId&&!gesture.points&&exceedsTapSlop(event,gesture))gesture=null;
  },true);
  // A second finger cancels the first finger's pending mark, even if it lands
  // outside the SVG. Leave native scrolling and pinch zoom to the browser.
  document.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'||event.isPrimary||!gesture)return;
    const drawing=!!gesture.points;
    gesture=null;
    if(drawing)repaintStrokes();
  },true);
  svg.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    const p=point(event);
    if(mode==='draw'){
      if(!p||!outline.isPointInFill(p))return;
      gesture={id:event.pointerId,points:[p]};
      svg.setPointerCapture(event.pointerId);repaintStrokes();
    }else gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  svg.addEventListener('pointermove',event=>{
    if(gesture?.id!==event.pointerId||!gesture.points)return;
    const p=point(event);
    if(p){gesture.points.push(p);repaintStrokes();}
  });
  svg.addEventListener('pointercancel',()=>{gesture=null;repaintStrokes();});
  svg.addEventListener('pointerup',event=>{
    if(gesture?.id!==event.pointerId)return;
    const previous=gesture;gesture=null;
    if(previous.points){strokes[view].push(previous.points);repaintStrokes();repaintSelection();say(t('drawn'));return;}
    if(exceedsTapSlop(event,previous))return;
    const p=point(event);if(!p)return;
    const candidates=$('candidates');candidates.hidden=true;
    if(!outline.isPointInFill(p)){
      // Preserve the legacy near-limb tolerance, but never draw from a tap
      // outside the silhouette until the user confirms the nearby option.
      const transform=svg.getScreenCTM(), nearby=new Map();
      const unit=transform?1/Math.hypot(transform.a,transform.b):0;
      // Foot landmarks are especially narrow at full-body scale. A near miss
      // may offer a confirmed selection, but never marks from outside the art.
      const nearTapIds=new Set(['jFoot','achilles','jAnkle','ankleInner','ankleOuter','lateralRibs']);
      if(unit){
        const targets=pathList.filter(({r,shape})=>{
          if(!nearTapIds.has(r.id)||(r.id==='jFoot'&&p.y<1362))return false;
          const b=shape.getBBox(),pad=(r.id==='lateralRibs'?2:6)*unit;
          return p.x>=b.x-pad&&p.x<=b.x+b.width+pad&&p.y>=b.y-pad&&p.y<=b.y+b.height+pad;
        });
        let closest=Infinity;
        const found=new Map();
        if(targets.length)for(let px=1;px<=6&&px<=closest+1;px++){
          for(let i=0;i<24;i++){
            const angle=i*Math.PI/12,pt=pointAt(p.x+Math.cos(angle)*px*unit,p.y+Math.sin(angle)*px*unit);
            if(!outline.isPointInFill(pt))continue;
            for(const hit of targets){
              if(found.has(key(hit.r))||(hit.r.id==='lateralRibs'&&px>2)||!hit.shape.isPointInFill(pt))continue;
              const choice=selectionAt(hit,pt);
              if(choice){found.set(key(hit.r),choice);closest=Math.min(closest,px);}
            }
          }
        }
        for(const [id,choice] of found)nearby.set(id,choice);
      }
      if(unit&&!nearby.size)for(const direction of [-1,1]){
        for(let distance=1;distance<=4;distance++){
          const pt=pointAt(p.x+direction*distance*unit,p.y);
          if(!outline.isPointInFill(pt))continue;
          for(const hit of pathList){
            if(!railHitIds.has(hit.r.id)||!hit.shape.isPointInFill(pt))continue;
            const choice=selectionAt(hit,pt);
            if(choice&&!nearby.has(selectionKey(choice)))nearby.set(selectionKey(choice),choice);
          }
          if(nearby.size)break;
        }
      }
      if(nearby.size){
        candidates.replaceChildren(...[...nearby.values()].map(choice=>node('button',name(choice),()=>toggle(choice,true))));
        candidates.hidden=false;feedback(nearby.size===1&&nearTapIds.has(nearby.values().next().value.id)
          ? (lang==='zh'?'要選這個部位嗎？':'Select this nearby area?') : t('pick'));
      }else feedback(t('outside'));
      return;
    }
    const tapMatrix=svg.getScreenCTM();
    const centerCore=p.y<250?6:Math.min(4,1.3/Math.hypot(tapMatrix?.a??1,tapMatrix?.b??0));
    if(splitNeck){
      const axis=view==='F'?320:1143,side=p.x<axis?(view==='F'?'R':'L'):(view==='F'?'L':'R');
      const neck=pathList.find(h=>h.r.neckSideSurface&&h.r.side===side),shoulder=pathList.find(h=>h.r.splitShoulder&&h.r.side===side);
      const m=svg.getScreenCTM(),pad=m?1.5/Math.hypot(m.a,m.b):0;
      if(neck&&shoulder&&Math.abs(p.y-266)<=pad&&neck.shape.isPointInFill(pointAt(p.x,264))&&shoulder.shape.isPointInFill(pointAt(p.x,268))){
        candidates.replaceChildren(...[shoulder,neck].map(h=>node('button',name(h.r),()=>selectHit(h,null,true))),node('button',lang==='zh'?'取消':'Cancel',()=>{candidates.hidden=true;feedback();$('map-zoom').focus();}));candidates.hidden=false;feedback(t('pick'));return;
      }
      const center=pathList.find(h=>h.r.id==='neckBase');
      const inCenterCore=center&&Math.abs(p.x-axis)<=centerCore&&center.shape.isPointInFill(p);
      if(neck&&neck.shape.isPointInFill(p)&&!inCenterCore){selectHit(neck,p);return;}
    }
    const outerNeck=pathList.find(hit=>hit.neckShape&&p.y<270&&hit.neckShape.isPointInFill(p));
    if(outerNeck){selectHit(outerNeck,p);return;}
    let hits=pathList.filter(({shape})=>shape.isPointInFill(p));
    const foot=hits.find(({r})=>r.footSurface);if(foot&&p.y>=1362){selectHit(foot,p);return;}
    // At the upper edge, avoid eating a side-neck tap that already hits the
    // actual neck landmark. The clear lower center still selects directly.
    if(p.y<319&&Math.abs(p.x-(view==='F'?320:1143))>centerCore&&hits.some(({r})=>r.id==='scm'||r.id==='jNeck')){
      hits=hits.filter(({r})=>r.id!=='neckBase');
    }
    const headNeck=hits.find(({r})=>r.headNeckSurface);
    if(headNeck){selectHit(headNeck,p);return;}
    // Clear center of the visible joint wins before the forearm safety band.
    // Do not expand the ellipse or resolve the overlapping outer edge.
    const jointCenters=hits.filter(({r,shape})=>{
      if(!armJointIds.has(r.id))return false;
      const b=shape.getBBox(), x=(p.x-b.x-b.width/2)/(b.width/2), y=(p.y-b.y-b.height/2)/(b.height/2);
      return x*x+y*y<=.58*.58;
    });
    if(jointCenters.length===1){selectHit(jointCenters[0],p);return;}

    // The central back-of-heel cue used to fall through to the long calf
    // surface. Prefer it only within the existing heel shape's upper core;
    // leave the center of the rear ankle outside that decision.
    const heelCore=hits.find(({r,shape})=>{
      if(r.id!=='achilles')return false;
      const box=shape.getBBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
      return Math.abs(p.x-cx)<=box.width*.39&&p.y>=cy-20&&p.y<=cy+14;
    });
    if(heelCore){selectHit(heelCore,p);return;}


    if(view==='F'&&tapMatrix&&p.y>=968&&p.y<=1068){
      const side=p.x<320?'R':'L';
      const forSide=id=>pathList.find(hit=>hit.r.id===id&&hit.r.side===side);
      const visible=(hit,pt)=>hit?.shape.isPointInFill(pt)&&outline.isPointInFill(pt);
      const offer=(a,b)=>{
        candidates.replaceChildren(...[a,b].map(hit=>node('button',name(hit.r),()=>selectHit(hit,null,true))));
        candidates.hidden=false;feedback(t('pick'));
      };
      const outer=forSide('kneeOuter'),joint=forSide('jKnee');
      if(outer&&joint&&visible(joint,p)&&p.y<=990){
        const inOuter=visible(outer,p), radius=1.2/Math.hypot(tapMatrix.a,tapMatrix.b);
        const alongEdge=Array.from({length:16},(_,i)=>{
          const angle=i*Math.PI/8,pt=pointAt(p.x+radius*Math.cos(angle),p.y+radius*Math.sin(angle));
          return visible(joint,pt)&&Boolean(visible(outer,pt))!==Boolean(inOuter);
        }).some(Boolean);
        if(alongEdge){offer(outer,joint);return;}
      }
      const below=forSide('kneeBelow'),shin=forSide('shin');
      if(below&&shin&&p.y>=1054){
        // Narrow fixed artwork band between the two drawn areas. Points in
        // either clear core keep their existing direct behavior.
        const upper=pointAt(p.x,p.y-11),lower=pointAt(p.x,p.y+11);
        if(visible(below,upper)&&visible(shin,lower)){offer(below,shin);return;}
      }
    }
    const jointSurround=hits.find(({r})=>r.jointSurround);
    if(jointSurround){selectHit(jointSurround,p);return;}

    if(view==='F'&&tapMatrix&&pathList.some(h=>h.r.upperChest)){
      const side=p.x<320?'R':'L',upper=pathList.find(h=>h.r.upperChest&&h.r.side===side);
      const visible=(hit,pt)=>hit?.shape.isPointInFill(pt)&&outline.isPointInFill(pt);
      const inset=Math.min(9,1.5/Math.hypot(tapMatrix.a,tapMatrix.b));
      if(upper&&Math.abs(p.y-368)<=inset&&visible(upper,pointAt(p.x,368-inset))){
        const lower=pathList.find(h=>h.r.id==='chest'&&!h.r.upperChest&&h.r.side===side&&visible(h,pointAt(p.x,368+inset)));
        if(lower){candidates.replaceChildren(...[upper,lower].map(h=>node('button',name(h.r),()=>selectHit(h,null,true))));candidates.hidden=false;feedback(t('pick'));return;}
      }
    }
    const midline=hits.find(({r})=>r.midlineSurface);
    if(view==='F'&&tapMatrix&&p.y>=348&&p.y<=434){
      const relative=p.x-320, edge=relative<0?304:336;
      if(Math.abs(p.x-edge)<=Math.max(2.2,1.4/Math.hypot(tapMatrix.a,tapMatrix.b))){
        const side=relative<0?'R':'L';
        const sternum=pathList.find(h=>h.r.id==='sternum');
        const inner=pathList.find(h=>h.r.id==='chest'&&h.r.zone==='inner'&&h.r.side===side);
        if(sternum&&inner&&sternum.shape.isPointInFill(pointAt(edge+(relative<0?4:-4),p.y))
          &&inner.shape.isPointInFill(pointAt(edge+(relative<0?-4:4),p.y))){
          candidates.replaceChildren(...[sternum,inner].map(hit=>node('button',name(hit.r),()=>selectHit(hit,null,true))));
          candidates.hidden=false;feedback(t('pick'));return;
        }
      }
    }
    if(midline&&Math.abs(p.x-320)<16){selectHit(midline,p);return;}
    const hipEdge=view==='F'?725:737, thighEdge=view==='F'?726:740;
    if(tapMatrix&&Math.abs(p.y-(hipEdge+thighEdge)/2)<10){
      const margin=1.6/Math.hypot(tapMatrix.a,tapMatrix.b);
      if(p.y>=hipEdge-margin&&p.y<=thighEdge+margin){
        const side=view==='F'?(p.x<320?'R':'L'):(p.x<1143?'L':'R');
        const findOuter=(id,y)=>{
          const pt=pointAt(p.x,y);
          return outline.isPointInFill(pt)&&pathList.find(hit=>hit.r.id===id&&hit.r.side===side&&hit.shape.isPointInFill(pt));
        };
        const hip=findOuter(view==='F'?'hipSide':'gluteMed',hipEdge-4);
        const thigh=findOuter('itBand',thighEdge+4);
        if(hip&&thigh){
          candidates.replaceChildren(...[hip,thigh].map(hit=>node('button',name(hit.r),()=>selectHit(hit,null,true))));
          candidates.hidden=false;feedback(t('pick'));return;
        }
      }
    }
    const thighs=hits.filter(({r})=>r.thighSurface);
    const thighJoints=thighs.length?hits.filter(({r})=>r.id==='jHip'||r.id==='jKnee'):[];
    if(thighs.length===1&&!thighJoints.length){selectHit(thighs[0],p);return;}
    const shoulders=hits.filter(({r})=>r.shoulderSurface);
    const rib=hits.find(({r})=>r.lateralSurface);
    // A clear upper-arm hit remains an arm hit, even on the rib-side seam.
    if(rib&&!shoulders.length&&!hits.some(({r})=>r.id==='biceps')){
      selectHit(rib,p);
      return;
    }
    const torso=hits.filter(({r})=>r.torsoSurface);
    // On the shared upper-arm edge, preserve the existing arm surface.
    const upperArm=torso.length?hits.filter(({r})=>r.id==='biceps'||r.id==='triceps'):[];
    if(upperArm.length===1&&!shoulders.length){selectHit(upperArm[0],p);return;}

    const waistSeamTolerance=tapMatrix?1.1/Math.hypot(tapMatrix.a,tapMatrix.b):0;
    if(view==='B'&&p.y>594-waistSeamTolerance&&p.y<602+waistSeamTolerance&&Math.abs(p.x-1143)>=14){
      // This artwork has a real narrow gap between lower back and rear hip.
      // Read the matching column immediately above and below, not an unrelated
      // tall joint path that happens to overlap this otherwise blank strip.
      const side=p.x<1143?'L':'R';
      const waistIds=['backWaistSide','backWaistMiddle','erector'];
      const hipIds=['gluteMed','gluteMax','hipBackInner'];
      const at=(ids,y)=>{
        const pt=pointAt(p.x,y);
        if(!outline.isPointInFill(pt))return null;
        return pathList.find(hit=>hit.r.side===side&&ids.includes(hit.r.id)&&hit.shape.isPointInFill(pt));
      };
      const waist=at(waistIds,592),hip=at(hipIds,604);
      if(waist&&hip&&waistIds.indexOf(waist.r.id)===hipIds.indexOf(hip.r.id)){
        candidates.replaceChildren(...[waist,hip].map(hit=>node('button',name(hit.r),()=>selectHit(hit,null,true))));
        candidates.hidden=false;feedback(t('pick'));return;
      }
    }
    if(view==='B'&&tapMatrix&&p.y>=347&&p.y<=465){
      const side=p.x<1143?'L':'R';
      const inset=1.7/Math.hypot(tapMatrix.a,tapMatrix.b);
      const inside=(hit,pt)=>hit?.shape.isPointInFill(pt)&&outline.isPointInFill(pt);
      const match=id=>pathList.find(hit=>hit.r.side===side&&hit.r.id===id);
      const rhomboid=match('rhomboid'),gaohuang=match('gaohuang'),thoracic=match('jThoracic');
      const offer=(pair,spineLabel=false)=>{
        candidates.replaceChildren(...pair.map(hit=>node('button',
          spineLabel&&hit.r.id==='jThoracic'?t(hit.r.side)+(lang==='zh'?'脊椎旁（上背）':'upper back beside the spine'):name(hit.r),
          ()=>selectHit(hit,null,true))));
        candidates.hidden=false;feedback(t('pick'));
      };
      if(Math.abs(p.y-419)<=inset&&inside(rhomboid,pointAt(p.x,419-inset))
        &&inside(gaohuang,pointAt(p.x,419+inset))){
        offer([rhomboid,gaohuang]);return;
      }
      const distance=Math.abs(p.x-1143), surface=torso.find(hit=>hit===rhomboid||hit===gaohuang);
      if(surface&&distance>=10&&distance<=18&&inside(thoracic,p)){
        offer([surface,thoracic],true);return;
      }
    }
    const spine=torso.length?hits.filter(({r,shape})=>{
      if(r.id==='jThoracic')return Math.abs(p.x-1143)<=18;
      if(r.id==='jLumbar'){
        const b=shape.getBBox(), cx=b.x+b.width/2, cy=b.y+b.height/2;
        // Offer a choice in the inner core of each lower-back marker. Keep
        // the upper lumbar flank as a direct surface tap on both sides.
        return Math.abs(p.x-1143)<=18||(Math.abs(p.x-cx)<=b.width*.25&&p.y>=cy-2&&p.y<=cy+b.height*.22);
      }
      if(r.id!=='jSI')return false;
      const b=shape.getBBox(),x=(p.x-b.x-b.width/2)/(b.width/2),y=(p.y-b.y-b.height/2)/(b.height/2);
      return x*x+y*y<=.65*.65;
    }):[];
    if(spine.length===1&&spine[0].r.id!=='jSI'&&Math.abs(p.x-1143)<12){selectHit(spine[0],p);return;}
    if(torso.length===1&&!shoulders.length&&!thighs.length&&!spine.length){selectHit(torso[0],p);return;}

    const outerShoulderId=view==='F'?'deltoid':'rearDelt';
    const shoulderSeamHit=shoulders.find(({r})=>r.id===outerShoulderId||r.id==='jShoulder');
    if(tapMatrix&&shoulderSeamHit){
      const {r}=shoulderSeamHit;
      const other=pathList.find(candidate=>candidate.r.shoulderSurface&&candidate.r.side===r.side
        &&candidate.r.id===(r.id==='jShoulder'?outerShoulderId:'jShoulder'));
      if(other){
        // Only let the existing adjacent shoulder region compete, and only
        // within 1.5 screen px of its real rendered boundary.
        const radius=1.5/Math.hypot(tapMatrix.a,tapMatrix.b);
        const reaches=other.shape.isPointInFill(p)||Array.from({length:16},(_,i)=>{
          const angle=i*Math.PI/8,pt=pointAt(p.x+radius*Math.cos(angle),p.y+radius*Math.sin(angle));
          return outline.isPointInFill(pt)&&other.shape.isPointInFill(pt);
        }).some(Boolean);
        if(reaches){
          const options=[shoulderSeamHit,other].sort((a,b)=>Number(b.r.id==='jShoulder')-Number(a.r.id==='jShoulder'));
          candidates.replaceChildren(...options.map(hit=>node('button',name(hit.r),()=>selectHit(hit,null,true))));
          candidates.hidden=false;feedback(t('pick'));return;
        }
      }
    }
    if(shoulders.length===1&&!torso.length){selectHit(shoulders[0],p);return;}
    const surfaceHit=hits.find(({r})=>r.surface);
    const directLimb=hits.find(({r})=>railHitIds.has(r.id));
    // Surface labels remain direct, except at the forearm joint transitions.
    // Those overlaps need a choice before either the wrist/elbow or forearm is marked.
    const armSurface=surfaceHit&&['forearmF','forearmE'].includes(surfaceHit.r.id);
    const sharedJoints=armSurface?hits.filter(({r})=>r.id==='jWrist'||r.id==='jElbow'):[];
    const direct=torso.length?[...torso,...shoulders,...thighs,...spine]:shoulders.length?shoulders:thighs.length?[...thighs,...thighJoints]:surfaceHit?[surfaceHit,...sharedJoints]:hits;
    const matrix=svg.getScreenCTM(), near=[];
    const unit=matrix?1/Math.hypot(matrix.a,matrix.b):0;
    const isForearm=({r})=>r.id==='forearmF'||r.id==='forearmE';
    const isArmJoint=({r})=>armJointIds.has(r.id);
    if(matrix&&direct.length===1&&(isForearm(direct[0])||isArmJoint(direct[0]))){
      const hit=direct[0], other=isForearm(hit)?isArmJoint:isForearm;
      const counterparts=pathList.filter(candidate=>other(candidate)&&candidate.r.side===hit.r.side);
      const m=matrix.inverse();
      // WebKit may round the reported touch coordinates to integer CSS pixels.
      // Keep both choices only when a nearby point truly belongs to both shapes.
      const d=Math.SQRT1_2;
      const directions=[[0,-1],[0,1],[-1,0],[1,0],[-d,-d],[d,-d],[-d,d],[d,d]];
      for(const candidate of counterparts){
        for(const [dx,dy] of directions){
          const pt=pointAt(p.x+dx*m.a+dy*m.c,p.y+dx*m.b+dy*m.d);
          if(outline.isPointInFill(pt)&&hit.shape.isPointInFill(pt)&&candidate.shape.isPointInFill(pt)){
            near.push({hit:candidate,pt});break;
          }
        }
      }
    }
    if(!near.length&&directLimb&&direct.length===1&&direct[0]===directLimb&&unit&&[-4,4].every(dx=>{
      const point=pointAt(p.x+dx*unit,p.y);
      return directLimb.shape.isPointInFill(point)&&outline.isPointInFill(point);
    })){selectHit(directLimb,p);return;}
    if(unit){
      const eligible=pathList.filter(({r,shape})=>{
        const box=shape.getBBox();
        return railHitIds.has(r.id)&&!direct.some(a=>key(a.r)===key(r))&&!near.some(a=>key(a.hit.r)===key(r))&&p.y>=box.y&&p.y<=box.y+box.height;
      });
      for(const direction of [-1,1]){
        for(let distance=1;distance<=4;distance++){
          const pt=pointAt(p.x+direction*distance*unit,p.y);
          const matches=eligible.filter(({shape})=>outline.isPointInFill(pt)&&shape.isPointInFill(pt));
          if(!matches.length)continue;
          for(const hit of matches)if(!near.some(e=>key(e.hit.r)===key(hit.r)))near.push({hit,pt});
          break;
        }
      }
    }
    if(near.length===1&&!direct.length){selectHit(near[0].hit,near[0].pt);return;}
    if(!near.length&&direct.length===1){selectHit(direct[0],p);return;}
    const options=[...direct.map(hit=>({hit,pt:p})),...near];
    // Blank skin should respond, but not silently pick a different body part.
    // Begin with the nearest visible candidates and don't jump an air gap.
    if(!options.length&&unit){
      const directions=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
      const reach=p.y<338?16:12;
      for(let px=2;px<=reach;px+=2){
        for(const [dx,dy] of directions){
          const x=dx*px*unit,y=dy*px*unit,pt=pointAt(p.x+x,p.y+y);
          if(![.35,.7,1].every(f=>outline.isPointInFill(pointAt(p.x+f*x,p.y+f*y))))continue;
          for(const hit of pathList){
            if((hit.r.id==='head'&&p.y>headBottom[view])||options.some(x=>key(x.hit.r)===key(hit.r))||!hit.shape.isPointInFill(pt)||!selectionAt(hit,pt))continue;
            options.push({hit,pt});
            if(options.length>=3)break;
          }
          if(options.length>=3)break;
        }
        if(options.length)break;
      }
    }
    if(options.length===1){selectHit(options[0].hit,options[0].pt);return;}
    if(options.length){
      candidates.replaceChildren(...options.map(({hit,pt})=>{
        const possible=selectionAt(hit,pt);
        return node('button',name(possible||hit.r),()=>selectHit(hit,pt,true));
      }));
      candidates.hidden=false;feedback(t('pick'));
    }else feedback(t('insideGap'));
  });
  $('picker').addEventListener('change',event=>{
    if(mode!=='area')return;
    const match=pathList.find(({r})=>key(r)===event.target.value);
    if(match){selectHit(match,null);event.target.value='';}
  });
  function sync(){
    if(!options.prefix)document.documentElement.lang=lang==='zh'?'zh-Hant':'en';
    for(const id of ['eyebrow','title','limit'])$(id).textContent=t(id);
    $('language').textContent=lang==='zh'?'EN':'中文';
    $('alternative').querySelector('summary').textContent=t('alternate');
    $('alternative').hidden=mode!=='area';$('picker-label').textContent=t('picker');
    $('more').hidden=mode==='draw';$('more').querySelector('summary').textContent=t('more');
    $('back-to-tap').hidden=mode!=='draw';$('views').setAttribute('aria-label',t('directions'));$('tip').textContent=t('tip');
    for(const b of root.querySelectorAll('button[data-mode],button[data-view]')){
      const value=b.dataset.mode||b.dataset.view;
      b.textContent=t(value);b.setAttribute('aria-pressed',String(value===(b.dataset.mode?mode:view)));
    }
    feedback(mode==='draw'?t('brush'):'');renderMap();if(mode==='area')say('');
  }
  for(const b of root.querySelectorAll('button[data-mode],button[data-view]')) b.addEventListener('click',()=>{
    if(zoom?.part!=='upper')zoom=null;
    zoomOpen=false;
    if(options.onDraw&&b.dataset.mode==='draw'){options.onDraw();return;}
    if(b.dataset.view)options.onView?.(b.dataset.view);
    if(b.dataset.mode){mode=b.dataset.mode;$('more').open=false;$('alternative').open=false;}else view=b.dataset.view;
    gesture=null;sync();
    if(b.dataset.mode)(mode==='draw'?$('back-to-tap'):$('views').querySelector('[aria-pressed="true"]')).focus();
  });
  $('candidates').addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();$('candidates').hidden=true;feedback();$('map-zoom').focus();}});
  $('map-zoom').addEventListener('click',()=>{
    gesture=null;$('candidates').hidden=true;feedback();
    if(zoom){zoom=null;zoomOpen=false;say(zoomNames[lang].close);}
    else zoomOpen=!zoomOpen;
    syncMapZoom();
  });
  $('views').parentElement.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||(!zoomOpen&&!zoom))return;
    if(event.target!==$('map-zoom')&&!$('zoom-options').contains(event.target))return;
    event.preventDefault();zoom=null;zoomOpen=false;syncMapZoom();$('map-zoom').focus();
  });
  $('language').addEventListener('click',()=>{lang=lang==='zh'?'en':'zh';sync();});
  sync();
  return Object.freeze({
    update(state){
      gesture=null;lang=state.lang;view=state.view;selected.clear();
      recordedSelections=state.selections.map(item=>({...item.region,mark:item.mark,severity:item.severity,width:item.width,strokeId:item.id}));
      for(const item of recordedSelections)selected.set(selectionKey(item),item);
      sync();
    },
    serialize(r){
      const a=options.art?.(r.view)||window.FREEHAND_ART.get(r.view),path=make('path',{d:r.mark||'M'+(r.labelPoint||[a.box[0]+a.box[2]/2,140]).join(' ')});
      const len=path.getTotalLength(),count=Math.max(1,Math.ceil(len/2));
      const points=Array.from({length:count+1},(_,i)=>{const p=path.getPointAtLength(len*i/count);return [(p.x-a.box[0])/a.box[2],(p.y-a.box[1])/a.box[3]];});
      return {area:{key:selectionKey(r),label:[name(r,'zh'),name(r,'en')]},points,width:8/a.box[2]};
    },
    region(area){const [view,side,id,zone,lane]=area.key.split(':');return {view,side,id,storedLabel:area.label,...(zone!=='whole'?{zone}:{}),...(lane?{lane}:{})};}
  });
}
window.AREA_TAP=Object.freeze({mount});
if(document.getElementById('map'))mount();
})();
