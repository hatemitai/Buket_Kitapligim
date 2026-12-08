(() => {
  'use strict';
  const L=window.TaiLogic, G=window.TaiGitHub, Session=window.TaiAdminSession, OCR=window.TaiCoverOCR, D=window.TaiBookDetails, S=window.TaiShop, SEED=window.TAI_SEED_BOOKS || [], KEY='taisoft_kitapligim_v1';
  const config=G.config(window.TAI_GITHUB_CONFIG||{});
  let token='',authorizedUser='',remoteSha=null,restoringSession=false,loading=false,working=false,coverFile=null,coverImageURL=null,coverJob=0,coverBusy=false,autoFields={};
  const q=(s,parent=document)=>parent.querySelector(s);
  const qa=(s,parent=document)=>[...parent.querySelectorAll(s)];
  const STATUS={owned:'Kitaplığımda',reading:'Okuyorum',finished:'Okudum',loaned:'Ödünç verdim',wishlist:'Alacaklarım'};
  const el={stats:q('#stats'),featured:q('#featuredBooks'),books:q('#libraryBooks'),favorites:q('#favoriteBooks'),wish:q('#wishlistBooks'),quick:q('#quickResults'),full:q('#fullResults')};
  let books=[],page='library',editingId=null,defaultAddStatus='owned',installEvent=null,stream=null,scanActive=false,scanRequest=0;
  let detailBookId=null,detailJob=0,detailAbort=null,detailCandidate=null,shopOverride=false;const detailCache=new Map();

  function escapeHTML(value) {return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function toast(message,bad=false){
    const d=document.createElement('div');d.className='toast'+(bad?' bad':'');d.textContent=message;q('#toastRegion').append(d);
    setTimeout(()=>d.remove(),4800);
  }
  function initialBooks(){return SEED.map(x=>L.sanitizeBook(x)).filter(Boolean);}
  function canEdit(){return !!token && !!remoteSha && !working;}
  function requireAdmin(){if(!canEdit()){toast('Düzenleme için GitHub yönetici girişi gerekli.',true);return false;}return true;}
  function setAdminUI(){
    document.documentElement.classList.toggle('is-admin',!!token);
    const badge=q('#roleBadge');badge.textContent=token?`Yönetici · @${authorizedUser}`:'Ziyaretçi · Yalnızca görüntüle';
    q('#adminLoginBtn').hidden=!!token;
    q('#adminLogoutBtn').hidden=!token;
    q('#shareBtn').hidden=!token;
    if(!token)setPage('library');
    else if(page==='library')renderAll();
  }
  async function refreshLibrary({authenticated=false,showToast=false}={}){
    if(!config){
      // Preview mode: read the bundled current catalogue, never fall back to an
      // obsolete 57-book seed when this downloaded archive already has 68 books.
      try{
        const response=await fetch('./data/library.json',{cache:'no-store'});
        if(!response.ok)throw Error('Kitaplık dosyası okunamadı.');
        const data=await response.json();
        const incoming=Array.isArray(data)?data:data.books;
        if(!Array.isArray(incoming))throw Error('Kitaplık biçimi geçersiz.');
        const parsed=incoming.map(L.sanitizeBook).filter(Boolean);
        if(parsed.length!==incoming.length)throw Error('Geçersiz kitap kaydı bulundu.');
        books=parsed;renderAll();
      }catch(e){if(showToast)toast('GitHub ayarları bulunamadı; yerel kitaplık okunamadı: '+e.message,true);}
      return;
    }
    try{
      const snap=await G.load(config,{token:authenticated?token:''});
      const parsed=snap.books.map(L.sanitizeBook).filter(Boolean);
      if(parsed.length!==snap.books.length)throw Error('GitHub kataloğunda eksik veya geçersiz kayıt bulundu.');
      books=parsed;if(authenticated)remoteSha=snap.sha;
      renderAll();if(showToast)toast('Kitaplık GitHub’dan güncellendi.');
    }catch(e){if(showToast)toast('GitHub kataloğu yüklenemedi: '+e.message,true);else console.warn('GitHub katalog yüklenemedi, başlangıç verileri gösteriliyor:',e);}
  }
  async function publish(nextBooks,message){
    if(!requireAdmin())return false;
    working=true;
    try{
      const sha=await G.save(config,token,nextBooks,remoteSha);
      remoteSha=sha;books=nextBooks;renderAll();toast(message+' GitHub’a kaydedildi. Yayınlanması kısa süre gecikebilir.');return true;
    }catch(e){toast('GitHub kaydı başarısız: '+e.message,true);if(e.status===401||e.status===403)console.warn('Token yetkilerini ve süresini kontrol edin.');return false;}
    finally{working=false;}
  }
  async function adminLogin(){
    if(!config){q('#loginError').hidden=false;q('#loginError').textContent='Önce assets/config.js dosyasında GitHub kullanıcı/depo bilgilerini ayarlayın.';return;}
    const btn=q('#githubAuthBtn');btn.disabled=true;btn.textContent='GitHub doğrulanıyor...';
    q('#loginError').hidden=true;
    try{
      const key=q('#githubToken').value.trim();const result=await G.login(config,key);
      token=key;authorizedUser=result.user.login;remoteSha=result.snapshot.sha;
      books=result.snapshot.books.map(L.sanitizeBook).filter(Boolean);q('#githubToken').value='';
      const stored=Session.save(config,key);
      closeDialog('adminDialog');setAdminUI();renderAll();
      toast(stored?`GitHub yöneticisi @${authorizedUser} olarak giriş yapıldı. Yenilemede oturum korunacak.`:`GitHub yöneticisi @${authorizedUser} olarak giriş yapıldı. Tarayıcı oturum saklamayı engelliyor; yenilemede yeniden giriş gerekebilir.`,!stored);
    }catch(e){q('#loginError').hidden=false;q('#loginError').textContent=e.message;q('#githubToken').value='';token='';authorizedUser='';remoteSha=null;Session.clear(config);setAdminUI();}
    finally{btn.disabled=false;btn.textContent='GitHub ile Yetkilendir';}
  }
  async function restoreAdminSession(){
    if(token || restoringSession)return;
    const saved=Session.load(config);
    if(!saved){await refreshLibrary();return;}
    restoringSession=true;
    q('#roleBadge').textContent='Yönetici oturumu doğrulanıyor...';
    q('#adminLoginBtn').disabled=true;
    try{
      // A stored token alone NEVER grants editing: GitHub must validate identity,
      // repository permission and the current catalogue SHA again after a reload.
      const result=await G.login(config,saved.token);
      const parsed=result.snapshot.books.map(L.sanitizeBook).filter(Boolean);
      if(parsed.length!==result.snapshot.books.length)throw Error('Kitaplık verisi doğrulanamadı.');
      token=saved.token;authorizedUser=result.user.login;remoteSha=result.snapshot.sha;
      books=parsed;setAdminUI();renderAll();
    }catch(e){
      token='';authorizedUser='';remoteSha=null;setAdminUI();
      if(e.status===401 || e.code==='ADMIN_UNAUTHORIZED'){
        Session.clear(config);
        toast('GitHub yönetici oturumu geçersiz veya yetkisi kaldırılmış. Lütfen yeniden giriş yapın.',true);
      }else if(navigator.onLine){
        // For network/temporary API errors retain the tab session, but never
        // grant admin access before fresh GitHub verification succeeds.
        toast('Yönetici oturumu doğrulanamadı; bağlantı düzeldiğinde tekrar denenecek.',true);
      }
      await refreshLibrary();
    }finally{
      restoringSession=false;q('#adminLoginBtn').disabled=false;
      if(!token)setAdminUI();
    }
  }
  function adminLogout(){
    Session.clear(config);
    closeDialog('bookDialog');closeDialog('dataDialog');
    token='';authorizedUser='';remoteSha=null;coverFile=null;working=false;
    q('#githubToken').value='';setAdminUI();refreshLibrary({showToast:true});toast('Yönetici oturumu sonlandırıldı.');
  }
  function shareURL(){const u=new URL(location.href);u.search='';u.hash='';return u.toString();}
  async function share(){
    const url=shareURL();try{if(navigator.share){await navigator.share({title:'Tai_Soft Kitaplığım',url});return;}if(navigator.clipboard)await navigator.clipboard.writeText(url);else{prompt('Paylaşım adresini kopyalayın:',url);return;}toast('Salt okunur kitaplık bağlantısı kopyalandı.');}catch(e){if(e.name!=='AbortError')prompt('Paylaşım adresi:',url);}
  }
  function countOwned(){return books.filter(L.isOwned).length;}
  function setPage(next){
    if(!token && next!=='library')next='library';
    page=next;
    qa('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+next));
    qa('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===next));
    const name={home:'Genel Bakış',library:'Kitaplığım',favorites:'Favori Kitaplarım',wishlist:'Alacaklarım',check:'Satın Alma Kontrolü',shop:'Çevrimiçi Kitap Satın Al'};
    q('#breadcrumb').textContent=name[next]||'Kitaplığım';q('#sidebar').classList.remove('open');
    if(next==='library')renderLibrary(); if(next==='favorites')renderFavorites(); if(next==='wishlist')renderWishlist();
    if(next==='check'){q('#checkInput').value=q('#quickInput').value;renderCheck(q('#checkInput').value,q('#authorCheckInput').value,el.full);}
    if(next==='shop')renderShop();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function statusPill(b){return `<span class="status-pill ${escapeHTML(b.status)}">${STATUS[b.status]||'Kitaplığımda'}</span>`;}
  const styles=['linear-gradient(130deg,#182d4c,#4c86a2)','linear-gradient(145deg,#80485b,#cd7a70)','linear-gradient(150deg,#285c5f,#8aafa5)','linear-gradient(160deg,#584d83,#9d97d8)','linear-gradient(130deg,#92714d,#e4ba75)'];
  function bookCard(b){
    const idx=Number((b.id||'').replace(/\D/g,''))||b.title.length;
    const image=b.cover ? `<img loading="lazy" src="./${escapeHTML(b.cover)}" alt="${escapeHTML(b.title)} kitap kapağı">` : `<div class="cover-placeholder">${escapeHTML(b.title)}</div>`;
    return `<article class="book-card">
      <div class="cover-shell"><button type="button" class="book-cover cover-trigger" data-detail="${escapeHTML(b.id)}" aria-label="${escapeHTML(b.title)} kitabının durumunu, notlarını ve konusunu görüntüle" title="Kitap detaylarını görüntüle" style="background:${styles[idx%styles.length]}">${image}${b.copies>1?`<span class="book-badge">${b.copies} adet</span>`:''}</button>
      <button type="button" class="favorite-toggle ${b.favorite?'is-favorite':''}" data-favorite="${escapeHTML(b.id)}" data-admin-only aria-pressed="${!!b.favorite}" aria-label="${escapeHTML(b.title)} ${b.favorite?'favorilerimden çıkar':'favorilerime ekle'}" title="${b.favorite?'Favorilerden çıkar':'Favorilere ekle'}">${b.favorite?'♥':'♡'}</button></div>
      <h3 title="${escapeHTML(b.title)}">${escapeHTML(b.title)}</h3>
      <div class="author" title="${escapeHTML(b.author)}">${escapeHTML(b.author||'Yazar belirtilmedi')}</div>
      <div class="book-meta">${statusPill(b)}<div class="card-actions" data-admin-only><button class="small-icon" data-edit="${escapeHTML(b.id)}" aria-label="${escapeHTML(b.title)} düzenle" title="Düzenle">✎</button><button class="small-icon" data-remove="${escapeHTML(b.id)}" aria-label="${escapeHTML(b.title)} sil" title="Sil">×</button></div></div>
    </article>`;
  }
  function detailValue(v){return String(v==null?'':v).trim();}
  function showDetailsSynopsis(synopsis,{source='Kayıtlı açıklama',url='',allowSave=false}={}){
    const text=detailValue(synopsis);
    q('#detailDescription').textContent=text || 'Bu kitap için henüz güvenilir bir konu açıklaması bulunamadı. Yönetici düzenleme ekranından ekleyebilir.';
    const node=q('#detailSource');node.replaceChildren();
    if(text && url && /^https:\/\/(?:openlibrary\.org|books\.google\.[^/]+|www\.google\.[^/]+|play\.google\.com)\//i.test(url)){
      node.append(document.createTextNode('Kaynak: '));
      const a=document.createElement('a');a.href=url;a.textContent=source+' ↗';a.target='_blank';a.rel='noopener noreferrer';node.append(a);
    }else if(text)node.textContent=source;
    detailCandidate=allowSave && text?text:null;
    q('#detailSaveDescription').hidden=!canEdit()||!detailCandidate;
  }
  async function openDetails(book){
    if(!book || (!token && !L.isOwned(book)))return;
    ++detailJob;if(detailAbort)detailAbort.abort();detailAbort=null;detailBookId=book.id;detailCandidate=null;
    const job=detailJob;
    q('#detailTitle').textContent='Kitap Detayları';
    q('#detailBookTitle').textContent=book.title;
    q('#detailAuthor').textContent=book.author||'Yazar bilgisi bulunmuyor';
    q('#detailStatus').innerHTML=statusPill(book);
    const meta=[book.series&&`Seri: ${book.series}${book.volume?' · '+book.volume+'. cilt':''}`,book.isbn&&`ISBN: ${book.isbn}`,book.publisher&&`Yayınevi: ${book.publisher}`,book.format&&`Biçim: ${book.format}`].filter(Boolean);
    q('#detailMeta').textContent=meta.join('  •  ');
    q('#detailNotes').textContent=detailValue(book.notes)||'Bu kitap için henüz not eklenmedi.';
    const image=book.cover?`<img alt="${escapeHTML(book.title)} kapak görseli" src="./${escapeHTML(book.cover)}">`:'<div class="cover-placeholder">Kapak yok</div>';
    q('#detailCover').innerHTML=image;
    q('#detailEditBtn').hidden=!canEdit();q('#detailSaveDescription').hidden=true;
    updateDetailFavorite(book);
    openDialog('detailsDialog');
    if(book.description){showDetailsSynopsis(book.description,{source:'Yönetici tarafından kaydedilen konu açıklaması'});return;}
    const local=D.localSynopsis(book);
    if(local){showDetailsSynopsis(local,{source:'Eserin konusu hakkında kısa özet',allowSave:true});return;}
    if(detailCache.has(book.id)){
      const cached=detailCache.get(book.id);
      showDetailsSynopsis(cached?.text||'',cached?{source:cached.source,url:cached.url,allowSave:true}:{});return;
    }
    q('#detailDescription').textContent='Kitabın konusu çevrimiçi kataloglarda aranıyor…';
    q('#detailSource').textContent='İnternet bağlantısı gereklidir.';
    detailAbort=new AbortController();
    try{
      const result=await D.findSynopsis(book,{signal:detailAbort.signal});
      if(job!==detailJob || !q('#detailsDialog').open)return;
      detailCache.set(book.id,result);
      showDetailsSynopsis(result?.text||'',result?{source:result.source,url:result.url,allowSave:true}:{});
    }catch(e){if(job===detailJob && q('#detailsDialog').open && e.name!=='AbortError')showDetailsSynopsis('');}
    finally{if(job===detailJob)detailAbort=null;}
  }
  function updateDetailFavorite(book){
    const button=q('#detailFavoriteBtn');
    button.hidden=!canEdit();
    button.textContent=book.favorite?'♥ Favorilerden Çıkar':'♡ Favorilere Ekle';
    button.setAttribute('aria-pressed',String(!!book.favorite));
  }
  async function toggleFavorite(id){
    if(!requireAdmin())return;
    const book=books.find(b=>b.id===id);if(!book)return;
    const nextFavorite=!book.favorite;
    const updated=L.sanitizeBook({...book,favorite:nextFavorite});
    const result=await publish(books.map(b=>b.id===id?updated:b),nextFavorite?'Kitap favorilere eklendi.':'Kitap favorilerden çıkarıldı.');
    if(result && detailBookId===id && q('#detailsDialog').open)updateDetailFavorite(updated);
  }
  function closeDetails(){
    ++detailJob;if(detailAbort)detailAbort.abort();detailAbort=null;detailBookId=null;detailCandidate=null;
  }
  async function saveDetailDescription(){
    if(!requireAdmin() || !detailBookId || !detailCandidate)return;
    const item=books.find(b=>b.id===detailBookId);if(!item)return;
    const updated=L.sanitizeBook({...item,description:detailCandidate});
    if(!updated)return;
    const result=await publish(books.map(b=>b.id===item.id?updated:b),'Konu açıklaması güncellendi.');
    if(result){showDetailsSynopsis(updated.description,{source:'Yönetici tarafından kaydedilen konu açıklaması'});}
  }
  async function fetchDescriptionForForm(){
    if(!requireAdmin())return;
    const {title,author,isbn}=readForm();if(!title||!author){toast('Önce kitap adı ve yazar bilgisini girin.',true);return;}
    const button=q('#descriptionFetchBtn'),hint=q('#descriptionHint');button.disabled=true;hint.textContent='Kitap konusu aranıyor…';
    try{
      const local=D.localSynopsis({title,author});const result=local?{text:local,source:'Kısa eser özeti'}:await D.findSynopsis({title,author,isbn});
      if(!q('#bookDialog').open || q('#titleField').value.trim()!==title || q('#authorField').value.trim()!==author){return;}
      if(!result){hint.textContent='Güvenilir konu açıklaması bulunamadı. Kendiniz ekleyebilirsiniz.';return;}
      const field=q('#descriptionField');if(field.value.trim() && !confirm('Mevcut konu açıklamasını katalogdaki metinle değiştirmek istiyor musunuz?'))return;
      field.value=result.text.slice(0,3000);hint.textContent=result.source+' kaynaklı öneri aktarıldı. Kaydetmeden önce kontrol edin.';
    }catch(e){hint.textContent='Konu bilgisi getirilemedi; elle ekleyebilirsiniz.';}
    finally{button.disabled=false;}
  }
  function renderStats(){
    const stats=[['▤',countOwned(),'Kitaplığımda',''],['◇',books.filter(b=>b.status==='reading').length,'Okuyorum','blue'],['♡',books.filter(b=>b.status==='wishlist').length,'Alacaklarım','gold'],['✓',books.filter(b=>b.status==='finished').length,'Okudum','pink']];
    el.stats.innerHTML=stats.map(([icon,num,title,color])=>`<div class="stat-card"><div class="stat-icon ${color}">${icon}</div><div><strong>${num}</strong><span>${title}</span></div></div>`).join('');
  }
  function renderFeatured(){
    const selection=books.filter(L.isOwned).sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite)).slice(0,12);el.featured.innerHTML=selection.map(bookCard).join('');
    if(!selection.length)el.featured.innerHTML='<p>Henüz kitap eklenmedi.</p>';
  }
  function matchTerm(b,search){const s=L.norm(search);return !s || [b.title,b.author,b.isbn,b.series,b.shelf,b.publisher].some(x=>L.norm(x).includes(s));}
  function renderLibrary(){
    const query=q('#librarySearch').value,filter=q('#libraryFilter').value,sort=q('#librarySort').value;
    let list=books.filter(b=>(!!token || L.isOwned(b)) && matchTerm(b,query) && (filter==='all'||filter===b.status));
    list.sort((a,b)=>sort==='newest' ? String(b.addedAt).localeCompare(String(a.addedAt)) : L.norm(a[sort==='author'?'author':'title']).localeCompare(L.norm(b[sort==='author'?'author':'title']),'tr'));
    q('#resultCount').textContent=`${list.length} kitap görüntüleniyor · toplam ${books.length} kayıt`;
    el.books.innerHTML=list.map(bookCard).join('');q('#libraryEmpty').hidden=!!list.length;
  }
  function renderFavorites(){
    const search=q('#favoriteSearch').value,sort=q('#favoriteSort').value;
    const list=books.filter(b=>b.favorite && matchTerm(b,search));
    list.sort((a,b)=>sort==='newest'?String(b.addedAt).localeCompare(String(a.addedAt)):
      L.norm(a[sort==='author'?'author':'title']).localeCompare(L.norm(b[sort==='author'?'author':'title']),'tr'));
    q('#favoriteResultCount').textContent=`${list.length} favori görüntüleniyor · toplam ${books.filter(b=>b.favorite).length} favori`;
    el.favorites.innerHTML=list.map(bookCard).join('');
    q('#favoriteEmpty').hidden=!!list.length;
    q('#favoriteEmpty h3').textContent=search.trim()?'Bu aramayla eşleşen favori bulunamadı.':'Henüz favori kitap yok.';
    q('#favoriteEmpty p').textContent=search.trim()?'Arama ifadenizi değiştirin veya temizleyin.':'Kitaplığım ekranındaki bir kitabın kapağının sağ üstündeki kalbe dokunarak favorilere ekleyebilirsiniz.';
    q('#favoriteCount').textContent=String(books.filter(b=>b.favorite).length);
  }
  function renderWishlist(){
    const list=books.filter(b=>b.status==='wishlist');el.wish.innerHTML=list.map(bookCard).join('');q('#wishlistEmpty').hidden=!!list.length;
  }
  function renderAll(){renderStats();renderFeatured();renderLibrary();renderFavorites();renderWishlist();renderCheck(q('#quickInput').value,'',el.quick);renderCheck(q('#checkInput').value,q('#authorCheckInput').value,el.full);renderShop();}
  function openDialog(id){const d=q('#'+id);if(d&&!d.open)d.showModal();}
  function closeDialog(id){const d=q('#'+id);if(d&&d.open)d.close();if(id==='scanDialog')stopScan();}

  function getShopInput(){return {title:q('#shopTitle').value.trim(),author:q('#shopAuthor').value.trim(),isbn:q('#shopIsbn').value.trim()};}
  function updateShopInput({title='',author='',isbn=''}={}){
    q('#shopTitle').value=title;q('#shopAuthor').value=author;q('#shopIsbn').value=isbn;
    shopOverride=false;q('#shopOverride').checked=false;
    setPage('shop');renderShop();q('#shopTitle').focus();
  }
  function renderShop(){
    const list=q('#shopWishlist');if(!list)return;
    const picks=books.filter(b=>b.status==='wishlist').sort((a,b)=>String(b.addedAt).localeCompare(String(a.addedAt)));
    list.innerHTML=picks.length?picks.map(b=>`<div class="shop-wish-item">
      <div class="shop-wish-cover">${b.cover?`<img src="./${escapeHTML(b.cover)}" alt="${escapeHTML(b.title)} kitap kapağı" loading="lazy">`:'📖'}</div>
      <div class="shop-wish-info"><strong>${escapeHTML(b.title)}</strong><span>${escapeHTML(b.author||'Yazar belirtilmedi')}</span></div>
      <div class="shop-wish-actions"><button class="btn outline" type="button" data-shop-book="${escapeHTML(b.id)}">🛍 Mağazada Ara</button><button class="btn subtle" type="button" data-shop-received="${escapeHTML(b.id)}">✓ Teslim Aldım</button></div>
    </div>`).join(''):'<p class="shop-empty-wish">Alacaklarım listesi boş. Kitap eklerken durumunu “Alacaklarım” olarak seçebilirsiniz.</p>';
    const book=getShopInput(),term=S.bookQuery(book),warning=q('#shopWarning'),stores=q('#shopStores');
    const comparison=S.compare(books,book,L),conflict=comparison.owned;
    q('#shopOverrideWrap').hidden=!conflict;
    const m=comparison.matches[0];
    let cls='neutral',title='Aramaya hazır',message='Kitap adı, yazar veya ISBN girin; mevcut kitaplığınızdaki eşleşmeleri önce kontrol edelim.';
    if(comparison.kind==='owned'){
      cls='danger';title='⚠ BU KİTAP ZATEN KİTAPLIĞINDA!';
      message=`${conflict.book.title} — ${conflict.book.author||'Yazar belirtilmedi'} (${STATUS[conflict.book.status]||'Kayıtlı'}, ${conflict.book.copies||1} adet). Aynı kitabı tekrar almamak için kontrol edin.`;
    } else if(comparison.kind==='wishlist'){
      cls='warn';title='♡ BU KİTAP ALACAKLARIM LİSTENDE';message=`${m.book.title} — Henüz kitaplığına alınmış olarak işaretlenmemiş.`;
    } else if(comparison.kind==='similar'){
      cls='warn';title='⚠ BENZER KİTAP VEYA SERİ BULUNDU';message=`${m.book.title} — ${m.book.author||'Yazar belirtilmedi'}. Yazar, cilt ve ISBN bilgilerini karşılaştırın.`;
    } else if(term){
      cls='ok';title='✓ KİTAPLIKTA KESİN EŞLEŞME YOK';message='Bu sorgu için birebir kayıt görünmüyor. Eksik kayıtlar veya farklı baskılar olabilir.';
    }
    warning.className='shop-warning '+cls;
    warning.innerHTML=`<strong>${escapeHTML(title)}</strong><p>${escapeHTML(message)}</p>`;
    const blocked=!!conflict&&!shopOverride;
    stores.innerHTML=S.STORES.map(shop=>{
      const safeUrl=term?S.storeURL(shop.id,book):'';
      const action=blocked?'<button type="button" class="btn outline" disabled>Önce uyarıyı onayla</button>':(term?`<a class="btn outline" target="_blank" rel="noopener noreferrer" href="${escapeHTML(safeUrl)}">Mağazada Ara ↗</a>`:'<button type="button" class="btn outline" disabled>Kitap seçin</button>');
      return `<article class="shop-store"><div class="shop-store-icon" aria-hidden="true">${shop.icon}</div><strong>${escapeHTML(shop.name)}</strong><small>${escapeHTML(shop.tagline)}</small>${action}</article>`;
    }).join('');
  }
  async function markReceived(id){
    if(!requireAdmin())return;
    const item=books.find(b=>b.id===id && b.status==='wishlist');
    if(!item)return;
    if(!confirm(`“${item.title}” kitabını teslim aldınız mı?\n\nOnaylarsanız Alacaklarım listesinden kaldırılır ve Kitaplığımda durumuna geçirilir.`))return;
    const next=books.map(b=>b.id===id?L.sanitizeBook({...b,status:'owned'}):b);
    await publish(next,'Kitap teslim alındı olarak işaretlendi.');
  }
  function shopLinks(qText){
    const query=encodeURIComponent(qText);
    return `<a href="https://www.google.com/search?q=${encodeURIComponent('site:kitapyurdu.com '+qText)}" target="_blank" rel="noopener noreferrer">Kitapyurdu'nda ara ↗</a><a href="https://www.google.com/search?q=${encodeURIComponent('site:dr.com.tr '+qText)}" target="_blank" rel="noopener noreferrer">D&R'da ara ↗</a>`;
  }
  function renderCheck(value,author,target){
    if(!target)return;
    const query=String(value||'').trim();
    if(!query||query.length<2){target.innerHTML=target===el.quick?'<div class="empty-check">Kitap adını veya ISBN numarasını yaz. Sahip olduğun kitaplar ve benzer başlıklar burada gösterilir.</div>':'';return;}
    const hits=L.matchBooks(books,query,author);
    const first=hits[0]; const foundOwned=hits.find(x=>['isbn','exact'].includes(x.match)&&L.isOwned(x.book));
    let title,details,kind,icon;
    if(foundOwned){
      kind='';icon='✓';title='BU KİTAP ZATEN KİTAPLIĞINDA!';
      details=`<b>${escapeHTML(foundOwned.book.title)}</b>${foundOwned.book.author?' · '+escapeHTML(foundOwned.book.author):''} — ${foundOwned.book.copies} adet. Tekrar satın almadan önce kontrol et.`;
    } else if(first && ['isbn','exact'].includes(first.match)){
      kind='warn';icon='♡';title='BU KİTAP ALACAKLARIM LİSTENDE';details=`${escapeHTML(first.book.title)} · Henüz sahip olduğun bir kitap olarak işaretlenmemiş.`;
    } else if(hits.length){
      kind='warn';icon='!';title='BENZER KİTAP / SERİ TESPİT EDİLDİ';details='Tam eşleşme bulunmadı. Aşağıdaki benzer kitapların farklı seri ciltleri veya baskılar olabileceğini kontrol et.';
    } else {
      kind='unknown';icon='?';title='MEVCUT KAYITLARDA BULUNAMADI';details='Yayımlanmış kitaplıkta eşleşme yok. Bu sonuç, kitabın kesinlikle sende olmadığı anlamına gelmez.';
    }
    const content=`<div class="match-alert ${kind}"><div class="match-icon">${icon}</div><div><strong>${title}</strong><p>${details}</p>${hits.length?`<p>${hits.slice(0,4).map(h=>`<span style="display:inline-block;margin:4px 7px 0 0">${h.match==='series'?'Seri: ':h.match==='similar'?'Benzer: ':''}${escapeHTML(h.book.title)} (${STATUS[h.book.status]||'Kayıtlı'})</span>`).join('')}</p>`:''}</div></div>`;
    target.innerHTML=content;
    if(target===el.full) {
      const actions=q('#fullResults');
      const links=document.createElement('p');links.className='muted';links.style.marginTop='13px';links.style.fontSize='11px';
      links.innerHTML=`Çevrimiçi arama: ${shopLinks(`${query} ${author||''}`)}`;
      links.querySelectorAll('a').forEach(a=>{a.style.marginRight='18px';a.style.color='#159f8b';a.style.fontWeight='800';});
      actions.append(links);
      const navigate=document.createElement('button');navigate.type='button';navigate.className='btn outline';navigate.dataset.shopFromCheck='1';navigate.textContent='🛍 Tüm kitapçıları karşılaştır';navigate.style.marginTop='12px';actions.append(navigate);
    }
  }
  function openBook(b=null,wish=false){
    if(!requireAdmin())return;
    resetCoverPicker();
    editingId=b?.id||null;defaultAddStatus=wish?'wishlist':'owned';q('#bookDialogTitle').textContent=b?'Kitabı Düzenle':(wish?'Alacaklarıma Ekle':'Yeni Kitap Ekle');
    q('#bookForm').reset();const values=b||{status:defaultAddStatus,copies:1,format:'basılı',favorite:false};
    q('#favoriteField').checked=!!values.favorite;
    for(const key of ['title','author','isbn','series','volume','status','copies','format','shelf','publisher','notes','description']) {
      const field=q('#bookForm').elements.namedItem(key);
      if(field)field.value=values[key]??'';
    }
    q('#formDuplicate').innerHTML='';q('#isbnTip').textContent='';q('#descriptionHint').textContent='Kayıtlı açıklama, kapak detaylarında herkese açık olarak görüntülenir.';openDialog('bookDialog');q('#titleField').focus();
  }
  function readForm(){
    const elements=q('#bookForm').elements;
    const obj={};for(const key of ['title','author','isbn','series','volume','status','copies','format','shelf','publisher','notes','description'])obj[key]=elements.namedItem(key).value.trim();
    obj.favorite=elements.namedItem('favorite').checked;
    return obj;
  }
  function candidateMatches(title,isbn,author,excludeId){
    const hits=[...(isbn?L.matchBooks(books,isbn,author,excludeId):[]),...(title?L.matchBooks(books,title,author,excludeId):[])];
    const seen=new Set();return hits.filter(x=>{if(seen.has(x.book.id))return false;seen.add(x.book.id);return true;});
  }
  function duplicateHint(){
    const info=readForm(),isbn=info.isbn;
    q('#isbnTip').textContent=isbn? (L.validISBN(isbn)?'✓ Geçerli ISBN':'⚠ ISBN-10 veya ISBN-13 kontrol basamağı geçersiz'):'';
    const hits=candidateMatches(info.title,info.isbn,info.author,editingId);
    const exact=hits.find(h=>['isbn','exact'].includes(h.match));
    const partial=hits.find(h=>h.match==='similar'||h.match==='series');
    const hint=q('#formDuplicate');
    if(exact)hint.innerHTML=`<div class="form-alert ${L.isOwned(exact.book)?'owned':''}">⚠ <b>Benzer kayıt zaten var:</b> ${escapeHTML(exact.book.title)} (${STATUS[exact.book.status]}). Satın almadan önce kontrol et.</div>`;
    else if(partial)hint.innerHTML=`<div class="form-alert">Seri/benzer kitap tespit edildi: ${escapeHTML(partial.book.title)}. Cilt numarasını kontrol et.</div>`;
    else hint.innerHTML='';
  }
  async function fileBytes(file){
    // Safari fallback: older iPhones might not provide createImageBitmap.
    let objectURL=null;
    const image=typeof createImageBitmap==='function' ? await createImageBitmap(file) : await new Promise((resolve,reject)=>{
      const img=new Image();objectURL=URL.createObjectURL(file);
      img.onload=()=>resolve(img);img.onerror=()=>{URL.revokeObjectURL(objectURL);objectURL=null;reject(Error('Kapak görseli okunamadı.'));};
      img.src=objectURL;
    });
    try{
      const canvas=document.createElement('canvas');const scale=Math.min(1,460/image.width,680/image.height);
      canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Kapak dönüştürülemedi.')),'image/webp',.74));
      if(blob.size>240000)throw Error('Kapağın boyutu çok büyük. Daha küçük görüntü seçin.');
      return {bytes:new Uint8Array(await blob.arrayBuffer()),extension:blob.type==='image/webp'?'webp':blob.type==='image/png'?'png':'jpg'};
    }finally{if(image.close)image.close();if(objectURL)URL.revokeObjectURL(objectURL);}
  }
  async function saveBook(e){
    e.preventDefault();if(!requireAdmin())return;
    if(coverBusy){toast('Kapak bilgilerinin okunması tamamlanınca kaydedebilirsiniz.',true);return;}
    const raw=readForm();
    if(!raw.title){toast('Kitap adı zorunludur.',true);q('#titleField').focus();return;}
    if(!raw.author){toast('Yazar adı eksik. Net bir kapak çekin veya yazar bilgisini kontrol ederek girin.',true);q('#authorField').focus();return;}
    if(raw.isbn && !L.validISBN(raw.isbn)){toast('ISBN kontrol basamağı geçersiz.',true);return;}
    const current=editingId?books.find(b=>b.id===editingId):null;
    if(editingId&&!current){toast('Düzenlenecek kitap bulunamadı.',true);return;}
    const data=L.sanitizeBook({...raw,id:editingId||L.uniqueId(),addedAt:current?.addedAt||new Date().toISOString(),needsReview:current?.needsReview||false,source:current?.source||'manual'});
    if(!data){toast('Geçersiz kitap bilgisi.',true);return;}
    const exact=candidateMatches(data.title,data.isbn,data.author,editingId).find(m=>['exact','isbn'].includes(m.match));
    if(exact && !confirm(`Bu kitap zaten kayıtlı: ${exact.book.title}\nYine de ayrı bir kayıt oluşturmak istiyor musunuz?`))return;
    if(current){data.cover=current.cover;data.source=current.source;}
    const submit=q('#bookForm button[type=submit]');submit.disabled=true;submit.textContent='GitHub’a kaydediliyor...';
    try{
      if(coverFile){
        const compressed=await fileBytes(coverFile);
        // The catalog is committed only after the cover upload succeeds.
        const path=await G.uploadCover(config,token,data.id,compressed.bytes,compressed.extension);
        data.cover=path;data.source='manual';
      }
      const next=[...books];if(current)next[next.findIndex(b=>b.id===current.id)]=data;else next.unshift(data);
      const ok=await publish(next,current?'Kitap güncellendi.':'Yeni kitap eklendi.');
      if(ok){resetCoverPicker();closeDialog('bookDialog');}
    }catch(e){toast('Kapak yükleme hatası: '+e.message,true);}
    finally{submit.disabled=false;submit.textContent='Kaydet';}
  }
  async function removeBook(id){if(!requireAdmin())return;const b=books.find(x=>x.id===id);if(!b)return;
    if(!confirm(`"${b.title}" kaydını GitHub kitaplığından silmek istiyor musunuz?`))return;
    await publish(books.filter(x=>x.id!==id),'Kitap silindi.');
  }
  function resetCoverPicker(){
    ++coverJob;coverBusy=false;coverFile=null;autoFields={};
    if(coverImageURL){URL.revokeObjectURL(coverImageURL);coverImageURL=null;}
    q('#coverInput').value='';q('#coverCameraInput').value='';
    q('#coverPreview').removeAttribute('src');
    q('#coverPreviewWrap').hidden=true;q('#coverFeedback').hidden=true;
    q('#coverStatus').textContent='';q('#coverStatus').classList.remove('ocr-warning');
    q('#bookForm button[type=submit]').disabled=false;
    qa('.cover-action').forEach(x=>x.classList.remove('is-processing'));
    qa('.form-input.is-autofilled').forEach(x=>x.classList.remove('is-autofilled'));
  }
  function fillCoverFields(info, initialValues){
    const filled=[];
    for(const [key,id,label] of [['title','titleField','Kitap adı'],['author','authorField','Yazar'],['isbn','isbnField','ISBN'],['publisher','publisherField','Yayınevi'],['series','seriesField','Seri'],['volume','volumeField','Cilt']]){
      const field=q('#'+id);const next=String(info[key]||'').trim();
      if(!next)continue;
      // The user's manual edits (including edits made while OCR is running) take priority.
      // A new photo may replace only values that the previous photo itself filled.
      const old=String(initialValues[id]||'');
      if(field.value.trim()!==old.trim())continue;
      if(old.trim() && old!==autoFields[id])continue;
      field.value=next;field.classList.add('is-autofilled');autoFields[id]=next;filled.push(label);
    }
    duplicateHint();return filled;
  }
  async function handleCover(file){
    if(!requireAdmin()||!file)return;
    const supported=['image/png','image/jpeg','image/webp','image/avif'];
    if(!supported.includes(file.type) || file.size>12*1024*1024){
      toast('Lütfen en fazla 12 MB boyutunda JPG, PNG veya WebP kapak fotoğrafı seçin. iPhone HEIC dosyasını JPG olarak paylaşabilirsiniz.',true);return;
    }
    // Capture current form values before processing to avoid overwriting manual edits.
    const initialValues={};
    ['titleField','authorField','isbnField','publisherField','seriesField','volumeField'].forEach(id=>initialValues[id]=q('#'+id).value);
    // Reset the previous image without losing which fields were filled by the previous photo.
    const previousAutoFields={...autoFields};
    // A new cover must not inherit title/author/ISBN from an earlier recognized photo.
    // Values changed by the user are never cleared.
    for(const [id,value] of Object.entries(previousAutoFields)){
      if(q('#'+id).value===value){q('#'+id).value='';initialValues[id]='';q('#'+id).classList.remove('is-autofilled');}
    }
    resetCoverPicker();autoFields={};duplicateHint();
    const job=++coverJob;coverFile=file;coverBusy=true;
    coverImageURL=URL.createObjectURL(file);
    q('#coverPreview').src=coverImageURL;
    q('#coverPreviewWrap').hidden=false;q('#coverFeedback').hidden=false;
    const status=q('#coverStatus');
    status.textContent='Kapak okunuyor... İlk kullanımda Türkçe/İngilizce dil dosyaları indirilir.';
    qa('.cover-action').forEach(x=>x.classList.add('is-processing'));
    q('#bookForm button[type=submit]').disabled=true;
    try{
      const result=await OCR.recognize(file,progress=>{
        if(job===coverJob)status.textContent=`Kapak üzerindeki yazılar taranıyor: %${progress}`;
      });
      if(job!==coverJob || !q('#bookDialog').open)return;
      const detectedText=typeof result==='string'?result:result?.text||'';
      if(!detectedText.trim()){
        status.textContent='⚠ Kitap adı ve yazar okunamadı. Kapağı dik, net ve ışık yansıması olmadan yeniden çekin.';return;
      }
      const guess=OCR.chooseText(result,books,L);
      let info=guess;
      if(!guess.matchedId){
        status.textContent='Başlık ve yazar kitap kataloglarıyla doğrulanıyor...';
        const catalog=await OCR.searchCatalog(result,books,L);
        if(catalog){
          // Replace only fields that the catalog actually corroborated.
          info={...guess,...Object.fromEntries(Object.entries(catalog).filter(([,value])=>value!==' '&&value!==''&&value!=null))};
          if(!catalog.author && guess.author)info.author=guess.author;
        }
      }
      if(job!==coverJob || !q('#bookDialog').open)return;
      const filled=fillCoverFields(info,initialValues);
      const titleNow=q('#titleField').value.trim(),authorNow=q('#authorField').value.trim();
      const both=!!titleNow&&!!authorNow;
      const verified=['known','known+author','isbn','catalog-verified'].includes(info.confidence);
      status.classList.toggle('ocr-warning',!both||!verified);
      if(both&&info.seriesAmbiguous){
        status.textContent='⚠ Kitap serisi ve yazarı bulundu; hangi cilt olduğu kapakta kesin okunamadı. Cilt numarasını kontrol edin.';
      }else if(both){
        status.textContent=(verified?'✓ Başlık ve yazar otomatik dolduruldu ve katalogla eşleştirildi.':
          '✓ Başlık ve yazar otomatik dolduruldu (OCR tahmini).')+
          ' Kaydetmeden önce ikisini de kontrol edin.';
      }else if(titleNow&&!authorNow){
        status.textContent='⚠ Kitap adı otomatik dolduruldu ancak yazar kapağından güvenilir biçimde okunamadı. ' +
          'Yazarın da görünmesini sağlayarak yeniden çekin veya yazar alanını tamamlayın.';
      }else if(!titleNow&&authorNow){
        status.textContent='⚠ Yazar tespit edildi ancak kitap adı okunamadı. Daha net bir ön kapak fotoğrafı çekin.';
      }else{
        status.textContent='⚠ Başlık ve yazar belirlenemedi. Kapağı daha yakından ve düz açıyla yeniden çekin.';
      }
      if(!filled.length&&both&&initialValues.titleField)status.textContent+=' Önceden yazdığınız bilgiler korunmuştur.';
    }catch(e){
      if(job===coverJob)status.textContent='Kapak tanınamadı: '+e.message+' Daha net fotoğraf deneyin veya elle girin.';
    }finally{
      if(job===coverJob){coverBusy=false;q('#bookForm button[type=submit]').disabled=false;
        qa('.cover-action').forEach(x=>x.classList.remove('is-processing'));
      }
    }
  }
  function downloadFile(filename,type,contents){
    const blob=new Blob([contents],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  function stamp(){return new Date().toISOString().slice(0,10);}
  function exportJSON(){downloadFile(`TaiSoft_Kitapligim_${stamp()}.json`,'application/json;charset=utf-8',JSON.stringify({app:'TaiSoft Kitaplığım',version:1,exportedAt:new Date().toISOString(),books},null,2));toast('JSON yedeği indirildi.');}
  function exportCSV(){downloadFile(`TaiSoft_Kitapligim_${stamp()}.csv`,'text/csv;charset=utf-8',L.toCSV(books));toast('Excel uyumlu CSV oluşturuldu.');}
  async function importFile(file){
    if(!file)return;
    try {
      if(file.size>12*1024*1024)throw new Error('En fazla 12 MB dosya içe aktarılabilir.');
      const text=await file.text();
      let incoming;
      if(file.name.toLowerCase().endsWith('.csv')) incoming=L.parseCSV(text);
      else {const parsed=JSON.parse(text);incoming=Array.isArray(parsed)?parsed:parsed.books;}
      if(!Array.isArray(incoming))throw new Error('Dosyada bir kitap listesi bulunamadı.');
      if(incoming.length>20000)throw new Error('Bir seferde en fazla 20.000 kayıt alınabilir.');
      if(!requireAdmin())return;
      const result=L.mergeBooks(books,incoming);
      if(!result.added){toast(`Yeni kayıt yok. ${result.skipped} tekrar/geçersiz satır atlandı.`);return;}
      if(await publish(result.books,`${result.added} kitap içe aktarıldı. ${result.skipped} kayıt atlandı.`))closeDialog('dataDialog');
    }catch(e){toast('İçe aktarma hatası: '+e.message,true);}
  }
  async function isbnLookup(){
    if(!requireAdmin())return;
    const isbn=L.cleanISBN(q('#isbnField').value);
    if(!L.validISBN(isbn)){toast('Önce geçerli bir ISBN girin.',true);return;}
    const btn=q('#isbnLookupBtn');btn.disabled=true;btn.textContent='Kitap bilgileri getiriliyor...';
    try{
      const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),8500);
      let r;try{r=await fetch('https://openlibrary.org/search.json?isbn='+encodeURIComponent(isbn)+'&limit=1&fields=title,author_name,isbn,publisher,first_publish_year',{signal:controller.signal});}finally{clearTimeout(timer);}
      if(!r.ok)throw Error('Katalog isteği başarısız ('+r.status+').');
      const data=await r.json();const b=data.docs?.[0];if(!b){toast('ISBN için katalog kaydı bulunamadı. Elle giriş yapabilirsiniz.');return;}
      if(!q('#titleField').value)q('#titleField').value=b.title||'';
      if(!q('#authorField').value)q('#authorField').value=b.author_name?.[0]||'';
      if(!q('#publisherField').value)q('#publisherField').value=b.publisher?.[0]||'';
      duplicateHint();toast('Kitap bilgileri Open Library kaynağından getirildi.');
    }catch(e){toast('Bilgi getirilemedi. İnternet bağlantısını kontrol edin; elle giriş kullanılabilir.',true);}
    finally{btn.disabled=false;btn.textContent='↗ ISBN\'den Kitap Bilgilerini Getir (çevrimiçi)';}
  }
  function stopScan(){scanActive=false;scanRequest++;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}q('#scanVideo').srcObject=null;}
  async function startScan(){
    openDialog('scanDialog');q('#scanMessage').textContent='Kamera başlatılıyor...';
    if(!('BarcodeDetector' in window)){q('#scanMessage').textContent='Bu tarayıcı barkod algılamayı desteklemiyor. ISBN numarasını klavyeden girebilirsiniz.';return;}
    if(!navigator.mediaDevices?.getUserMedia){q('#scanMessage').textContent='Kamera erişimi desteklenmiyor. GitHub Pages HTTPS adresini açın veya numarayı elle yazın.';return;}
    try{
      const formats=await BarcodeDetector.getSupportedFormats();
      const supported=['ean_13','ean_8','upc_a'].filter(x=>formats.includes(x));
      if(!supported.length)throw Error('Barkod biçimi desteklenmiyor');
      const detector=new BarcodeDetector({formats:supported});
      stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}});
      if(!q('#scanDialog').open){stopScan();return;}
      q('#scanVideo').srcObject=stream;await q('#scanVideo').play();
      q('#scanMessage').textContent='ISBN barkodunu kameraya gösterin.';scanActive=true;const thisRequest=++scanRequest;
      let last=0;
      const loop=async(ts)=>{
        if(!scanActive||scanRequest!==thisRequest)return;
        if(ts-last>220){last=ts;try{
          const codes=await detector.detect(q('#scanVideo'));
          for(const c of codes){const val=L.cleanISBN(c.rawValue);
            if(L.validISBN(val)){
              const active=page==='check'?q('#checkInput'):q('#quickInput');active.value=val;
              closeDialog('scanDialog');renderCheck(val,'',page==='check'?el.full:el.quick);
              toast('ISBN barkod okundu.');return;
            }
          }
        }catch(e){} }
        requestAnimationFrame(loop);
      };requestAnimationFrame(loop);
    }catch(e){q('#scanMessage').textContent='Kamera açılamadı. Kamera iznini kontrol edin veya ISBN numarasını elle girin.';stopScan();}
  }
  async function install(){
    if(installEvent){try{await installEvent.prompt();const result=await installEvent.userChoice;installEvent=null;if(result.outcome==='accepted')closeDialog('installDialog');}catch(e){toast('Yükleme istemi açılamadı; tarayıcı menüsünü kullanın.',true);}}
    else openDialog('installDialog');
  }
  function bind(){
    qa('[data-page]').forEach(btn=>btn.addEventListener('click',()=>setPage(btn.dataset.page)));
    qa('[data-go]').forEach(btn=>btn.addEventListener('click',()=>setPage(btn.dataset.go)));
    qa('[data-open-add]').forEach(btn=>btn.addEventListener('click',()=>openBook()));
    qa('[data-close]').forEach(btn=>btn.addEventListener('click',()=>{if(btn.dataset.close==='bookDialog')resetCoverPicker();closeDialog(btn.dataset.close);}));
    qa('.dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close();}));
    q('#bookDialog').addEventListener('close',resetCoverPicker);
    q('#detailsDialog').addEventListener('close',closeDetails);
    q('#detailEditBtn').addEventListener('click',()=>{const id=detailBookId;closeDialog('detailsDialog');if(requireAdmin()){const b=books.find(x=>x.id===id);if(b)openBook(b);}});
    q('#detailSaveDescription').addEventListener('click',saveDetailDescription);
    q('#detailFavoriteBtn').addEventListener('click',()=>{if(detailBookId)toggleFavorite(detailBookId);});
    q('#detailShopBtn').addEventListener('click',()=>{if(!requireAdmin())return;const b=books.find(x=>x.id===detailBookId);if(!b)return;closeDialog('detailsDialog');updateShopInput(b);});
    q('#descriptionFetchBtn').addEventListener('click',fetchDescriptionForForm);
    q('#scanDialog').addEventListener('close',stopScan);
    q('#menuBtn').addEventListener('click',()=>q('#sidebar').classList.toggle('open'));
    q('#backupNav').addEventListener('click',()=>{if(requireAdmin())openDialog('dataDialog');});
    q('#installNav').addEventListener('click',install);
    q('#installPromptBtn').addEventListener('click',install);
    q('#wishAddBtn').addEventListener('click',()=>openBook(null,true));
    ['shopTitle','shopAuthor','shopIsbn'].forEach(id=>q('#'+id).addEventListener('input',()=>{shopOverride=false;q('#shopOverride').checked=false;renderShop();}));
    q('#shopCheckBtn').addEventListener('click',renderShop);
    q('#shopResetBtn').addEventListener('click',()=>updateShopInput());
    q('#shopOverride').addEventListener('change',e=>{shopOverride=!!e.target.checked;renderShop();});
    q('#librarySearch').addEventListener('input',renderLibrary);
    q('#libraryFilter').addEventListener('change',renderLibrary);
    q('#librarySort').addEventListener('change',renderLibrary);
    q('#favoriteSearch').addEventListener('input',renderFavorites);
    q('#favoriteSort').addEventListener('change',renderFavorites);
    q('#quickInput').addEventListener('input',e=>renderCheck(e.target.value,'',el.quick));
    q('#quickInput').addEventListener('keydown',e=>{if(e.key==='Enter'){setPage('check');q('#checkInput').focus();}});
    q('#quickCheckBtn').addEventListener('click',()=>setPage('check'));
    q('#checkInput').addEventListener('input',()=>renderCheck(q('#checkInput').value,q('#authorCheckInput').value,el.full));
    q('#authorCheckInput').addEventListener('input',()=>renderCheck(q('#checkInput').value,q('#authorCheckInput').value,el.full));
    q('#fullCheckBtn').addEventListener('click',()=>renderCheck(q('#checkInput').value,q('#authorCheckInput').value,el.full));
    q('#bookForm').addEventListener('submit',saveBook);
    q('#coverInput').addEventListener('change',e=>handleCover(e.target.files?.[0]));
    q('#coverCameraInput').addEventListener('change',e=>handleCover(e.target.files?.[0]));
    q('#adminLoginBtn').addEventListener('click',()=>{q('#loginError').hidden=true;q('#githubToken').value='';q('#repoInfo').textContent=config?`${config.owner}/${config.repo} · Yönetici: @${config.adminGithubUsername}`:'GitHub deposu algılanamadı. assets/config.js dosyasını düzenleyin.';openDialog('adminDialog');});
    q('#adminLogoutBtn').addEventListener('click',adminLogout);
    q('#githubAuthBtn').addEventListener('click',adminLogin);
    q('#githubToken').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();adminLogin();}});
    q('#shareBtn').addEventListener('click',share);
    ['titleField','authorField','isbnField','seriesField','volumeField','publisherField'].forEach(id=>q('#'+id).addEventListener('input',e=>{e.target.classList.remove('is-autofilled');duplicateHint();}));
    document.addEventListener('click',e=>{
      const fromShop=e.target.closest('[data-shop-book]');if(fromShop){if(!requireAdmin())return;const b=books.find(x=>x.id===fromShop.dataset.shopBook);if(b)updateShopInput(b);return;}
      const received=e.target.closest('[data-shop-received]');if(received){markReceived(received.dataset.shopReceived);return;}
      const shopFromCheck=e.target.closest('[data-shop-from-check]');if(shopFromCheck){if(requireAdmin())updateShopInput({title:q('#checkInput').value,author:q('#authorCheckInput').value});return;}
      const favorite=e.target.closest('[data-favorite]');if(favorite){toggleFavorite(favorite.dataset.favorite);return;}
      const detail=e.target.closest('[data-detail]');if(detail){const b=books.find(x=>x.id===detail.dataset.detail);if(b)openDetails(b);return;}
      const edit=e.target.closest('[data-edit]');if(edit){if(!requireAdmin())return;const b=books.find(b=>b.id===edit.dataset.edit);if(b)openBook(b);return;}
      const remove=e.target.closest('[data-remove]');if(remove && requireAdmin())removeBook(remove.dataset.remove);
    });
    q('#isbnLookupBtn').addEventListener('click',isbnLookup);
    q('#exportJsonBtn').addEventListener('click',exportJSON);
    q('#exportCsvBtn').addEventListener('click',exportCSV);
    q('#importBtn').addEventListener('click',()=>q('#importFile').click());
    q('#importFile').addEventListener('change',async e=>{await importFile(e.target.files[0]);e.target.value='';});
    q('#resetBtn').addEventListener('click',async()=>{
      if(!requireAdmin())return;
      if(!confirm('UYARI: GitHub kitaplığınız 57 başlangıç kitabıyla değiştirilecek. Önce JSON yedeği alın. Devam edilsin mi?'))return;
      if(await publish(initialBooks(),'Başlangıç kataloğu yüklendi.'))closeDialog('dataDialog');
    });
    q('#scanBtn').addEventListener('click',startScan);q('#stopScanBtn').addEventListener('click',()=>closeDialog('scanDialog'));
    q('#themeBtn').addEventListener('click',()=>{document.body.classList.toggle('dark');try{localStorage.setItem(KEY+'_theme',document.body.classList.contains('dark')?'dark':'light');}catch(e){}});
    window.addEventListener('online',updateConnection);window.addEventListener('offline',updateConnection);
    window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;});
    window.addEventListener('appinstalled',()=>{installEvent=null;toast('Uygulama cihaza yüklendi.');});
  }
  function updateConnection(){const node=q('#connection');node.innerHTML=navigator.onLine?'<span class="dot"></span> Çevrimiçi':'<span class="dot" style="background:#e4b46a"></span> Çevrimdışı';}
  function registerSW(){
    if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost' || location.hostname==='127.0.0.1')){
      window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(e=>console.warn('Service worker etkinleştirilemedi:',e)));
    }
  }
  books=initialBooks();
  try{if(localStorage.getItem(KEY+'_theme')==='dark')document.body.classList.add('dark');}catch(e){}
  bind();updateConnection();setAdminUI();renderAll();
  if(Session.load(config))restoreAdminSession();else refreshLibrary();
  registerSW();
  // If connectivity was missing during page load, verify saved credentials once
  // online. Until verification, the visitor/read-only permission remains active.
  window.addEventListener('online',()=>{if(!token && !restoringSession && Session.load(config))restoreAdminSession();});
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && !token && navigator.onLine && !restoringSession){
      if(Session.load(config))restoreAdminSession();else refreshLibrary();
    }
  });
})();
