/* Tai_Soft Kitaplığım — test edilebilir saf iş kuralları */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.TaiLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const STATES = ['owned', 'reading', 'finished', 'loaned', 'wishlist'];
  function norm(v) {
    return String(v == null ? '' : v)
      .toLocaleLowerCase('tr-TR').replace(/ı/g, 'i')
      .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/æ/g, 'ae').replace(/œ/g, 'oe')
      .replace(/\b(i{1,3}|iv|v|vi|vii|viii|ix|x)\b/g, m => ({i:'1',ii:'2',iii:'3',iv:'4',v:'5',vi:'6',vii:'7',viii:'8',ix:'9',x:'10'}[m] || m))
      .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  }
  function cleanISBN(v) { return String(v || '').replace(/[^0-9Xx]/g, '').toUpperCase(); }
  function validISBN(v) {
    const isbn = cleanISBN(v);
    if (isbn.length === 10) {
      let sum = 0;
      for (let i = 0; i < 10; i++) {
        const ch = isbn[i]; const n = ch === 'X' && i === 9 ? 10 : Number(ch);
        if (!Number.isInteger(n) || (ch === 'X' && i !== 9)) return false;
        sum += (10 - i) * n;
      }
      return sum % 11 === 0;
    }
    if (isbn.length === 13 && /^\d+$/.test(isbn)) {
      const sum = isbn.split('').reduce((s, ch, i) => s + Number(ch) * (i % 2 ? 3 : 1), 0);
      return sum % 10 === 0;
    }
    return false;
  }
  function distance(a,b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = Array.from({length:b.length+1},(_,i)=>i);
    for (let i=1; i<=a.length; i++) {
      const curr=[i];
      for(let j=1;j<=b.length;j++) curr[j]=Math.min(curr[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
      prev=curr;
    }
    return prev[b.length];
  }
  function titleSimilarity(a,b) {
    const x=norm(a),y=norm(b);
    if (!x || !y) return 0;
    if (x===y) return 1;
    const edit=1-distance(x,y)/Math.max(x.length,y.length);
    const sx=new Set(x.split(' ')), sy=new Set(y.split(' '));
    const intersection=[...sx].filter(z=>sy.has(z)).length;
    const dice=2*intersection/(sx.size+sy.size);
    return Math.max(edit, 0.45*edit+0.55*dice);
  }
  function isOwned(book) { return book.status !== 'wishlist'; }
  function matchBooks(books, query, author='', excludeId='') {
    const q=String(query||'').trim(), au=norm(author);
    if (!q) return [];
    const isbn=cleanISBN(q); const isbnQuery = (isbn.length===10 || isbn.length===13) && /^[\dX]+$/.test(isbn);
    const list=[];
    for(const b of books || []) {
      if(b.id===excludeId) continue;
      const a=norm(b.author);
      const bookIsbn=cleanISBN(b.isbn);
      // Doğru ISBN tam eşleşmesi, eksik/hatalı yazar metadatasından daha güçlüdür.
      if(au && a && titleSimilarity(au,a)<0.75 && !(isbnQuery && bookIsbn && isbn===bookIsbn)) continue;
      let match='',score=0;
      if(isbnQuery && bookIsbn && isbn===bookIsbn) {match='isbn';score=1;}
      else if(!isbnQuery) {
        const qTitle=norm(q), title=norm(b.title);
        if(qTitle===title) {match='exact';score=1;}
        else if(b.volume && (norm(`${b.title} ${b.volume}`)===qTitle || (b.series && norm(`${b.series} ${b.volume}`)===qTitle))) {match='exact';score=1;}
        else {
          score=titleSimilarity(q,b.title);
          if(score>=.82) match='similar';
          else if(b.series && qTitle.length>=4 && (qTitle===norm(b.series) || norm(b.series)===qTitle.replace(/\s+\d+$/,''))) {match='series';score=.72;}
          else if(qTitle.length>=7 && title.startsWith(qTitle+' ')) {match='series';score=.68;}
        }
      }
      if(match) list.push({book:b,match,score});
    }
    const order={isbn:0,exact:1,similar:2,series:3};
    return list.sort((a,b)=>order[a.match]-order[b.match] || Number(isOwned(b.book))-Number(isOwned(a.book)) || b.score-a.score).slice(0,10);
  }
  function uniqueId(){
    if (typeof crypto!=='undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'b-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,11);
  }
  function sanitizeBook(raw) {
    if(!raw || typeof raw!=='object') return null;
    const title=String(raw.title||'').trim().slice(0,240);
    if(!title) return null;
    const status=STATES.includes(raw.status) ? raw.status : 'owned';
    const result={
      id:String(raw.id||uniqueId()).slice(0,110), title, author:String(raw.author||'').trim().slice(0,180),
      isbn:cleanISBN(raw.isbn), series:String(raw.series||'').trim().slice(0,160),
      volume:String(raw.volume||'').trim().slice(0,16), status,
      copies:Math.min(999,Math.max(1,parseInt(raw.copies,10)||1)),
      format:['basılı','e-kitap','sesli'].includes(raw.format)?raw.format:'basılı',
      shelf:String(raw.shelf||'').trim().slice(0,120),
      notes:String(raw.notes||'').trim().slice(0,2000),
      description:String(raw.description||'').trim().slice(0,3000),
      favorite: raw.favorite===true || raw.favorite===1 || ['true','1','evet','yes'].includes(String(raw.favorite??'').trim().toLowerCase()),
      publisher:String(raw.publisher||'').trim().slice(0,180),
      addedAt: /^\d{4}-\d\d-\d\d/.test(String(raw.addedAt||''))?String(raw.addedAt):new Date().toISOString(),
      source:raw.source==='gorsel'?'gorsel':'manual',needsReview:Boolean(raw.needsReview)
    };
    if(/^assets\/covers\/seed-\d{3}\.webp$/.test(String(raw.cover||'')) || /^assets\/covers\/custom\/[a-zA-Z0-9-]{1,130}\.(?:webp|jpg|png)$/.test(String(raw.cover||''))) result.cover=raw.cover;
    return result;
  }
  function parseCSV(src) {
    const text=String(src||'').replace(/^\uFEFF/,'');
    const headerLine=text.split(/\r?\n/,1)[0]||'';
    const delimiter=(headerLine.match(/;/g)||[]).length>(headerLine.match(/,/g)||[]).length?';':',';
    let rows=[],row=[],cell='',quoted=false;
    for(let i=0;i<text.length;i++) {
      const ch=text[i];
      if(ch==='"') { if(quoted && text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted; }
      else if(ch===delimiter && !quoted){row.push(cell);cell='';}
      else if((ch==='\n'||ch==='\r') && !quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x!==''))rows.push(row);row=[];cell='';}
      else cell+=ch;
    }
    if(quoted) throw new Error('CSV içinde kapanmamış tırnak var.');
    row.push(cell);if(row.some(x=>x!==''))rows.push(row);
    if(!rows.length)return [];
    const keys=rows.shift().map(s=>s.trim());
    if(!keys.includes('title')) throw new Error('CSV başlık satırında "title" alanı bulunamadı.');
    return rows.map(r=>Object.fromEntries(keys.map((k,i)=>[k,r[i]||''])));
  }
  function csvCell(s){const v=String(s??'');return /[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
  const CSV_FIELDS=['title','author','isbn','series','volume','status','copies','format','shelf','publisher','notes','description','favorite'];
  function toCSV(books){return '\uFEFF'+[CSV_FIELDS.join(';'),...(books||[]).map(b=>CSV_FIELDS.map(k=>csvCell(b[k])).join(';'))].join('\r\n');}
  function mergeBooks(existing, incoming) {
    const result=[...existing];let added=0, skipped=0;
    for(const item of incoming){
      const b=sanitizeBook(item);if(!b){skipped++;continue;}
      const dupe=result.some(x=>x.id===b.id || (b.isbn && x.isbn && b.isbn===x.isbn) || (norm(x.title)===norm(b.title) && norm(x.author)===norm(b.author) && norm(x.volume)===norm(b.volume)));
      if(dupe)skipped++;else{result.push(b);added++;}
    }
    return {books:result,added,skipped};
  }
  return {norm,cleanISBN,validISBN,titleSimilarity,isOwned,matchBooks,uniqueId,sanitizeBook,parseCSV,toCSV,mergeBooks};
});
