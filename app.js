'use strict';

// Tamamen yerel çalışan IndexedDB kitaplığı; isteğe bağlı Python/SQLite eşitlemesi.
const $ = s => document.querySelector(s);
const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const asText = x => String(x??'').trim();
const now = () => new Date().toISOString();
const norm = x => asText(x).toLocaleLowerCase('tr-TR').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[ıİ]/g,'i').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const isbnStr = x => asText(x).replace(/[^0-9Xx]/g,'').toUpperCase();
const htmlCover = b => {
  const path=asText(b.cover);
  return (path.startsWith('assets/covers/') || /^data:image\/jpeg;base64,[\w+/=]+$/.test(path))
    ? `<img src="${esc(path)}" alt="${esc(b.title)} kitap kapağı" loading="lazy">`
    : `<div class="cover-empty">${esc(b.title)}</div>`;
};
const labels={owned:'Kitaplığımda',reading:'Okuyorum',finished:'Okudum',lent:'Ödünçte',wishlist:'Alınacak'};
const ownStatuses=new Set(['owned','reading','finished','lent']);
const tagClass={owned:'green',reading:'blue',finished:'green',lent:'gold',wishlist:'red'};
const SITE_LIST=[
  {name:'Kitapyurdu',domain:'www.kitapyurdu.com',description:'Türkiye’de kitap seçkileri ve yayınevi katalogları.'},
  {name:'BKM Kitap',domain:'www.bkmkitap.com',description:'Kitap, edebiyat ve farklı yayınevlerinden seçenekler.'},
  {name:'D&R',domain:'www.dr.com.tr',description:'Kitapları mağazanın çevrimiçi kataloğunda bulun.'}
];
const S={page:'library',books:[],search:'',filter:'all',sort:'title',checkTitle:'',checkAuthor:'',checkIsbn:'',shopQuery:'',server:null,syncKey:localStorage.getItem('ts_sync_key')||'',syncState:'local',syncBusy:false,syncAgain:false,toastTimer:null,scanStream:null,scanFrame:0};

function toast(msg){const e=$('#toast');e.textContent=msg;e.classList.remove('hidden');clearTimeout(S.toastTimer);S.toastTimer=setTimeout(()=>e.classList.add('hidden'),4000)}
const DB_NAME='TaiSoftKitapligim_1';let dbHandle=null;
function openDB(){
 if(dbHandle) return dbHandle;
 dbHandle=new Promise((resolve,reject)=>{
   if(!window.indexedDB){reject(new Error('IndexedDB kullanılamıyor'));return}
   const req=indexedDB.open(DB_NAME,1);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('books'))req.result.createObjectStore('books',{keyPath:'id'})};
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('Veritabanı açılamadı'));
 });return dbHandle;
}
async function dbGetAll(){
 const db=await openDB();return new Promise((resolve,reject)=>{
   const tx=db.transaction('books','readonly'),r=tx.objectStore('books').getAll();
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
 });
}
async function dbPutMany(list){
 const db=await openDB();return new Promise((resolve,reject)=>{
   const tx=db.transaction('books','readwrite');const store=tx.objectStore('books');
   list.forEach(b=>store.put(b));tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)
 });
}
async function refresh(){S.books=(await dbGetAll()).filter(b=>!b.deleted);render();}
function uuid(){return (window.crypto?.randomUUID?.()||'b-'+Date.now()+'-'+Math.random().toString(36).slice(2))}
function isValidISBN(value){const v=isbnStr(value);if(!v)return true;
 if(v.length===10){let s=0;for(let i=0;i<10;i++){const n=v[i]==='X'&&i===9?10:Number(v[i]);if(!Number.isInteger(n)||n>10)return false;s+=(10-i)*n}return s%11===0}
 if(v.length===13&&/^\d{13}$/.test(v)){let sum=0;for(let i=0;i<13;i++)sum+=Number(v[i])*(i%2===0?1:3);return sum%10===0}
 return false;
}
function levenshtein(a,b){if(a===b)return 0;if(!a)return b.length;if(!b)return a.length;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=row;}return prev[b.length]}
function duplicates(title,author,isbn,exclude=''){
 const t=norm(title), a=norm(author), id=isbnStr(isbn);
 if(!t&&!id)return [];
 const results=[];
 for(const b of S.books){if(b.id===exclude)continue;
  const bt=norm(b.title),ba=norm(b.author),bi=isbnStr(b.isbn);
  let score=0,reason='';
  if(id&&bi&&id===bi){score=100;reason='Aynı ISBN';}
  else if(t&&bt&&t===bt){score=(!a||!ba||a===ba)?98:78;reason='Aynı kitap adı';}
  else if(t.length>=5&&bt.length>=5){
    const ratio=1-levenshtein(t,bt)/Math.max(t.length,bt.length);
    if(ratio>=.76 && (!a || !ba || a===ba)){score=Math.round(ratio*90);reason='Benzer kitap adı';}
  }
  if(score>0)results.push({book:b,score,reason,owned:ownStatuses.has(b.status)});
 }
 return results.sort((x,y)=>Number(y.owned)-Number(x.owned)||y.score-x.score).slice(0,7);
}
function safeCoverPath(path){const v=asText(path);return v.startsWith('assets/covers/')||/^data:image\/jpeg;base64,[\w+/=]+$/.test(v)?v:''}
function matchesHtml(matches){
 if(!matches.length)return '<div class="alert success">✓ Kütüphanenizde eşleşen bir kitap bulunmadı. Bu, dış mağaza stoklarının doğrulandığı anlamına gelmez.</div>';
 const owns=matches.some(m=>m.owned&&m.score>=76);
 return `<div class="alert ${owns?'danger':'warning'}"><strong>${owns?'⚠ Bu kitap kitaplığınızda bulunuyor olabilir!':'Benzer bir kayıt bulundu.'}</strong> ${owns?'Tekrar satın almadan önce aşağıdaki kayıtları inceleyin.':'Kayıtları karşılaştırın; istek listesindeki kitap henüz sizde olmayabilir.'}</div>`+
 matches.map(m=>`<div class="match">${(safeCoverPath(m.book.cover)?`<img src="${esc(safeCoverPath(m.book.cover))}" alt="">`:'')}<div class="details"><b>${esc(m.book.title)}</b><small>${esc(m.book.author)} · ${esc(labels[m.book.status])} · ${m.reason} (${m.score}%)</small></div><span class="pill ${tagClass[m.book.status]}">${m.owned?'VAR':'İSTEK'}</span></div>`).join('');
}
function stats(){const visible=S.books;return {
 total:visible.filter(b=>ownStatuses.has(b.status)).length,
 count:visible.filter(b=>ownStatuses.has(b.status)).reduce((s,b)=>s+Math.max(0,Number(b.quantity)||0),0),
 reading:visible.filter(b=>b.status==='reading').length,
 finished:visible.filter(b=>b.status==='finished').length,
 wishlist:visible.filter(b=>b.status==='wishlist').length,
 lent:visible.filter(b=>b.status==='lent').length
}}
function card(b){return `<article class="book"><div class="cover-box">${htmlCover(b)}<span class="pill ${tagClass[b.status]}">${esc(labels[b.status])}</span></div><div class="book-body"><h3 title="${esc(b.title)}">${esc(b.title)}</h3><p>${esc(b.author||'Yazar girilmemiş')}</p><span class="small-note">${b.isbn?'ISBN: '+esc(b.isbn):'ISBN eklenmedi'}</span></div><div class="book-footer"><button data-edit="${esc(b.id)}">✎ Düzenle</button><button data-checkbook="${esc(b.id)}">⌕ Kontrol</button><button class="delete" data-delete="${esc(b.id)}">Sil</button></div></article>`}
function statHtml(){const x=stats();return `<div class="stat-grid"><div class="stat"><span class="glyph">▦</span><div><b>${x.total}</b><small>Kayıtlı kitap</small></div></div><div class="stat"><span class="glyph">◷</span><div><b>${x.reading}</b><small>Okunuyor</small></div></div><div class="stat"><span class="glyph">♡</span><div><b>${x.wishlist}</b><small>İstek listesi</small></div></div><div class="stat"><span class="glyph">✓</span><div><b>${x.finished}</b><small>Okundu</small></div></div></div>`}
function visibleBooks(){let b=S.books.filter(x=>S.page==='wishlist'?x.status==='wishlist':S.filter==='all'?true:x.status===S.filter);
 if(S.page!=='wishlist')b=b.filter(x=>x.status!=='wishlist');
 const q=norm(S.search);if(q)b=b.filter(x=>norm([x.title,x.author,x.isbn,x.publisher,x.category,x.shelf].join(' ')).includes(q));
 b.sort((a,z)=>S.sort==='new'?(z.updated_at||'').localeCompare(a.updated_at||''):S.sort==='author'?a.author.localeCompare(z.author,'tr'):a.title.localeCompare(z.title,'tr'));
 return b;
}
function renderLibrary(){const wish=S.page==='wishlist';return `${wish?`<div class="page-heading"><span class="eyebrow">OKUMA PLANIN</span><h1>İstek Listem</h1><p class="muted">Almayı düşündüğünüz kitapları burada takip edin.</p></div>`:
 `<section class="hero"><div><span class="eyebrow">AKILLI KİTAP TAKİBİ</span><h1>Bir kitabı ikinci kez alma.</h1><p>Kitaplığındaki eserleri kontrol et, yeni kitaplar ekle ve alışveriş öncesi mükerrer kayıt uyarılarını gör.</p><button class="btn light" data-go="check">⌕ Satın Almadan Önce Kontrol Et</button></div><div class="hero-art"><img src="assets/covers/k018.jpg" alt="Kendine Ait Bir Oda"><img src="assets/covers/k004.jpg" alt="Evelyn Hugo’nun Yedi Kocası"><img src="assets/covers/k003.jpg" alt="Taş Kâğıt Makas"></div></section>`}
 ${statHtml()}<div class="section-head"><div><h2>${wish?'Alınacak Kitaplar':'Kitap Koleksiyonum'}</h2><p class="muted">${wish?'İstek listesindeki eserler':'Kayıtlı kitapları arayın, düzenleyin veya kontrol edin.'}</p></div><div class="section-actions"><label class="searchbar"><span>⌕</span><input id="listSearch" placeholder="Kitap veya yazar ara…" value="${esc(S.search)}" aria-label="Kitap veya yazar ara"></label>${wish?'':`<select class="input-select" id="statusFilter" aria-label="Duruma göre filtrele"><option value="all">Tüm Durumlar</option>${Object.keys(labels).filter(x=>x!=='wishlist').map(x=>`<option value="${x}" ${S.filter===x?'selected':''}>${labels[x]}</option>`).join('')}</select>`}<select class="input-select" id="sortFilter" aria-label="Sıralama"><option value="title" ${S.sort==='title'?'selected':''}>Kitap adı A-Z</option><option value="author" ${S.sort==='author'?'selected':''}>Yazara göre</option><option value="new" ${S.sort==='new'?'selected':''}>Son eklenen</option></select><button class="btn primary" data-add="${wish?'wishlist':'owned'}">＋ Kitap Ekle</button></div></div><div id="booksGrid" class="books"></div>`;
}
function renderCards(){const b=visibleBooks();$('#booksGrid').innerHTML=b.length?b.map(card).join(''):`<div class="empty" style="grid-column:1/-1"><span class="big">▤</span><strong>Eşleşen kitap bulunmadı.</strong><p>Aramanızı değiştirin veya yeni bir kitap ekleyin.</p></div>`}
function checkHtml(){return `<div class="page-heading"><span class="eyebrow">MÜKERRER ALIM KORUMASI</span><h1>Kitap Kontrolü</h1><p class="muted">Satın almak istediğiniz kitabı ISBN, kitap adı veya yazar bilgisiyle kitaplığınızda arayın.</p></div><section class="panel check-panel"><div class="between"><div><h2>Bu kitap bende var mı?</h2><p class="muted">Yazdıkça olası eşleşmeler gösterilir.</p></div><span class="pill blue">AKILLI KONTROL</span></div><label class="field">Kitabın adı<input id="checkTitle" class="big-input" placeholder="Kitap adını yazın…" value="${esc(S.checkTitle)}" autocomplete="off"></label><div class="check-grid"><label class="field">Yazar (isteğe bağlı)<input id="checkAuthor" placeholder="Örn. Jane Austen" value="${esc(S.checkAuthor)}"></label><label class="field">ISBN (isteğe bağlı)<input id="checkIsbn" placeholder="ISBN 10/13" inputmode="numeric" value="${esc(S.checkIsbn)}"></label></div><div class="section-actions"><button class="btn outline" data-scan="1">▣ Kamera ile ISBN tara</button><button class="btn primary" data-shopcheck="1">◈ Satın Alma Bölümüne Git</button></div><div id="checkResult" aria-live="polite"></div></section><section class="panel"><h3>Kontrol nasıl çalışır?</h3><p class="muted">ISBN eşleşmesi en güvenilir kontroldür. ISBN yoksa Türkçe karakterlere duyarlı olmayan tam ve benzer isim eşleştirmeleri yapılır. Benzer başlıklarda farklı eserler bulunabilir; satın almadan önce yazar, baskı ve ISBN bilgisini karşılaştırın.</p></section>`}
function shopHtml(){const term=S.shopQuery||S.checkTitle||S.checkIsbn||'';return `<div class="page-heading"><span class="eyebrow">ALIŞVERİŞ ÖNCESİ GÜVENLİK</span><h1>Çevrimiçi Kitap Satın Alma</h1><p class="muted">Önce kendi kütüphanenizi kontrol edin; ardından güvenilir kitapçıların resmî alan adlarında arayın.</p></div><div class="panel"><h2>Hangi kitabı arıyorsunuz?</h2><div class="shop-search"><input id="shopQuery" value="${esc(term)}" placeholder="Kitap adı, yazar veya ISBN…" aria-label="Aranacak kitap"><button class="btn primary" data-runshop="1">⌕ Kitabı Ara</button></div><div id="shopAlert"></div></div><div class="section-head"><div><h2>Kitapçılarda Ara</h2><p class="muted">Bağlantılar, resmî mağaza alan adlarıyla sınırlandırılmış web araması açar.</p></div></div><div class="shop-grid" id="shopLinks"></div><div class="alert info">ℹ Uygulama sipariş, ödeme veya fiyat sorgulaması yapmaz. Sonuçlar Google üzerinden ilgili resmî kitapçının sayfalarıyla sınırlandırılır. Fiyat ve stok bilgileri mağazanın sitesinde doğrulanmalıdır.</div>`}
function runShop(){const input=$('#shopQuery');if(!input)return;S.shopQuery=input.value.trim();const term=S.shopQuery;
 const result=duplicates(term,'',/^\d{10,13}$/.test(term)?term:'');
 $('#shopAlert').innerHTML=term?matchesHtml(result):'<div class="alert warning">Kitap veya ISBN girerek aramayı başlatın.</div>';
 $('#shopLinks').innerHTML=SITE_LIST.map(s=>{
   const q='site:'+s.domain+' '+term;
   const url='https://www.google.com/search?q='+encodeURIComponent(q);
   return `<article class="seller"><div class="seller-logo">${esc(s.name)}</div><p>${esc(s.description)}</p><small class="small-note">${esc(s.domain)}</small><a class="btn outline ${!term?'':'shop-go'}" href="${term?esc(url):'#'}" target="_blank" rel="noopener noreferrer" ${!term?'aria-disabled="true" data-noterm="1"':''}>Mağazada sonuçları gör ↗</a></article>`
 }).join('');
}
function reportsHtml(){const s=stats(),total=S.books.length;const byCategory={};for(const b of S.books){byCategory[b.category||'Belirtilmedi']=(byCategory[b.category||'Belirtilmedi']||0)+1;}
 return `<div class="page-heading"><span class="eyebrow">ENVANTER VE DIŞA AKTARMA</span><h1>Raporlar &amp; Yedek</h1><p class="muted">Verilerinizi kontrol edin ve farklı cihazlara güvenli biçimde taşıyın.</p></div><div class="two-cols"><section class="panel"><h2>Kütüphane Özeti</h2><div class="report-rows"><div><div class="report-row"><span>Sahip olunan kitap kaydı</span><b>${s.total}</b></div><div class="report-row"><span>Toplam nüsha</span><b>${s.count}</b></div><div class="report-row"><span>Okunuyor</span><b>${s.reading}</b></div></div><div><div class="report-row"><span>Okundu</span><b>${s.finished}</b></div><div class="report-row"><span>Ödünçte</span><b>${s.lent}</b></div><div class="report-row"><span>Alınacak kitaplar</span><b>${s.wishlist}</b></div></div></div></section><section class="panel"><h2>Yedekleme &amp; Taşıma</h2><p class="muted">JSON yedeği kitap bilgilerini ve eklediğiniz kişisel kapakları içerir. Farklı cihazda içe aktarabilirsiniz.</p><div class="backup-buttons"><button class="btn primary" data-export="json">↓ JSON Yedek Al</button><button class="btn outline" data-export="csv">↓ Excel/CSV</button><label class="btn outline" style="cursor:pointer">↑ JSON İçe Aktar<input type="file" accept="application/json,.json" id="importJSON" style="display:none"></label></div><p class="small-note">İçe alma, kayıtları kimliklerine göre birleştirir. Daha yeni tarihli kayıt korunur; silinmiş kayıtların eşitleme bilgisi yedekte bulunur.</p></section></div><section class="panel"><h2>Kategoriler</h2>${Object.entries(byCategory).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="report-row"><span>${esc(k)}</span><b>${v}</b></div>`).join('')||'<p class="muted">Kayıt bulunamadı.</p>'}</section>`;
}
function settingsHtml(){let st=S.server;const hasServer=st?.api===true;const build=st?.build;return `<div class="page-heading"><span class="eyebrow">UYGULAMA AYARLARI</span><h1>Ayarlar</h1><p class="muted">Yerel kayıtlar, sunucu eşitlemesi ve Windows paketleme.</p></div><section class="panel"><h2>Veriler nerede saklanıyor?</h2><p class="muted">Her cihaz kendi kitap verilerini <strong>IndexedDB</strong> içinde tutar. Windows Python sunucusuyla bağlandığınızda aynı zamanda <strong>SQLite</strong> veritabanıyla eşitlenebilir. Ayrı bir HTTPS web sitesinden kullanılan mobil PWA ile Windows verileri kendiliğinden ortaklaşmaz; aynı sunucu veya JSON içe/dışa aktarma gerekir.</p><div class="alert ${hasServer?'success':'info'}">${hasServer?'✓ Python sunucusu tespit edildi.':'● Bağımsız web/PWA modu: sunucu bağlantısı bulunamadı.'} <strong>Durum:</strong> ${esc(S.syncState)}</div><div class="setting-row"><label class="field" style="min-width:min(360px,100%)">Uzak sunucu erişim anahtarı<input id="syncKey" type="password" autocomplete="off" placeholder="--key ile tanımladığınız anahtar" value="${esc(S.syncKey)}"></label><button class="btn outline" data-syncnow="1">⟳ Şimdi Eşitle</button></div><p class="small-note">Yerel Windows bağlantısı için anahtar gerekmez. LAN erişiminde 8+ karakterli erişim anahtarı kullanın; genel internete HTTPS olmadan açmayın.</p></section><section class="panel"><h2>Mobil Kurulum</h2><div class="two-cols"><div><h3>Android (Chrome / Edge)</h3><p class="muted">HTTPS adresini açın → tarayıcı menüsü → “Uygulamayı yükle” veya “Ana ekrana ekle”.</p></div><div><h3>iPhone (Safari)</h3><p class="muted">HTTPS adresini Safari’de açın → Paylaş → “Ana Ekrana Ekle”. İlk açılışta çevrimiçi olup uygulama dosyalarının önbelleğe alınmasını sağlayın.</p></div></div><p class="small-note">Mobil yükleme için HTTPS ortamı önerilir. Yerel ağdaki düz HTTP bağlantısı, mobilde servis çalışanı (Service Worker) ve kurulum özelliklerini kısıtlayabilir.</p></section><section class="panel"><h2>Windows Uygulaması (.exe)</h2>${st?.can_build?`<div class="build-card"><p class="muted">PyInstaller ile tek dosyalık Windows uygulamasını doğrudan kaynak klasöründe oluşturun. İlk işlemde internet bağlantısı gerekebilir.</p><button class="btn primary" data-build="1" ${build?.state==='working'?'disabled':''}>⚙ .EXE Oluştur</button><div id="buildDetail">${build?.state==='working'?`<div class="loader"></div><p class="small-note">${esc(build.message)}</p>`:''}</div></div>`:st?.exe_exists?`<div class="alert success">✓ EXE oluşturulmuş. Derleme düğmesi otomatik kaldırıldı. <strong>dist\\TaiSoft_Kitapligim.exe</strong></div>`:`<div class="alert info">Windows EXE derleme butonu yalnızca Windows üzerinde Python kaynak kodu yerel olarak çalıştırıldığında görüntülenir. Bu sürümde EXE oluşturucu olarak <strong>EXE_OLUSTUR.bat</strong> da bulunur.</div>`}<p class="small-note">${build?.state==='error'?'Son derleme hatası: '+esc(build.message):''}</p></section>`;
}
function render(){const titles={library:'Kitaplığım',check:'Kitap Kontrolü',shop:'Kitap Satın Al',wishlist:'İstek Listem',reports:'Raporlar & Yedek',settings:'Ayarlar'};
 $('#crumb').textContent=titles[S.page];$('#nav-total').textContent=stats().total;
 document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===S.page));
 $('#sync-indicator').textContent='● '+(S.syncState==='eşitlendi'?'Eşitlendi':S.syncState==='eşitleniyor'?'Eşitleniyor':S.syncState==='anahtar gerekli'?'Anahtar gerekli':'Yerel kayıt');
 $('#main').innerHTML=({library:renderLibrary,wishlist:renderLibrary,check:checkHtml,shop:shopHtml,reports:reportsHtml,settings:settingsHtml}[S.page])();
 if(S.page==='library'||S.page==='wishlist')renderCards();if(S.page==='check')evalChecker();if(S.page==='shop')runShop();
}
function changePage(p){S.page=p;S.search='';$('#sidebar').classList.remove('open');render();window.scrollTo({top:0,behavior:'instant'})}
function evalChecker(){const el=$('#checkResult');if(!el)return;
 const t=$('#checkTitle').value,a=$('#checkAuthor').value,i=$('#checkIsbn').value;
 S.checkTitle=t;S.checkAuthor=a;S.checkIsbn=i;
 if(!t&&!i){el.innerHTML='<div class="alert info">Kitap adı veya ISBN girin; kendi envanterinizde anında arama yapılacak.</div>';return}
 el.innerHTML=(i&&!isValidISBN(i)?'<div class="alert warning">⚠ ISBN kontrol basamağı geçersiz görünüyor. Kodu kontrol edin.</div>':'')+matchesHtml(duplicates(t,a,i));
}
function openModal(id='',preset='owned'){
 const b=S.books.find(x=>x.id===id);const form=$('#bookForm');form.reset();
 for(const k of ['id','title','author','isbn','publisher','category','status','quantity','shelf','notes']){
   form.elements.namedItem(k).value=b?.[k]??(k==='status'?preset:k==='quantity'?1:k==='category'?'Roman / Edebiyat':'');
 }
 form.dataset.originalCover=b?.cover||'';$('#modal-title').textContent=b?'Kitap Kaydını Düzenle':'Yeni Kitap Ekle';$('#form-dupes').innerHTML='';
 $('#modal').classList.remove('hidden');$('#modal').setAttribute('aria-hidden','false');
 setTimeout(()=>form.elements.namedItem('title').focus(),0);
 formDupeAlert();
}
function closeModal(){$('#modal').classList.add('hidden');$('#modal').setAttribute('aria-hidden','true')}
function formDupeAlert(){const form=$('#bookForm'),title=form.elements.namedItem('title').value,author=form.elements.namedItem('author').value,isbn=form.elements.namedItem('isbn').value;
 const matches=duplicates(title,author,isbn,form.elements.namedItem('id').value);
 $('#form-dupes').innerHTML=(title||isbn)&&matches.length?matchesHtml(matches):'';
}
async function photoData(file){if(!file)return '';if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Yalnızca JPG/PNG/WebP dosyası seçin.');if(file.size>8_000_000)throw new Error('Kapak dosyası 8 MB sınırını geçemez.');
 return new Promise((resolve,reject)=>{
  const image=new Image(),url=URL.createObjectURL(file);
  image.onload=()=>{try{const ratio=Math.min(1,430/image.width,650/image.height),w=Math.max(1,Math.round(image.width*ratio)),h=Math.max(1,Math.round(image.height*ratio));const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(image,0,0,w,h);const result=canvas.toDataURL('image/jpeg',.72);URL.revokeObjectURL(url);if(result.length>270000)reject(new Error('Kapak fazla büyük, daha küçük bir resim seçin.'));else resolve(result)}catch(err){URL.revokeObjectURL(url);reject(err)}};
  image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Resim okunamadı.'))};image.src=url;
 });
}
async function saveForm(ev){ev.preventDefault();const f=ev.currentTarget;const get=k=>asText(f.elements.namedItem(k).value);
 const title=get('title'),isbn=isbnStr(get('isbn'));
 if(!title){toast('Kitap adı zorunludur.');return}
 if(isbn&&!isValidISBN(isbn)){toast('Geçersiz ISBN numarası; önce düzeltin.');return}
 const old=S.books.find(x=>x.id===get('id'));const found=duplicates(title,get('author'),isbn,old?.id||'');
 if(found.some(x=>x.owned&&x.score>=90)&&!window.confirm('Bu kitap veya ISBN kitaplığınızda zaten var görünüyor. Yine de ayrı kayıt eklemek istiyor musunuz?'))return;
 try{
  const coverFile=f.elements.namedItem('coverfile').files[0];const cover=coverFile?await photoData(coverFile):f.dataset.originalCover||'';
  const b={id:old?.id||uuid(),title,author:get('author'),isbn,publisher:get('publisher'),category:get('category')||'Diğer',status:get('status'),quantity:Math.max(0,Math.min(10000,Number(get('quantity'))||0)),shelf:get('shelf'),notes:get('notes'),cover,created_at:old?.created_at||now(),updated_at:now(),deleted:false,source:old?.source||'Kullanıcı kaydı'};
  await dbPutMany([b]);closeModal();await refresh();scheduleSync();toast(old?'Kitap kaydı güncellendi.':'Yeni kitap eklendi.');
 }catch(err){toast('Kayıt hatası: '+err.message)}
}
async function removeBook(id){const b=S.books.find(x=>x.id===id);if(!b||!confirm('“'+b.title+'” kitabını kitaplığınızdan silmek istiyor musunuz?'))return;
 await dbPutMany([{...b,deleted:true,updated_at:now()}]);await refresh();scheduleSync();toast('Kayıt silindi. Yedeklerden geri alınabilir.')}
async function boot(){try{
 let all=await dbGetAll();if(!all.length){const res=await fetch('seed.json');if(!res.ok)throw new Error('Başlangıç kataloğu alınamadı');await dbPutMany(await res.json());}
 await refresh();await discoverServer();
 if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{});
 }catch(err){$('#main').innerHTML='<div class="alert danger"><strong>Uygulama açılamadı:</strong> '+esc(err.message)+'<p>Özel gezinme yerine normal tarayıcıda ve HTTP sunucusu/HTTPS üzerinden tekrar deneyin.</p></div>';console.error(err)}
}
async function discoverServer(){try{
 const c=new AbortController();const handle=setTimeout(()=>c.abort(),2200);
 let res;try{res=await fetch('./api/status',{signal:c.signal,cache:'no-store'})}finally{clearTimeout(handle)}
 if(!res.ok||!res.headers.get('content-type')?.includes('json'))return;
 const body=await res.json();if(!body.api)return;S.server=body;await syncNow(false);
 }catch(_){S.syncState='local';render()}}
let syncTimer=0;
function scheduleSync(){clearTimeout(syncTimer);if(S.server)syncTimer=setTimeout(()=>syncNow(false),650)}
async function syncNow(loud=true){
 if(!S.server){S.syncState='yerel';if(loud)toast('Sunucu bulunamadı. JSON yedeğiyle aktarabilirsiniz.');render();return}
 if(S.syncBusy){S.syncAgain=true;return}
 S.syncBusy=true;S.syncState='eşitleniyor';if(S.page==='settings')render();
 try{
   const all=await dbGetAll();const response=await fetch('./api/sync',{method:'POST',headers:{'Content-Type':'application/json','X-Library-Key':S.syncKey},body:JSON.stringify({books:all})});
   if(response.status===403){S.syncState='anahtar gerekli';if(loud)toast('Erişim anahtarı hatalı; Ayarlar’dan kontrol edin.');return}
   if(!response.ok)throw new Error('Sunucu hata kodu '+response.status);
   const payload=await response.json();if(!Array.isArray(payload.books))throw new Error('Sunucu verisi geçersiz');
   // Avoid overwriting a local record updated while the network request was running.
   const latest=await dbGetAll();const local=new Map(latest.map(x=>[x.id,x]));
   const apply=payload.books.filter(b=>!local.has(b.id)||(b.updated_at||'')>=(local.get(b.id).updated_at||''));
   if(apply.length)await dbPutMany(apply);
   S.syncState='eşitlendi';S.books=(await dbGetAll()).filter(b=>!b.deleted);
   if(loud)toast('Kitaplar Python/SQLite ile eşitlendi.');
 }catch(err){S.syncState='çevrimdışı';if(loud)toast('Eşitleme yapılamadı: '+err.message)}
 finally{S.syncBusy=false;render();if(S.syncAgain){S.syncAgain=false;scheduleSync()}}
}
function fileDownload(name,text,type){const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
async function exportData(kind){const data=await dbGetAll();const stamp=new Date().toISOString().slice(0,10);
 if(kind==='json')fileDownload(`TaiSoft_Kitapligim_Yedek_${stamp}.json`,JSON.stringify({app:'TaiSoftKitapligim',version:1,exported_at:now(),books:data},null,2),'application/json;charset=utf-8');
 else{const cols=['title','author','isbn','publisher','category','status','quantity','shelf','notes'];const quoted=v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};const csv='\uFEFF'+[cols.join(';'),...data.filter(x=>!x.deleted).map(row=>cols.map(k=>quoted(row[k])).join(';'))].join('\r\n');fileDownload(`TaiSoft_Kitapligim_${stamp}.csv`,csv,'text/csv;charset=utf-8')}
 toast('Yedek dosyası hazırlandı.');
}
async function importData(file){if(!file)return;if(file.size>12_000_000){toast('Dosya çok büyük (en çok 12 MB).');return}
 try{const parsed=JSON.parse(await file.text());if(parsed.app!=='TaiSoftKitapligim'||!Array.isArray(parsed.books)||parsed.books.length>12000)throw new Error('Bu dosya TaiSoft kitaplık yedeği değil.');
 const local=new Map((await dbGetAll()).map(b=>[b.id,b]));let n=0;
 const good=[];for(const b of parsed.books){if(!b||typeof b.id!=='string'||typeof b.title!=='string'||typeof b.updated_at!=='string'||b.title.length>250||b.id.length>90)continue;
  if(!local.has(b.id)||(b.updated_at||'')>(local.get(b.id).updated_at||'')){good.push({...b,id:b.id,deleted:!!b.deleted});n++;}}
 if(!confirm(`${n} kayıt eklenebilir/güncellenebilir. Mevcut daha yeni kayıtlar korunacak. Devam edilsin mi?`))return;
 if(good.length)await dbPutMany(good);await refresh();scheduleSync();toast(`${n} kayıt içe aktarıldı.`);
 }catch(err){toast('İçe aktarma hatası: '+err.message)}
}
async function buildExe(){if(!S.server?.can_build)return;
 try{const res=await fetch('./api/build',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});const body=await res.json();if(!res.ok)throw new Error(body.error||'Derleme başlatılamadı');toast('Windows EXE oluşturma başlatıldı.');render();pollBuild();}catch(err){toast(err.message)}
}
async function pollBuild(){for(let i=0;i<480;i++){
 await new Promise(r=>setTimeout(r,2000));try{const res=await fetch('./api/status',{cache:'no-store'});const st=await res.json();S.server=st;
 if(S.page==='settings')render();if(st.build?.state==='done'){toast('EXE oluşturuldu. Düğme otomatik kaldırıldı.');return}
 if(st.build?.state==='error'){toast('EXE oluşturma hatası: '+st.build.message);return}
 }catch(_){return}
}}
async function scanISBN(){if(!('BarcodeDetector' in window)||!navigator.mediaDevices?.getUserMedia){toast('Bu tarayıcı kamerayla ISBN okumayı desteklemiyor. ISBN alanını elle doldurun.');return}
 try{const detector=new BarcodeDetector({formats:['ean_13']});S.scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});$('#camera').srcObject=S.scanStream;$('#cameraModal').classList.remove('hidden');
 const run=async()=>{if(!S.scanStream)return;try{if($('#camera').readyState>=2){const values=await detector.detect($('#camera'));const code=values.map(x=>x.rawValue).find(x=>/^97[89]\d{10}$/.test(x));if(code){closeCamera();S.checkIsbn=code;$('#checkIsbn').value=code;evalChecker();toast('ISBN okundu: '+code);return}}}catch(_){/* camera frame may temporarily fail */}S.scanFrame=requestAnimationFrame(run)};run();
 }catch(err){closeCamera();toast('Kamera açılamadı: '+err.message)}
}
function closeCamera(){cancelAnimationFrame(S.scanFrame);S.scanStream?.getTracks().forEach(t=>t.stop());S.scanStream=null;$('#camera').srcObject=null;$('#cameraModal').classList.add('hidden')}

// Delegated actions survive page rerenders.
document.addEventListener('click',async ev=>{
 const el=ev.target.closest('button,[data-noterm]');if(!el)return;
 if(el.dataset.page)return changePage(el.dataset.page);
 if(el.dataset.go)return changePage(el.dataset.go);
 if(el.dataset.add)return openModal('',el.dataset.add);
 if(el.dataset.edit)return openModal(el.dataset.edit);
 if(el.dataset.delete)return removeBook(el.dataset.delete);
 if(el.dataset.checkbook){const b=S.books.find(x=>x.id===el.dataset.checkbook);if(!b)return;S.checkTitle=b.title;S.checkAuthor=b.author;S.checkIsbn=b.isbn;return changePage('check')}
 if(el.dataset.runshop){ev.preventDefault();runShop();return}
 if(el.dataset.shopcheck){S.shopQuery=S.checkTitle||S.checkIsbn;return changePage('shop')}
 if(el.dataset.noterm){ev.preventDefault();toast('Önce bir kitap adı veya ISBN girin.');return}
 if(el.dataset.export)return exportData(el.dataset.export);
 if(el.dataset.syncnow){S.syncKey=asText($('#syncKey')?.value);localStorage.setItem('ts_sync_key',S.syncKey);return syncNow()}
 if(el.dataset.build)return buildExe();
 if(el.dataset.scan)return scanISBN();
});
$('#topAdd').addEventListener('click',()=>openModal());$('#menuBtn').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
$('#closeModal').addEventListener('click',closeModal);$('#cancelModal').addEventListener('click',closeModal);
$('#modal').addEventListener('click',ev=>{if(ev.target.id==='modal')closeModal()});
$('#bookForm').addEventListener('submit',saveForm);
$('#bookForm').addEventListener('input',ev=>{if(['title','author','isbn'].includes(ev.target.name))formDupeAlert()});
$('#closeCamera').addEventListener('click',closeCamera);
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){closeModal();closeCamera();$('#sidebar').classList.remove('open')}});
$('#main').addEventListener('input',ev=>{
 if(ev.target.id==='listSearch'){S.search=ev.target.value;renderCards()}
 if(['checkTitle','checkAuthor','checkIsbn'].includes(ev.target.id))evalChecker();
 if(ev.target.id==='shopQuery')S.shopQuery=ev.target.value;
});
$('#main').addEventListener('change',ev=>{
 if(ev.target.id==='statusFilter'){S.filter=ev.target.value;renderCards()}
 if(ev.target.id==='sortFilter'){S.sort=ev.target.value;renderCards()}
 if(ev.target.id==='importJSON'){importData(ev.target.files[0]);ev.target.value=''}
});
$('#main').addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.id==='shopQuery'){ev.preventDefault();runShop()}});
boot();
