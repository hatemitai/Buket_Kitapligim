'use strict';
const assert = require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const G=require('../assets/github-store.js');
const L=require('../assets/logic.js');
const OCR=require('../assets/cover-ocr.js');
const seed=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/library.json'),'utf8'));
assert.ok(seed.books.length>=68, "User supplied catalogue must not lose the 68 existing records");
assert.equal(G.config({},{hostname:'alice.github.io',pathname:'/taisoft-kitapligim/'}).repo,'taisoft-kitapligim');
assert.equal(G.config({},{hostname:'alice.github.io',pathname:'/taisoft-kitapligim/'}).adminGithubUsername,'alice');
assert.equal(G.config({},{hostname:'localhost',pathname:'/'}),null);
assert.equal(G.decode64utf8(G.encode64utf8('Şükrü Erbaş — Kızıl Kardelen')),'Şükrü Erbaş — Kızıl Kardelen');
assert.deepEqual(OCR.detectSeries('Kırmızı Anahtar 2 – Zincirkıran'),{series:'Kırmızı Anahtar',volume:'2'});
assert.deepEqual(OCR.detectSeries('Satranç'),{series:'',volume:''});
assert.equal(OCR.chooseText('KIZIL KARDELEN 2\nŞEYMA DEMİR',seed.books,L).matchedId!==null,true);
assert.equal(OCR.chooseText('E2E YENİ ROMAN\nYAZAR ADI',seed.books,L).title,'E2E YENİ ROMAN');
const cfg=G.config({owner:'owner',repo:'repo',adminGithubUsername:'admin',branch:'main'});
const previousFetch=global.fetch;
const state={sha:'sha0',books:[seed.books[0]],writes:0};
const returnJSON=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
global.fetch=async(url,options={})=>{
  if(url==='https://api.github.com/user')return returnJSON({login:'admin'});
  if(url==='https://api.github.com/repos/owner/repo')return returnJSON({permissions:{push:true}});
  if(url.includes('/contents/data/library.json')){
    if(options.method==='PUT'){
      const payload=JSON.parse(options.body);
      if(payload.sha!==state.sha)return returnJSON({message:'Conflict'},409);
      state.books=JSON.parse(G.decode64utf8(payload.content)).books;state.sha='sha'+(++state.writes);
      return returnJSON({content:{sha:state.sha}});
    }
    return returnJSON({sha:state.sha,content:G.encode64utf8(JSON.stringify({books:state.books}))});
  }
  throw Error('Unexpected endpoint '+url);
};
(async()=>{
  const login=await G.login(cfg,'github_pat_fake');
  assert.equal(login.user.login,'admin');
  assert.equal(login.snapshot.sha,'sha0');
  const sha=await G.save(cfg,'github_pat_fake',state.books.concat([{...seed.books[1],id:'unique-new'}]),'sha0');
  assert.equal(sha,'sha1');assert.equal(state.books.length,2);
  await assert.rejects(()=>G.save(cfg,'github_pat_fake',state.books,'sha0'),e=>e.status===409);
  const unauthorized={...cfg,adminGithubUsername:'someone-else'};
  await assert.rejects(()=>G.login(unauthorized,'github_pat_fake'),/yönetici/);
  global.fetch=previousFetch;
  console.log('V2 tests passed: config inference, UTF-8, OCR series, authorization, GitHub save, concurrent edit conflict.');
})().catch(e=>{global.fetch=previousFetch;console.error(e);process.exit(1);});
