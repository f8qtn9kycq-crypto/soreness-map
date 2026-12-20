'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),vm=require('node:vm');
const c={};c.window=c;vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../assets/female-map.js'),'utf8'),c);const m=c.FEMALE_MAP;
const digest=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('頭髮／五官裝飾不改 #22 正背輪廓、92 熱區、放大框及 viewBox',()=>{
 const expected={outlineF:'2d93328cff085c7653773a6a1945cd25474c2e0ce7c5d047de7e52d212ca41e6',outlineB:'687428f9f540730bcae5927dc4178a19cd51391deda93832dc17a298c6ebc8d1',locations:'88ef370a92eb177702f842cf0d68de6bd1f390d2722f42789632d3d102922d3b',zooms:'dfc50383bc44b4669804cdef65894ed8442469341f17ec65184585d3500a9444',boxes:'02327d57331222bd5a8ca999dab70d42bc33b9726ac88cf09a4c2b9a332c91f9'};
 for(const [key,value] of Object.entries({outlineF:m.views.F.outline,outlineB:m.views.B.outline,locations:m.locations,zooms:m.zooms,boxes:Object.values(m.views).map(v=>v.viewBox)}))assert.equal(digest(value),expected[key],key);
 assert.equal(m.views.F.face.length,2);assert.equal(m.views.B.face.length,0);assert(m.views.B.rearHair.length<8);assert.equal(m.views.F.feet.length,2);assert.equal(m.views.B.feet.length,2);
});
