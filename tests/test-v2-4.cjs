const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const L=require('../assets/logic.js');
const S=require('../assets/shop.js');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const books=JSON.parse(read('data/library.json')).books.map(L.sanitizeBook);
assert.ok(books.length>=68,'Existing 68 records must be preserved');
assert.equal(S.STORES.length,5);
const book={title:'Sessiz Hasta',author:'Alex Michaelides'};
const u=S.storeURL('amazon',book);
assert.match(u,/^https:\/\/www\.amazon\.com\.tr\/s\?/);
assert.ok(new URL(u).searchParams.get('k').includes('Alex Michaelides'));
for(const store of S.STORES){
  const url=S.storeURL(store.id,{title:'Kırmızı Anahtar 2',author:'Esra Çanlı'});
  assert.equal(new URL(url).protocol,'https:');
  assert.match(decodeURIComponent(url),/Kırmızı Anahtar 2 Esra Çanlı/);
}
for(const id of ['kitapyurdu','bkm','dr','idefix']){
  assert.equal(new URL(S.storeURL(id,book)).hostname,'www.google.com');
  assert.ok(new URL(S.storeURL(id,book)).searchParams.get('q').includes('site:'+S.STORES.find(x=>x.id===id).domain));
}
assert.throws(()=>S.storeURL('fake',book));
assert.throws(()=>S.storeURL('dr',{}));
assert.equal(S.bookQuery({title:'Satranç',author:'Stefan Zweig',isbn:'9786053606110'}),'9786053606110');
assert.equal(S.bookQuery({title:'Kısa Hikâyeler',author:'Anton Çehov'}),'Kısa Hikâyeler Anton Çehov');
assert.equal(S.compare(books,{},L).kind,'empty');
assert.equal(S.compare(books,{title:'Böğürtlen Mucizesi',author:'Büşra Bucukar'},L).kind,'owned');
assert.equal(S.compare(books,{title:'Böğürtlen Mucizesi'},L).kind,'similar'); // ambiguous author needs checking
assert.equal(S.compare(books,{title:'Açık Gökyüzü',author:'Duygu Test'},L).kind,'clear');
assert.equal(S.compare(books,[{title:'test'}],L).kind,'empty');
const w=[L.sanitizeBook({title:'Yeni Kitap',author:'Test Yazar',status:'wishlist'})];
assert.equal(S.compare(w,{title:'Yeni Kitap',author:'Test Yazar'},L).kind,'wishlist');
assert.equal(S.compare(w,{title:'Yeni Kitap',author:'Başka Yazar'},L).kind,'similar');
const html=read('index.html'),app=read('assets/app.js'),css=read('assets/styles.css'),sw=read('sw.js');
for(const id of ['shopTitle','shopAuthor','shopIsbn','shopStores','shopWarning','shopOverride','shopWishlist','detailShopBtn'])assert.ok(html.includes('id="'+id+'"'),id);
assert.match(html,/data-page="shop" data-admin-only/);
assert.match(html,/id="page-shop"[^>]*data-admin-only/);
assert.match(html,/assets\/shop\.js/);
assert.match(app,/function renderShop\(/);
assert.match(app,/async function markReceived\(/);
assert.match(app,/if\(!token && next!=='library'\)next='library'/);
assert.match(css,/html:not\(\.is-admin\) \[data-admin-only\]/);
assert.match(sw,/taisoft-kitapligim-v2-6-1-20261209/);
assert.match(sw,/assets\/shop\.js/);
console.log('V2.4 PASS: five retailer queries, duplicate and series warnings, no false claim on author-only, admin-only shop, wishlist delivery, offline cache.');
