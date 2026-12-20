'use strict';
// Wait for the product's asynchronous writes before asserting persisted state.
module.exports=page=>page.waitForFunction(()=>!document.body.dataset.persisting&&!document.body.dataset.recordWrite);
