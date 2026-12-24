const test=require('node:test'),assert=require('node:assert/strict');
const w=require('../assets/reference-waist');
global.window=global;require('../assets/reference-pose-v2');
for(const view of ['F','B'])test(view+' waist display map is one-to-one and preserves protected coordinates',()=>{
 const p=w.profile(view,'reference-feet-v2');let min=1;
 for(let y=400;y<=900;y+=2)for(let x=p.axis-260;x<p.axis+260;x+=4){
  const a=w.forward(p,x,y),b=w.forward(p,x+.1,y);
  min=Math.min(min,(b[0]-a[0])/.1);
  assert(Math.abs(w.inverse(p,...a)[0]-x)<1e-6);
  assert.equal(a[1],y);
  if(y<=p.knots[0][0]||y>=850||Math.abs(x-p.axis)>=255)assert.deepEqual(a,[x,y]);
 }
 assert(min>.5);
 const old=REFERENCE_POSE_V2[view].outline,display=REFERENCE_POSE_V2[view].displayOutline;
 const updated=w.outline(p,display);
 assert.notEqual(updated,display);assert.equal(REFERENCE_POSE_V2[view].outline,old);
 assert.equal(w.outline(null,display),display);
 assert(w.profile(view,'reference-feet-v1')===null&&w.profile(view,'unknown')===null&&w.profile(view,'legacy')===null);
});
test('adversarial active-strip paths omit map-only rather than exceed bounded vertices/probes',()=>{
 const p=w.profile('F','reference-feet-v2'),budget=w.budget();
 const normal=Array.from({length:11},(_,i)=>[320+Math.sin(i)*30,520+i*35]);
 assert(w.pointsPath(p,normal,budget));assert(budget.vertices<4096&&budget.probes<16384);
 const stress=Array.from({length:2000},(_,i)=>[i%2?200:440,i%2?850:540]);
 assert.equal(w.pointsPath(p,stress,budget),null);
 assert(budget.vertices<=w.limits.vertices&&budget.probes<=w.limits.probes&&budget.bytes<=w.limits.bytes);
 for(let i=0;i<100;i++)w.pointsPath(p,stress,budget);
 assert(budget.vertices<=w.limits.vertices&&budget.probes<=w.limits.probes&&budget.bytes<=w.limits.bytes);
});
test('old poses preserve identity; no persisting of transformed samples',()=>{
 const raw=[[120,450],[320,600],[500,900]],before=JSON.stringify(raw);
 assert.equal(w.pointsPath(null,raw),'M120 450L320 600L500 900');
 w.pointsPath(w.profile('F','reference-feet-v2'),raw);
 assert(w.pointsPath(w.profile('F','reference-feet-v2'),[[280,300],[282,330]],null));
 assert.equal(JSON.stringify(raw),before);
});
