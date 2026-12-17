const assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const {pathToFileURL}=require('node:url');
const site=process.argv[2]?pathToFileURL(process.argv[2]).href:(process.env.PROTOTYPE_URL||'http://127.0.0.1:8770/prototypes/area-tap.html');
const cases=[
 ['heel','achilles',[[1105,1281],[1105,1291],[1106,1300]]],
 ['calf','calf',[[1096,1168],[1096,1243],[1110,1252]]],
 ['ankle','jAnkle',[[1092,1323],[1090,1319],[1094,1326]]]
];
(async()=>{const score={};for(const e of [chromium,webkit]){
 const b=await e.launch();
 for(const [width,height] of [[320,640],[375,664],[390,844],[412,915]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:true});await p.goto(site);
  await p.locator('[data-view=B]').click();
  for(const side of ['L','R']) for(const [area,id,points] of cases)for(const [x,y] of points){
   const n=side==='L'?x:2286-x;const screen=await p.locator('#map').evaluate((g,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(g.getScreenCTM());return [q.x,q.y]},[n,y]);
   await p.touchscreen.tap(...screen);
   const sel=await p.locator('.selected-mark').evaluateAll(xs=>xs.map(x=>x.getAttribute('data-mark')));
   const choices=await p.locator('#candidates').isVisible();
   const q=(score[area]??={correct:0,choices:0,wrong:0,empty:0});
   const result=sel[0]?.startsWith(`B:${side}:${id}:whole`)?"correct":choices?"choices":sel.length?"wrong":"empty";
   q[result]++;
   if(!process.env.BASELINE_ONLY&&result!=="correct")console.log(e.name(),width,side,area,n,y,result,sel);
   if(sel.length) await p.locator('#selected button.remove').click();
  }
  await p.close();
 }
 await b.close();
}console.log(JSON.stringify(score));if(!process.env.BASELINE_ONLY){assert.equal(score.heel.correct,48);assert.equal(score.calf.correct,48);assert.equal(score.ankle.correct,48);}
})().catch(e=>{console.error(e);process.exit(1)})
