const assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE_PATH);const {pathToFileURL}=require('node:url');
const url=pathToFileURL(process.argv[2]).href;
(async()=>{for(const engine of [chromium,webkit]){
 const b=await engine.launch();try{for(const [width,height] of [[320,640],[390,844],[412,915]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true});const out={engine:engine.name(),width,height,pairs:[]};
  const map=p.locator('#map');
  const tap=async(x,y)=>{const point=await map.evaluate((el,xy)=>{const q=new DOMPoint(...xy).matrixTransform(el.getScreenCTM());return [q.x,q.y];},[x,y]);await p.touchscreen.tap(...point);return point;};
  const visible=async el=>el.evaluate(n=>{const b=n.getBoundingClientRect(),v=window.visualViewport, bottom=v?v.offsetTop+v.height:innerHeight;return !n.hidden&&b.height>1&&b.width>1&&b.top>=0&&b.bottom<=bottom;});
  for(const [label,x,y] of [['shoulder',184,338.6],['knee',268,1061]]){
   await p.goto(url);const before=await p.evaluate(()=>scrollY);const point=await tap(x,y);
   const list=p.locator('#candidates'), options=list.locator('button');
   out.pairs.push({label,n:await options.count(),visible:await visible(list),points:await options.evaluateAll(ns=>ns.map(n=>{const b=n.getBoundingClientRect();return Math.round(b.bottom)})),point:point.map(Math.round),shift:(await p.evaluate(()=>scrollY))-before});
  }
  await p.goto(url);await tap(320,389);await tap(320,139);
  out.head={marks:await map.locator('.selected-mark').count(),details:await p.locator('#selected details').evaluate(el=>el.open),
   headChipVisible:await p.locator('#selected button').filter({hasText:'頭部'}).isVisible(),
   status:await p.locator('#status').evaluate(n=>({text:n.textContent,css:n.className,w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})),
   notice:await p.locator('#head-notice').count()?await visible(p.locator('#head-notice')):false};
  assert(out.pairs.every(q=>q.n===2&&q.visible&&q.shift===0));
  assert.equal(out.head.marks,1);assert.equal(out.head.headChipVisible,false);
  assert(out.head.notice);assert.equal(await p.locator('#head-notice').textContent(),'已選：頭部');
  await tap(320,139);assert(!(await p.locator('#head-notice').isVisible()));
  await p.goto(url);
  await p.addStyleTag({content:'body{font-size:200%} button,select{font-size:1em}.muted{font-size:.875em}'});
  const beforeLarge=await p.evaluate(()=>scrollY);await tap(184,338.6);
  out.larger={candidateVisible:await visible(p.locator('#candidates')),
   bottom:await p.locator('#candidates').evaluate(n=>Math.round(n.getBoundingClientRect().bottom)),
   view:await p.evaluate(()=>innerHeight)};
  assert(out.larger.candidateVisible,JSON.stringify(out.larger));
  assert.equal(await p.evaluate(()=>scrollY),beforeLarge);
  const enlargedButtons=p.locator('#candidates button');
  assert.equal(await enlargedButtons.count(),2);
  assert(await enlargedButtons.evaluateAll(ns=>ns.every(n=>{const b=n.getBoundingClientRect();const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return b.height>=44&&(hit===n||n.contains(hit));})));
  await enlargedButtons.last().tap();
  assert.equal(await map.locator('.selected-mark').getAttribute('data-mark'),'F:R:deltoid:whole');
  assert(!(await p.locator('#candidates').isVisible()));
  console.log(JSON.stringify(out));await p.close();

 }}finally{await b.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
