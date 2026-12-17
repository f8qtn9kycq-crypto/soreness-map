(()=>{
'use strict';
// Derive strokes from the visible silhouette, never from anatomical tissue.
// inside receives a point in SVG user coordinates and tests the selected limb.
function crossSection(y, seed, inside, limit) {
  if (!inside(seed, y)) return null;
  let lo = seed, hi = seed;
  for (let i = 0; i < limit && inside(lo - 1, y); i++) lo--;
  for (let i = 0; i < limit && inside(hi + 1, y); i++) hi++;
  return hi - lo >= 12 ? {lo, hi} : null;
}
function mark({x,y,outerOnLeft,inside,length=52}) {
  const atTap = crossSection(y,x,inside,110);
  if (!atTap) return null;
  const fraction = (x-atTap.lo)/(atTap.hi-atTap.lo);
  const lane = fraction < 1/3 ? 0 : fraction > 2/3 ? 2 : 1;
  const side = lane===1?'center':(lane===0)===outerOnLeft?'outer':'inner';
  const center = sec => sec.lo+(sec.hi-sec.lo)*[.20,.50,.80][lane];
  const middle = center(atTap);
  // Start from the selected lane, then follow the limb in both directions.
  // A tap near an edge must not use the edge itself as the seed uphill.
  for (const span of [length,length/2,length/4]) {
    const samples = [[middle,y]];
    let valid = true;
    for (const direction of [-1,1]) {
      let seed = middle;
      for (let step=1;step<=2;step++) {
        const yy = y+direction*step*span/4;
        const sec = crossSection(yy,seed,inside,110);
        if(!sec){valid=false;break;}
        seed=center(sec);
        if(!inside(seed,yy)){valid=false;break;}
        const sample=[seed,yy];
        if(direction<0)samples.unshift(sample);else samples.push(sample);
      }
    }
    if(valid)return {side,samples};
  }
  // Keep the chosen lane at a tapered edge, without drawing outside it.
  return {side,samples:[[middle-.1,y],[middle+.1,y]]};
}
// Track an inset rail through the actual hit-shape and silhouette.
function trace({x,y,outerOnLeft,inside,height,preferSide}) {
  const origin=crossSection(y,x,inside,110);
  if(!origin)return null;
  const where=(x-origin.lo)/(origin.hi-origin.lo);
  const lane=preferSide==='center'?1:preferSide==='outer'?(outerOnLeft?0:2):preferSide==='inner'?(outerOnLeft?2:0):where<1/3?0:where>2/3?2:1;
  const side=lane===1?'center':(lane===0)===outerOnLeft?'outer':'inner';
  const rail=s=>s.lo+(s.hi-s.lo)*[.14,.50,.86][lane];
  const start=[rail(origin),y], points=[start], step=3;
  const target=Math.max(18,height*.70);
  let up=0,down=0;
  const active=[true,true];
  while(up+down<target && active.some(Boolean)){
    for(const [ix,direction] of [[0,-1],[1,1]]){
      if(!active[ix]||up+down>=target)continue;
      const previous=ix===0?points[0]:points.at(-1),yy=previous[1]+step*direction;
      let section=null;
      for(const dx of [0,-2,2,-4,4,-6,6,-8,8,-12,12]){
        section=crossSection(yy,previous[0]+dx,inside,110);
        if(section)break;
      }
      if(!section){active[ix]=false;continue;}
      const xx=rail(section),segment=Array.from({length:5},(_,i)=>[previous[0]+(xx-previous[0])*(i+1)/5,previous[1]+(yy-previous[1])*(i+1)/5]);
      if(!segment.every(xy=>inside(...xy))){active[ix]=false;continue;}
      if(ix===0){points.unshift([xx,yy]);up+=step;}else{points.push([xx,yy]);down+=step;}
    }
  }
  return up+down>=Math.min(target,height*.50)?{side,samples:points}:null;
}
window.areaTapLineLane=Object.freeze({mark,trace});
})();
