'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const L=require('../assets/logic.js'),D=require('../assets/book-details.js');
const root=path.resolve(__dirname,'..');
const books=JSON.parse(fs.readFileSync(path.join(root,'data/library.json'),'utf8')).books;
assert.ok(books.length>=68,'Existing 68 records must be preserved');
let a=L.sanitizeBook({title:'Satranç',author:'Stefan Zweig',status:'reading',notes:'İlk satır\nİkinci satır',description:'Baskı özetini yazdım.'});
assert.equal(a.description,'Baskı özetini yazdım.');assert.equal(a.status,'reading');
assert.equal(L.parseCSV(L.toCSV([a]))[0].description,'Baskı özetini yazdım.');
assert.equal(L.sanitizeBook({title:'Eski kayıt',author:'A'}).description,'');
assert.equal(D.localSynopsis(books.find(b=>b.title==='Satranç')).includes('satranç'),true);
assert.equal(D.localSynopsis(books.find(b=>b.title==='Böğürtlen Mucizesi')),'','Unknown plot must not be invented');
assert.equal(D.plainText('<p>Sevgi &amp; nefret<br><script>alert(1)</script></p>'),'Sevgi & nefret\nalert(1)');
assert.equal(D.matchCatalog({title:'Satranç',author:'Stefan Zweig'},'Satranç',['Stefan Zweig'])>=.9,true);
assert.equal(D.matchCatalog({title:'Satranç',author:'Stefan Zweig'},'Satranç',['Agatha Christie']),-1);
assert.equal(D.matchCatalog({title:'Rüyalardan Öte Kâbuslar Kadar II',author:'Can Dikmenli'},'Rüyalardan Öte Kâbuslar Kadar I',['Can Dikmenli']),-1);
const oldFetch=global.fetch;
const response=o=>new Response(JSON.stringify(o),{status:200,headers:{'Content-Type':'application/json'}});
(async()=>{
 global.fetch=async(url)=>{
  if(url.includes('googleapis.com'))return response({items:[
   {volumeInfo:{title:'Böğürtlen Mucizesi',authors:['Yanlış Yazar'],description:'Yanlış kişiye ait kitap konusu uzun ve farklıdır.'}},
   {volumeInfo:{title:'Böğürtlen Mucizesi',authors:['Büşra Bucukar'],description:'<p>Bu bir test konusudur ve doğru kitapla eşleştirilmiştir.</p>',infoLink:'https://books.google.com/books?id=test'}}
  ]});
  throw new Error('No fallback needed');
 };
 const item=await D.findSynopsis({title:'Böğürtlen Mucizesi',author:'Büşra Bucukar'});
 assert.equal(item.source,'Google Books');assert.equal(item.text,'Bu bir test konusudur ve doğru kitapla eşleştirilmiştir.');
 let count=0;global.fetch=async(url)=>{count++;
   if(url.includes('googleapis.com'))return response({items:[]});
   if(url.includes('search.json'))return response({docs:[{key:'/works/OL123W',title:'Örnek Kitap',author_name:['Doğru Yazar']}]});
   if(url.includes('/works/OL123W.json'))return response({description:{value:'Örnek kitap gerçek konusunun bilgilendirici uzun bir açıklaması burada yer alır.'}});
   throw Error('Unexpected URL '+url);
 };
 const other=await D.findSynopsis({title:'Örnek Kitap',author:'Doğru Yazar'});assert.equal(other.source,'Open Library');assert.equal(count,3);
 global.fetch=async(url)=>url.includes('googleapis.com')?response({items:[{volumeInfo:{title:'Örnek Kitap',authors:['Yanlış Yazar'],description:'Bu kitapla ilişkisi olmayan ayrıntılı bir açıklama metni.'}}]}):response({docs:[]});
 assert.equal(await D.findSynopsis({title:'Örnek Kitap',author:'Doğru Yazar'}),null,'Unmatched books never get synopsis');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),app=fs.readFileSync(path.join(root,'assets/app.js'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
 for(const id of ['detailsDialog','detailStatus','detailNotes','detailDescription','detailEditBtn','descriptionField','detailSaveDescription','descriptionFetchBtn'])assert.ok(html.includes(`id="${id}"`),'missing '+id);
 assert.ok(/<button type="button" class="book-cover cover-trigger" data-detail=/.test(app));
 assert.ok(app.includes("q('#detailNotes').textContent="),'Notes must be rendered as plain text');
 assert.ok(app.includes('showDetailsSynopsis(book.description'),'Admin saved synopsis should take precedence');
 assert.ok(app.includes('(!token && !L.isOwned(book))'),'Guests cannot inspect non-public wishlists');
 assert.ok(app.includes('if(!requireAdmin())return;'),'Write actions require admin');
 assert.ok(sw.includes('taisoft-kitapligim-v2-6-1-20261209'));assert.ok(sw.includes('./assets/book-details.js'));
 console.log('V2.3 PASS: detail panel, public status/notes, local synopsis, catalog matching, Open Library and Google Books, CSV, admin-only edit, offline cache.');
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>{global.fetch=oldFetch});
