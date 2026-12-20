// Browser-test fixtures only. Production always uses its existing locked editor.
'use strict';
const active=process.env.REFERENCE_WRITER_QA==='1';
const pose=active?'reference-feet-v2':'reference-feet-v1';
async function apply(page,operations){
 return page.evaluate(({active,operations})=>{
  const d=window.FREEHAND_DATA;
  const store=d.createVersionedStore(localStorage,{allowV2Write:active});
  for(const [method,value] of operations){
   const r=store[method](value,store.load().writeSnapshot);
   if(!r.ok)throw Error('Synthetic setup failed: '+r.error);
  }
  return localStorage.getItem(d.VERSIONED_STORAGE_KEY);
 },{active,operations});
}
module.exports={active,pose,apply};
