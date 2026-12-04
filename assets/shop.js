/* Tai_Soft Kitaplığım v2.4 — pure, testable shopping helpers; no checkout / scraping. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.TaiShop=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const STORES=Object.freeze([
    Object.freeze({id:'kitapyurdu',name:'Kitapyurdu',domain:'kitapyurdu.com',icon:'📚',tagline:'Kitap ve yayınevi araması'}),
    Object.freeze({id:'bkm',name:'BKM Kitap',domain:'bkmkitap.com',icon:'📖',tagline:'Kitap ve baskı seçenekleri'}),
    Object.freeze({id:'dr',name:'D&R',domain:'dr.com.tr',icon:'📗',tagline:'Basılı ve dijital kitaplar'}),
    Object.freeze({id:'idefix',name:'idefix',domain:'idefix.com',icon:'📘',tagline:'Kitap ve satıcı seçenekleri'}),
    Object.freeze({id:'amazon',name:'Amazon Türkiye',domain:'amazon.com.tr',icon:'🛒',tagline:'Amazon kitap kategorisi'})
  ]);
  const s=v=>String(v??'').trim();
  function bookQuery({title='',author='',isbn=''}={}){
    // An ISBN is the most specific edition search when it was checked by the user.
    const n=s(isbn).replace(/[^0-9Xx]/g,'').toUpperCase();
    if(n && /^(?:[0-9]{13}|[0-9]{9}[0-9X])$/.test(n))return n;
    return [s(title),s(author)].filter(Boolean).join(' ').slice(0,450);
  }
  function storeURL(id,book){
    const shop=STORES.find(x=>x.id===id);
    if(!shop)throw Error('Bilinmeyen kitap satış sitesi');
    const term=bookQuery(book);
    if(!term)throw Error('Önce kitap adı, yazar veya ISBN girin.');
    if(id==='amazon')return `https://www.amazon.com.tr/s?k=${encodeURIComponent(term)}&i=stripbooks`;
    // Stores have changed their internal search routes repeatedly; scoped web search
    // remains a useful and explicit way to find the relevant storefront listings.
    return `https://www.google.com/search?q=${encodeURIComponent('site:'+shop.domain+' '+term)}`;
  }
  function compare(books,book,logic){
    const b=book||{};const title=s(b.title),author=s(b.author),isbn=logic.cleanISBN(b.isbn);
    if(!title && !author && !isbn)return {kind:'empty',matches:[],owned:null};
    const matches=[];
    for(const item of books||[]){
      if(!item || item.status==='wishlist' && !s(item.title))continue;
      const thisISBN=logic.cleanISBN(item.isbn);
      const sameISBN=Boolean(isbn&&thisISBN&&isbn===thisISBN);
      const sameTitle=Boolean(title&&logic.norm(title)===logic.norm(item.title));
      const sameAuthor=Boolean(author&&item.author&&logic.norm(author)===logic.norm(item.author));
      const similarAuthor=Boolean(author&&item.author&&logic.titleSimilarity(author,item.author)>.89);
      const authorKnown=Boolean(author&&item.author);
      const verified=sameISBN || (sameTitle&&authorKnown&&(sameAuthor||similarAuthor));
      const maybe=sameTitle || (title.length>=5&&logic.titleSimilarity(title,item.title)>=.84 && (!authorKnown||sameAuthor||similarAuthor));
      if(verified||maybe)matches.push({book:item,exact:verified,isbn:sameISBN});
    }
    matches.sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(logic.isOwned(b.book))-Number(logic.isOwned(a.book)));
    const owned=matches.find(m=>m.exact&&logic.isOwned(m.book))||null;
    const ownedPossible=matches.find(m=>logic.isOwned(m.book))||null;
    const wishlist=matches.find(m=>m.exact&&!logic.isOwned(m.book))||null;
    const kind=owned?'owned':ownedPossible?'similar':wishlist?'wishlist':matches.length?'similar':'clear';
    return {kind,matches:matches.slice(0,5),owned};
  }
  return {STORES,bookQuery,storeURL,compare};
});
