/* GitHub-native publishing adapter; no server, client secret, cookie or local token storage. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.TaiGitHub = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DATA_PATH = 'data/library.json';
  function config(input={}, locationObject=(typeof location==='object'?location:{})) {
    const host=String(locationObject.hostname||'').toLowerCase();
    const path=String(locationObject.pathname||'/').split('/').filter(Boolean);
    const pages=host.endsWith('.github.io');
    const guessedOwner=pages?host.slice(0,-'.github.io'.length):'';
    const guessedRepo=pages?(path[0]||`${guessedOwner}.github.io`):'';
    const owner=String(input.owner||guessedOwner).trim();
    const repo=String(input.repo||guessedRepo).trim();
    const branch=String(input.branch||'main').trim();
    const adminGithubUsername=String(input.adminGithubUsername||owner).trim();
    for (const part of [owner,repo,branch,adminGithubUsername]) {
      if (part && !/^[a-zA-Z0-9_.\/-]+$/.test(part)) throw new Error('GitHub yapılandırması geçersiz.');
    }
    if (!owner || !repo || !adminGithubUsername || !branch) return null;
    if (branch.includes('..')||branch.startsWith('/')||branch.endsWith('/'))throw Error('Dal adı geçersiz');
    return {owner,repo,branch,adminGithubUsername};
  }
  function apiUrl(cfg,path=DATA_PATH){return `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;}
  function apiHeaders(token){return {'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(token?{'Authorization':`Bearer ${token}`}:{})};}
  async function checked(response){
    if(response.ok)return response;
    let message='';try{const p=await response.json();message=p.message||'';}catch(e){}
    const descriptions={401:'Anahtar geçersiz veya süresi dolmuş.',403:'Bu işlem için GitHub erişim izni bulunmuyor.',404:'Depo veya dosya bulunamadı. Ayarları kontrol edin.',409:'Veri başka bir işlemde değişti. Kitaplığı yenileyip tekrar deneyin.',422:'Gönderilen veri geçersiz veya güncel değil.',429:'GitHub API sınırına ulaşıldı.'};
    const error=new Error((descriptions[response.status]||`GitHub isteği başarısız (${response.status}).`)+(message?' '+message:''));
    error.status=response.status;throw error;
  }
  function encode64utf8(value){
    const bytes=new TextEncoder().encode(value);
    let s=''; for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(s);
  }
  function decode64utf8(value){const text=atob(String(value||'').replace(/\s/g,''));const bytes=Uint8Array.from(text,ch=>ch.charCodeAt(0));return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
  async function load(cfg,{token='',signal}={}){
    // Public readers fetch the GitHub Pages JSON, avoiding unauthenticated API rate limits.
    // Admins always fetch GitHub API because a file SHA is required to commit changes.
    if (!token && typeof location==='object' && /^https?:$/.test(location.protocol)) {
      try {
        const res=await fetch('./data/library.json',{cache:'no-store',signal});
        if(res.ok){
          const file=await res.json();const books=Array.isArray(file)?file:file.books;
          if(!Array.isArray(books))throw Error('Yayımlanan kitaplık dosyası geçersiz.');
          return {books,sha:null,updatedAt:file.updatedAt||null};
        }
      }catch(e){/* GitHub API fallback below (including local development). */}
    }
    const res=await checked(await fetch(`${apiUrl(cfg)}?ref=${encodeURIComponent(cfg.branch)}&ts=${Date.now()}`,{headers:apiHeaders(token),cache:'no-store',signal}));
    const json=await res.json();if(!json.sha||typeof json.content!=='string')throw Error('GitHub veri dosyası okunamadı.');
    const file=JSON.parse(decode64utf8(json.content));const books=Array.isArray(file)?file:file.books;
    if(!Array.isArray(books))throw Error('Kitaplık JSON biçimi geçersiz.');
    return {books,sha:json.sha,updatedAt:file.updatedAt||null};
  }
  async function login(cfg,token){
    const t=String(token||'').trim();if(!t)throw Error('GitHub Fine-grained token gereklidir.');
    const userRes=await checked(await fetch('https://api.github.com/user',{headers:apiHeaders(t),cache:'no-store'}));
    const user=await userRes.json();
    if(String(user.login||'').toLowerCase()!==cfg.adminGithubUsername.toLowerCase()){const e=Error('Bu GitHub hesabı yönetici olarak tanımlanmamış.');e.code='ADMIN_UNAUTHORIZED';throw e;}
    // Authenticated access to exact configured repo; server enforces contents:write on PUT.
    const repoRes=await checked(await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`,{headers:apiHeaders(t),cache:'no-store'}));
    const repo=await repoRes.json();
    if (!repo.permissions || !repo.permissions.push){const e=Error('GitHub hesabınızın bu depoya yazma yetkisi bulunmuyor.');e.code='ADMIN_UNAUTHORIZED';throw e;}
    const snapshot=await load(cfg,{token:t});
    return {user:{login:user.login,avatar_url:user.avatar_url},snapshot};
  }
  async function put(cfg,token,path,content,sha=null,commitMessage='Kitaplık güncellendi'){
    const body={message:commitMessage,content,branch:cfg.branch}; if(sha)body.sha=sha;
    const res=await checked(await fetch(apiUrl(cfg,path),{method:'PUT',headers:{...apiHeaders(token),'Content-Type':'application/json'},body:JSON.stringify(body)}));
    const data=await res.json();return data.content?.sha||null;
  }
  async function save(cfg,token,books,expectedSha){
    if(!expectedSha)throw Error('GitHub dosyasının sürüm bilgisi eksik. Yeniden giriş yapın.');
    // Refuse a stale overwrite instead of silently discarding another device's edits.
    const current=await load(cfg,{token});
    if(current.sha!==expectedSha) {const err=new Error('Kitaplık başka cihazda veya GitHub üzerinden değiştirildi. Önce GitHub’dan yenileyin.');err.status=409;throw err;}
    const content=encode64utf8(JSON.stringify({version:2,updatedAt:new Date().toISOString(),books},null,2)+'\n');
    const sha=await put(cfg,token,DATA_PATH,content,current.sha,'Tai_Soft: kitaplık verilerini güncelle');
    if(!sha)throw Error('GitHub değişikliği teyit edilemedi. Kitaplığı yenileyin.');
    return sha;
  }
  async function uploadCover(cfg,token,bookId,bytes,extension='webp'){
    const cleanId=String(bookId||'').replace(/[^a-zA-Z0-9-]/g,'').slice(0,90);
    if(!cleanId||!(bytes instanceof Uint8Array)||bytes.length>240000)throw Error('Kapak yükleme verisi geçersiz veya çok büyük.');
    const ext=['webp','png','jpg'].includes(extension)?extension:'webp';
    const path=`assets/covers/custom/${cleanId}-${Date.now()}.${ext}`;
    let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
    await put(cfg,token,path,btoa(binary),null,'Tai_Soft: kitap kapağı ekle');
    return path;
  }
  return {config,apiUrl,encode64utf8,decode64utf8,login,load,save,uploadCover,DATA_PATH};
});
