/* Site preference is independent of soreness records and backups. */
(function(){
 'use strict';
 const key='bodymap.ui.theme';
 function read(){try{return localStorage.getItem(key)==='dark'?'dark':'light';}catch{return 'light';}}
 function apply(value,save=false){const theme=value==='dark'?'dark':'light';document.documentElement.dataset.theme=theme;if(save)try{localStorage.setItem(key,theme);}catch{}document.dispatchEvent(new Event('themechange'));}
 window.SORENESS_THEME=Object.freeze({apply,current:()=>document.documentElement.dataset.theme||'light'});
 apply(read());
 window.addEventListener('storage',e=>{if(e.key===key)apply(read());});
})();
