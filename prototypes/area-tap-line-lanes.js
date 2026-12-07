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
  const samples = [];
  let seed = x;
  for (let i=-2;i<=2;i++) {
    const yy = y+i*length/4;
    const sec = crossSection(yy,seed,inside,110);
    if(!sec) return null; // Tiny targets/edges are handled by a short local mark.
    seed=sec.lo+(sec.hi-sec.lo)*[.20,.50,.80][lane];
    if(!inside(seed,yy)) return null;
    samples.push([Number(seed.toFixed(1)),Number(yy.toFixed(1))]);
  }
  return {side,samples};
}
window.areaTapLineLane=Object.freeze({mark});
})();
