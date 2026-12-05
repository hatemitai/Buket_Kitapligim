/* Tai_Soft Kitaplığım: tab-scoped admin session, validated against GitHub after reload.
 * WARNING: sessionStorage is readable by JavaScript running on this origin. Use a
 * restricted, short-lived fine-grained GitHub token, never a GitHub password.
 */
(function (root, factory) {
  const api=factory();
  if(typeof module==='object' && module.exports)module.exports=api;
  root.TaiAdminSession=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const PREFIX='taisoft:admin-session:v2:';
  const MAX_AGE_MS=12*60*60*1000;
  function storageKey(cfg){
    if(!cfg || !cfg.owner || !cfg.repo || !cfg.branch || !cfg.adminGithubUsername)return '';
    return PREFIX+encodeURIComponent([cfg.owner,cfg.repo,cfg.branch,cfg.adminGithubUsername].map(x=>String(x).toLowerCase()).join('|'));
  }
  function getStorage(storage){
    if(storage!==undefined)return storage;
    try{return typeof sessionStorage==='object'?sessionStorage:null;}catch(_){return null;}
  }
  function clear(cfg,storage){
    const key=storageKey(cfg),s=getStorage(storage);if(!key||!s)return false;
    try{s.removeItem(key);return true;}catch(_){return false;}
  }
  function save(cfg,token,storage,now=Date.now()){
    const key=storageKey(cfg),s=getStorage(storage),t=String(token||'').trim();
    if(!key||!s||!t||t.length>1024)return false;
    try{s.setItem(key,JSON.stringify({v:1,token:t,since:now}));return true;}catch(_){return false;}
  }
  function load(cfg,storage,now=Date.now()){
    const key=storageKey(cfg),s=getStorage(storage);if(!key||!s)return null;
    let raw;
    try{raw=s.getItem(key);}catch(_){return null;}
    if(!raw)return null;
    try{
      const record=JSON.parse(raw);
      if(record?.v!==1 || typeof record.token!=='string' || !record.token.trim() || record.token.length>1024 ||
        !Number.isFinite(record.since) || record.since>now+60000 || now-record.since>=MAX_AGE_MS){
        clear(cfg,s);return null;
      }
      return {token:record.token,since:record.since};
    }catch(_){clear(cfg,s);return null;}
  }
  return {storageKey,load,save,clear,MAX_AGE_MS};
});
