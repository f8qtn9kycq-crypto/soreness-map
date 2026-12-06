(() => {
  'use strict';
  const $=id=>document.getElementById(id), svg=$('map'), NS='http://www.w3.org/2000/svg';
  const map=window.FEMALE_MAP, regions=new Map(window.detailedLocations.regions.map(r=>[r.id,r]));
  const labels={
    zh:{eyebrow:'互動預覽 · 不會儲存',title:'點選痠痛部位',area:'點選部位',draw:'手繪',F:'正面',B:'背面',tip:'點一下人體，即可選取整塊。',brush:'用手指畫出範圍；不會儲存。',outside:'這裡沒有可選部位。',pick:'這裡有重疊部位，請選一個。',picker:'選擇部位',alternate:'也可用部位清單',map:'人體示意',removed:'已取消',removeLabel:'移除',drawn:'已標出手繪範圍。',clear:'清除手繪',limit:'此圖只記錄感覺的位置，不辨識肌肉傷病，也不會讀取或儲存任何紀錄。',R:'右',L:'左',traps:'肩上方',adductors:'大腿內側',itBand:'大腿外側',inner:'胸內側（靠胸骨）',outer:'胸外側（靠手臂）'},
    en:{eyebrow:'Interactive preview · nothing is saved',title:'Select a sore area',area:'Tap an area',draw:'Draw',F:'Front',B:'Back',tip:'Tap once to select an entire area.',brush:'Draw a range with one finger. Nothing is saved.',outside:'No selectable area here.',pick:'These areas overlap. Pick one.',picker:'Choose an area',alternate:'Choose from a list',map:'body diagram',removed:'Removed',removeLabel:'Remove',drawn:'Drawing marked.',clear:'Clear drawing',limit:'This diagram logs where you feel discomfort. It does not identify an injury, and no records are read or saved.',R:'Right ',L:'Left ',traps:'upper shoulder',adductors:'inner thigh',itBand:'outer thigh',inner:'inner chest (near sternum)',outer:'outer chest (near arm)'}
  };
  let lang='zh', view='F', mode='area', pathList=[], drawingLayer, outline, gesture=null;
  const selected=new Map(), strokes={F:[],B:[]};
  const t=k=>labels[lang][k];
  const name=r=>t(r.side)+(t(r.zone||r.id)||regions.get(r.id)?.[lang]||r.id);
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
  function repaintSelection(){
    for(const {r,shape} of pathList) shape.setAttribute('aria-selected',String(selected.has(key(r))));
    $('selected').replaceChildren(...[...selected.values()].map(r=>{
      const item=node('button',name(r)+(r.view!==view?' · '+t(r.view):'')+' ×',()=>{
        selected.delete(key(r));repaintSelection();say(t('removed')+'：'+name(r));
      });
      item.setAttribute('aria-label',t('removeLabel')+'：'+name(r));
      return item;
    }));
    if(strokes[view].length) $('selected').append(node('button',t('clear'),()=>{strokes[view]=[];renderMap();say(t('brush'));}));
  }
  function toggle(r) {
    const id=key(r);
    if(selected.has(id)){ selected.delete(id);say(t('removed')+'：'+name(r)); }
    else { selected.set(id,r);say(name(r)); }
    $('candidates').hidden=true;
    repaintSelection();
  }
  function renderMap(){
    const art=window.FREEHAND_ART.get(view);
    svg.setAttribute('viewBox',art.box.join(' '));
    svg.setAttribute('aria-label',t(view)+' '+t('map'));
    svg.dataset.mode=mode;svg.replaceChildren();pathList=[];
    const defs=make('defs'), bodyClip=make('clipPath',{id:'body-clip'});
    bodyClip.append(make('path',{d:art.outline}));defs.append(bodyClip);svg.append(defs);
    outline=make('path',{d:art.outline,fill:'#efc3a5',stroke:'#72594c','stroke-width':3});
    svg.append(outline);
    const areas=make('g',{'clip-path':'url(#body-clip)',class:'on-body'});svg.append(areas);
    const replacedThigh=new Set(['quads','adductors','itBand']);
    const regionShapes=map.locations.filter(r=>r.view===view&&!r.id.startsWith('j')&&(view!=='F'||!replacedThigh.has(r.id)));
    // Broader thigh surface targets in the demo only: use two non-overlapping
    // bands clipped to the stock silhouette. These are not muscle boundaries.
    if(view==='F')for(const side of ['R','L']){
      const x=v=>side==='R'?v:640-v;
      regionShapes.push(
        {view,side,id:'itBand',path:`M${x(161)} 724H${x(251)}L${x(267)} 940H${x(174)}Z`},
        {view,side,id:'adductors',path:`M${x(251)} 724H${x(319)}L${x(306)} 940H${x(267)}Z`}
      );
    }
    for (const r of regionShapes) {
      const draft=make('path',{d:r.path});areas.append(draft);
      const bounds=draft.getBBox();draft.remove();
      for (const zone of r.id==='chest'?['inner','outer']:[null]){
        const spec={...r,zone};
        let cut=null;
        const shape=make('path',{d:r.path,class:'selection','data-zone':key(spec)});
        if(zone){
          const innerIsRight=r.side==='R';
          const rightHalf=zone==='inner'?innerIsRight:!innerIsRight;
          const mid=bounds.x+bounds.width/2;
          cut=mid;
          const clipId='part-'+pathList.length, cp=make('clipPath',{id:clipId});
          cp.append(make('rect',{x:rightHalf?mid:bounds.x-2,y:bounds.y-2,width:bounds.width/2+2,height:bounds.height+4}));
          defs.append(cp);shape.setAttribute('clip-path','url(#'+clipId+')');
          spec.rightHalf=rightHalf;
        }
        areas.append(shape); pathList.push({r:spec,shape,cut});
      }
    }
    const decoration=make('g',{class:'on-body'});
    decoration.innerHTML=art.decoration;
    svg.append(decoration);
    drawingLayer=make('g',{'clip-path':'url(#body-clip)',class:'on-body'});
    svg.append(drawingLayer);
    repaintStrokes();repaintSelection();
    $('picker').replaceChildren(new Option(t('picker'),''), ...pathList.map(({r})=>new Option(name(r),key(r))));
    $('candidates').hidden=true;
  }
  function repaintStrokes(){
    const lines=[...strokes[view], ...(gesture?.points ? [gesture.points]:[])];
    drawingLayer.replaceChildren(...lines.map(points=>make('path',{
      d:points.length===1?`M ${points[0].x} ${points[0].y} l .1 0`:points.map((p,i)=>`${i?'L':'M'} ${p.x} ${p.y}`).join(' '),
      class:'draw-stroke'
    })));
  }
  function point(event){
    const m=svg.getScreenCTM();if(!m)return null;
    return new DOMPoint(event.clientX,event.clientY).matrixTransform(m.inverse());
  }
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
    if(Math.hypot(event.clientX-previous.x,event.clientY-previous.y)>10)return;
    const p=point(event);if(!p)return;
    const candidates=$('candidates');candidates.hidden=true;
    const hits=outline.isPointInFill(p)?pathList.filter(({r,shape,cut})=>shape.isPointInFill(p)&&(cut===null || (r.rightHalf?p.x>=cut:p.x<cut))):[];
    if(hits.length===1)toggle(hits[0].r);
    else if(hits.length>1){candidates.replaceChildren(...hits.map(({r})=>node('button',name(r),()=>toggle(r))));candidates.hidden=false;say(t('pick'));}
    else say(t('outside'));
  });
  $('picker').addEventListener('change',event=>{
    if(mode!=='area')return;
    const match=pathList.find(({r})=>key(r)===event.target.value);
    if(match){toggle(match.r);event.target.value='';}
  });
  function sync(){
    document.documentElement.lang=lang==='zh'?'zh-Hant':'en';
    for(const id of ['eyebrow','title','limit'])$(id).textContent=t(id);
    $('language').textContent=lang==='zh'?'EN':'中文';
    $('alternative').querySelector('summary').textContent=t('alternate');
    $('alternative').hidden=mode!=='area';$('picker-label').textContent=t('picker');
    for(const b of document.querySelectorAll('button[data-mode],button[data-view]')){
      const value=b.dataset.mode||b.dataset.view;
      b.textContent=t(value);b.setAttribute('aria-pressed',String(value===(b.dataset.mode?mode:view)));
    }
    renderMap();say(t(mode==='area'?'tip':'brush'));
  }
  for(const b of document.querySelectorAll('button[data-mode],button[data-view]')) b.addEventListener('click',()=>{
    if(b.dataset.mode) mode=b.dataset.mode;else view=b.dataset.view;
    gesture=null;sync();
  });
  $('language').addEventListener('click',()=>{lang=lang==='zh'?'en':'zh';sync();});
  sync();
})();
