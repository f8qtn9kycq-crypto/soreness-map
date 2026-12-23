/* Reference-waist display reconstruction v1, for reference-feet-v2 only.
 * Geometry source: #41 user-approved comparison; coordinates remain canonical.
 * The original SVG path/pose and all persisted records are NOT modified.
 */
(function(root){
'use strict';
const profiles=Object.freeze({
 F:{axis:320,knots:[[540,1,90,137],[550,.996,90,142],[560,.968,94,147],[580,.915,108,160],[610,.89,122,183],[650,.90,134,215],[680,.913,139,229],[720,.925,141,239],[750,.932,139,253],[780,.944,136,255],[810,.97,132,255],[840,.989,127,255],[850,1,125,255]]},
 // Sample the smoothed *visible contour width*, not the noisy raster width ratios.
 // The taper and shoulder/limb boundaries are the original design values.
 B:{axis:1143,knots:[
  [450,1,92,108],[460,0.988,92,111],[480,0.95,91,118],[500,0.935,90,126],
  [505,0.938286,90,127.25],[510,0.944617,90,128.5],[515,0.953229,90,129.75],[520,0.963224,90,131],
  [525,0.977929,90,132.5],[530,0.999288,90,134],[535,1.024362,90,135.5],[540,1.050061,90,137],
  [545,1.077296,90.75,139.75],[550,1.103478,91.5,142.5],[555,1.117912,92.25,145.25],[560,1.112849,93,148],
  [565,1.091144,96.75,151.25],[570,1.070708,100.5,154.5],[575,1.053987,104.25,157.75],[580,1.038933,108,161],
  [585,1.025179,110.5,164.5],[590,1.012919,113,168],[595,1.001962,115.333333,172],[600,0.992119,117.666667,176],
  [605,0.98311,120,180],[610,0.974848,122.333333,184],[615,0.967671,124.666667,188],[620,0.961967,127,192],
  [625,0.957717,128.166667,196],[630,0.954586,129.333333,200],[635,0.952412,130.5,204],[640,0.950989,131.666667,208],
  [645,0.950265,132.833333,212],[650,0.95,134,216],[680,0.951,139,229],[720,0.948,141,239],
  [750,0.951,139,254],[780,0.963,137,255],[810,0.977,133,255],[840,0.99,129,255],
  [850,1,126,255]
 ]}
});
function profile(view,pose){return pose==='reference-feet-v2'?profiles[view]||null:null;}
function smooth(knots,y,col) {
 const i=knots.findIndex(k=>k[0]>=y);
 if(i<=0)return knots[i<0?knots.length-1:0][col];
 const a=knots[i-1],b=knots[i],t=(y-a[0])/(b[0]-a[0]);
 if(col!==1)return a[col]+t*(b[col]-a[col]);
 // Shape-preserving cubic Hermite: no oscillation beyond adjacent design values.
 const slope=(u,v)=>(v[col]-u[col])/(v[0]-u[0]);
 const d=slope(a,b),p=i>1?slope(knots[i-2],a):0,n=i+1<knots.length?slope(b,knots[i+1]):0;
 const m=(u,v)=>u*v>0?2*u*v/(u+v):0,h=b[0]-a[0],m0=m(p,d),m1=m(d,n);
 return (2*t**3-3*t**2+1)*a[col]+(t**3-2*t**2+t)*h*m0+(-2*t**3+3*t**2)*b[col]+(t**3-t**2)*h*m1;
}
function forward(p,x,y) {
 if(!p||y<=p.knots[0][0]||y>=p.knots.at(-1)[0])return [x,y];
 const dx=x-p.axis,a=Math.abs(dx),inner=smooth(p.knots,y,2),outer=smooth(p.knots,y,3);
 if(a>=outer)return [x,y];
 const u=Math.max(0,(a-inner)/(outer-inner)),w=1-u*u*(3-2*u);
 return [x+dx*(smooth(p.knots,y,1)-1)*w,y];
}
function inverse(p,x,y) {
 if(!p||y<=p.knots[0][0]||y>=p.knots.at(-1)[0])return [x,y];
 const outer=smooth(p.knots,y,3);
 if(Math.abs(x-p.axis)>=outer)return [x,y];
 let lo=p.axis-outer,hi=p.axis+outer;
 for(let i=0;i<42;i++){const mid=(lo+hi)/2;if(forward(p,mid,y)[0]<x)lo=mid;else hi=mid;}
 return [(lo+hi)/2,y];
}
const limits=Object.freeze({pathVertices:4096,pathProbes:16384,vertices:24000,probes:96000,bytes:4*1024*1024});
const budget=()=>({vertices:0,probes:0,bytes:0});
const add=(shared,k,n)=>{if(shared[k]+n>limits[k])return false;shared[k]+=n;return true;};
const near=(p,pts)=>p&&Math.max(...pts.map(q=>q[1]))>p.knots[0][0]&&Math.min(...pts.map(q=>q[1]))<p.knots.at(-1)[0]&&Math.max(...pts.map(q=>q[0]))>p.axis-255&&Math.min(...pts.map(q=>q[0]))<p.axis+255;
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const fmt=n=>Number(n.toFixed(5));
const pair=p=>p.map(fmt).join(' ');
function pointsPath(p,pts,shared=budget()){
 shared=shared||budget();
 if(!pts.length)return '';
 if(!p)return pts.length===1?'M'+pts[0]+'l.01 0':'M'+pts.map(q=>q.join(' ')).join('L');
 if(!pts.some((q,i)=>near(p,i?[pts[i-1],q]:[q]))){
  const d=pts.length===1?'M'+pts[0]+'l.01 0':'M'+pts.map(q=>q.join(' ')).join('L');
  return pts.length<=limits.pathVertices&&add(shared,'vertices',pts.length)&&add(shared,'bytes',d.length*2+512)?d:null;
 }
 const output=[];let probes=0;
 function probe(q){if(++probes>limits.pathProbes||!add(shared,'probes',1))throw Error('waist display budget');return forward(p,...q);}
 function emit(q){if(output.length>=limits.pathVertices||!add(shared,'vertices',1))throw Error('waist display budget');output.push(q);}
 function split(a,b,fa,fb,depth=0){
  if(!near(p,[a,b])){emit(fb);return;}
  const m=lerp(a,b,.5),q1=probe(lerp(a,b,.25)),fm=probe(m),q3=probe(lerp(a,b,.75));
  if(distance(a,b)<=12&&Math.max(distance(q1,lerp(fa,fb,.25)),distance(fm,lerp(fa,fb,.5)),distance(q3,lerp(fa,fb,.75)))<=.12){emit(fb);return;}
  if(depth>=16)throw Error('waist display precision');
  split(a,m,fa,fm,depth+1);split(m,b,fm,fb,depth+1);
 }
 try{let prev=probe(pts[0]);emit(prev);for(let i=1;i<pts.length;i++){const next=probe(pts[i]);split(pts[i-1],pts[i],prev,next);prev=next;}
 const d=output.length===1?'M'+pair(output[0])+'l.01 0':'M'+output.map(pair).join('L');
 if(!add(shared,'bytes',d.length*2+512))return null;return d;
 }catch{return null;}
}
// Parse the source path without changing its original stored bytes. Only curves
// crossing the active torso strip are tessellated; untouched segments retain
// their Bézier controls rather than redrawing the head, limbs or feet.
function outline(p,source){
 if(!p)return source;
 const tokens=source.match(/[A-Za-z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g);
 // Exponent tokens are captured as part of the number (the number begins first).
 let k=0,cmd='',at=[0,0],start=[0,0],out=[],vertices=0;
 const take=()=>{const n=Number(tokens[k++]);if(!Number.isFinite(n))throw Error('waist path parse');return n;};
 const world=(x,y,rel)=>rel?[at[0]+x,at[1]+y]:[x,y];
 const to=(pts,t)=>{let q=pts;while(q.length>1)q=q.slice(0,-1).map((a,i)=>lerp(a,q[i+1],t));return q[0];};
 function pieces(pts,depth=0){
  if(++vertices>8192||depth>18)throw Error('waist outline budget');
  const f=pts.map(q=>forward(p,...q)),a=f[0],b=f.at(-1);
  const q1=forward(p,...to(pts,.25)),m=forward(p,...to(pts,.5)),q3=forward(p,...to(pts,.75));
  if(distance(pts[0],pts.at(-1))<=6&&Math.max(distance(q1,lerp(a,b,.25)),distance(m,lerp(a,b,.5)),distance(q3,lerp(a,b,.75)))<=.08){out.push('L'+pair(b));return;}
  const levels=[pts];while(levels.at(-1).length>1){const q=levels.at(-1);levels.push(q.slice(0,-1).map((a,i)=>lerp(a,q[i+1],.5)));}
  pieces(levels.map(q=>q[0]),depth+1);pieces(levels.map(q=>q.at(-1)).reverse(),depth+1);
 }
 while(k<tokens.length){
  if(/^[A-Za-z]$/.test(tokens[k]))cmd=tokens[k++];
  const rel=cmd===cmd.toLowerCase(),upper=cmd.toUpperCase();
  if(upper==='Z'){if(near(p,[at,start]))pieces([at,start]);out.push('Z');at=start;cmd='';continue;}
  if(upper==='M'){at=world(take(),take(),rel);start=at;out.push('M'+pair(forward(p,...at)));cmd=rel?'l':'L';continue;}
  let pts=[at],kind=upper;
  if(upper==='C'||upper==='Q'){for(let i=0;i<(upper==='C'?3:2);i++)pts.push(world(take(),take(),rel));}
  else if(upper==='L'){pts.push(world(take(),take(),rel));}
  else if(upper==='H'){pts.push([rel?at[0]+take():take(),at[1]]);kind='L';}
  else if(upper==='V'){pts.push([at[0],rel?at[1]+take():take()]);kind='L';}
  else throw Error('Unsupported waist outline command '+cmd);
  if(near(p,pts))pieces(pts);else out.push(kind+pts.slice(1).map(pair).join(' '));
  at=pts.at(-1);
 }
 return out.join(' ');
}
const api=Object.freeze({profile,forward,inverse,pointsPath,outline,budget,limits});
if(typeof module==='object'&&module.exports)module.exports=api;
if(root)root.REFERENCE_WAIST=api;
})(typeof window==='object'?window:null);
