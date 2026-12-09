'use strict';
const assert=require('node:assert/strict');
const fs=require('fs');const path=require('path');
const O=require('../assets/cover-ocr.js'),L=require('../assets/logic.js');
const base=path.join(__dirname,'..');
const books=JSON.parse(fs.readFileSync(path.join(base,'data/library.json'),'utf8')).books;
const tsv=[
  'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
  '5\t1\t1\t1\t1\t1\t15\t100\t120\t20\t91\tGONCA',
  '5\t1\t1\t1\t1\t2\t150\t100\t90\t20\t92\tÇAKIR',
  '5\t1\t2\t1\t1\t1\t30\t430\t150\t90\t94\tEV',
  '5\t1\t2\t1\t1\t2\t195\t430\t480\t90\t93\tARKADAŞIM'
].join('\n');
const rows=O.parseTSV(tsv);assert.equal(rows.length,2);assert.equal(rows[0].text,'GONCA ÇAKIR');
assert.equal(rows[1].text,'EV ARKADAŞIM');assert.ok(rows[1].height>rows[0].height);
const guessed=O.chooseText({text:'GONCA ÇAKIR\nEV ARKADAŞIM',lines:rows,layout:true},books,L);
assert.equal(guessed.author,'Gonca Çakır');assert.equal(guessed.title,'Ev Arkadaşım');
assert.equal(guessed.seriesAmbiguous,true,'Ambiguous series without volume must not guess an edition');
const numbered=O.chooseText('KIZIL KARDELEN 2\nŞEYMA DEMİR',books,L);
assert.equal(numbered.title,'Kızıl Kardelen – Güneşin Âşık Olduğu Kız');assert.equal(numbered.author,'Şeyma Demir');
const withVolume=O.chooseText('RÜYALARDAN ÖTE\nKÂBUSLAR KADAR\nII\nCAN DİKMENLİ',books,L);
assert.match(withVolume.title,/II$/);assert.equal(withVolume.author,'Can Dikmenli');
const withoutVolume=O.chooseText('RÜYALARDAN ÖTE\nKÂBUSLAR KADAR\nCAN DİKMENLİ',books,L);
assert.equal(withoutVolume.title,'Rüyalardan Öte Kâbuslar Kadar');assert.equal(withoutVolume.seriesAmbiguous,true);
const unknown=O.chooseText('UFUKTA SEVDA\nAYŞE ÇALIŞKAN',books,L);
assert.equal(unknown.title,'UFUKTA SEVDA');assert.equal(unknown.author,'AYŞE ÇALIŞKAN');
const noAuthor=O.chooseText('BİR ÖZEL KİTAP',[],L);assert.equal(noAuthor.author,'');
const previousFetch=global.fetch;
function response(data){return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}})}
(async()=>{
  global.fetch=async(url)=>String(url).includes('openlibrary')?
    response({docs:[{title:'Ufukta Sevda',author_name:['Ayşe Çalışkan'],publisher:['Bir Yayın']}]}) :
    response({items:[{volumeInfo:{title:'Ufukta Sevda',authors:['Ayşe Çalışkan'],publisher:'Bir Yayın'}}]});
  const lookup=await O.searchCatalog('UFUKTA SEVDA\nAYŞE ÇALIŞKAN',books,L);
  assert.equal(lookup?.title,'Ufukta Sevda');assert.equal(lookup?.author,'Ayşe Çalışkan');
  assert.equal(lookup?.confidence,'catalog-verified');
  global.fetch=async()=>response({docs:[{title:'Ufukta Sevda',author_name:['Hiç Yazılmayan İsim']}],items:[]});
  const mismatch=await O.searchCatalog('UFUKTA SEVDA\nAYŞE ÇALIŞKAN',books,L);
  assert.notEqual(mismatch?.author,'Hiç Yazılmayan İsim','Do not invent a catalog author contradicted by OCR');
  global.fetch=previousFetch;
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const app=fs.readFileSync(path.join(base,'assets/app.js'),'utf8');
  const sw=fs.readFileSync(path.join(base,'sw.js'),'utf8');
  assert.match(html,/id="authorField" name="author" required/);
  assert.match(app,/const result=await OCR\.recognize\(file/);
  assert.match(app,/const guess=OCR\.chooseText\(result,books,L\)/);
  assert.match(app,/if\(!raw\.author\)/);
  assert.match(app,/const previousAutoFields=\{\.\.\.autoFields\}/);
  assert.match(sw,/taisoft-kitapligim-v2-6-1-20261209/);
  console.log('V2.2 PASS: TSV layout, title/author extraction, series ambiguity, remote catalog verification, no invented author, required fields, PWA cache.');
})().catch(e=>{global.fetch=previousFetch;console.error(e);process.exit(1);});
