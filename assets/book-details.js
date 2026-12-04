/* Tai_Soft Kitaplığım v2.3 — book detail topics, catalog verification, curated public-domain-safe original briefs. */
(function (root,factory){
  const api=factory(typeof module==='object' && module.exports?require('./logic.js'):root.TaiLogic);
  if(typeof module==='object' && module.exports)module.exports=api;
  root.TaiBookDetails=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(L){
 'use strict';
 // Original short descriptions for confidently identifiable works, not lifted from published blurbs.
 const SELECTED={
  'Cimri|Molière':'Paraya tutkuyla bağlı Harpagon, servetini kaybetme korkusuyla çocuklarının evlilik kararlarına bile karışır. Oyun, cimriliğin aile ilişkilerini ve insan davranışlarını nasıl biçimlendirdiğini mizahla anlatır.',
  'Ecce Homo|Friedrich Nietzsche':'Nietzsche bu eserinde kendi yaşamına, yazarlığına ve düşünce dünyasına dönerek kitaplarının nasıl ortaya çıktığını tartışır. Otobiyografik ve felsefi anlatı, yazarın kendini değerlendirme girişimidir.',
  'Kumarbaz|Fyodor Dostoyevski':'Bir Avrupa kaplıca kentinde geçen roman, Aleksey İvanoviç’in rulet tutkusu, aşkı ve çevresindeki insanların para ilişkileri üzerinden bağımlılık ve irade sorununu işler.',
  'Kısa Hikâyeler|Lev Tolstoy':'Tolstoy’un farklı öykülerini bir araya getiren bu tür seçkiler; vicdan, merhamet, adalet, inanç ve gündelik hayattaki ahlaki seçimlere odaklanır. İçerik baskıya göre değişebilir.',
  'Efendi ile Uşak|Lev Tolstoy':'Bir tüccar ile uşağı, karlı bir kış gecesinde çıktıkları yolculukta doğanın sert koşullarıyla karşılaşır. Öykü, çıkarcılık, fedakârlık ve insan hayatının değeri üzerine düşünür.',
  'Hastalık Hastası|Molière':'Sürekli hasta olduğuna inanan Argan’ın doktorlara bağımlılığı, ailesi ve çevresindeki çıkar ilişkileri üzerinden ele alınır. Molière, tıp otoritesinin kötüye kullanımını ve insanın korkularını hicveder.',
  'Hikâyeler|Anton Çehov':'Çehov’un öykü seçkileri, sıradan insanların umutlarını, hayal kırıklıklarını ve toplumsal ilişkilerini ince gözlemlerle anlatır. Seçkideki hikâyeler yayınevine göre farklılık gösterebilir.',
  'On Kişiydiler|Agatha Christie':'Birbirini tanımayan on kişi, ıssız bir adada gizemli bir davetle buluşur. Geçmişteki suçlamalarla yüzleştikçe adada ölümcül bir gizem ortaya çıkar.',
  'Sessiz Hasta|Alex Michaelides':'Ressam Alicia Berenson, kocasının ölümüyle bağlantılı olayın ardından konuşmayı bırakır. Bir psikoterapist, onun sessizliğinin arkasındaki gerçeği anlamaya çalışır.',
  'Yakıcı Sır|Stefan Zweig':'Bir tatil otelinde, yetişkinlerin kurduğu yakınlık ve gizli ilişkiler, küçük bir çocuğun bakış açısından giderek karmaşıklaşır. Öykü, merak, güven ve büyümenin sancılarını konu alır.',
  'Satranç|Stefan Zweig':'Bir gemide karşı karşıya gelen satranç oyuncuları üzerinden zihinsel dayanıklılık, takıntı ve baskı altında insan ruhunun sınırları anlatılır. Satranç, psikolojik gerilimin temel aracıdır.',
  'Amok Koşucusu|Stefan Zweig':'Sömürge ortamında yalnızlaşmış bir doktorun, yardım isteyen bir kadınla karşılaşmasının ardından yaşadığı ruhsal çözülme anlatılır. Takıntı, suçluluk ve vicdan çatışmaları öne çıkar.',
  'Gömülü Şamdan|Stefan Zweig':'Yahudi bir topluluğun kutsal yedi kollu şamdanı koruma çabası üzerinden tarih, sürgün, inanç ve kültürel hafıza temaları işlenir.',
  'Evelyn Hugo’nun Yedi Kocası|Taylor Jenkins Reid':'Hollywood yıldızı Evelyn Hugo, gözlerden uzak yaşadığı yılların ardından geçmişini ve yedi evliliğinin ardındaki gerçekleri genç bir gazeteciye anlatır. Şöhret, aşk ve kimlik temaları iç içe geçer.',
  'Perşembe Günü Cinayet Kulübü|Richard Osman':'Bir emeklilik köyünde yaşayan dört arkadaş, eski cinayet dosyalarını çözmek için buluşur. Çevrelerinde gerçek bir cinayet işlendiğinde araştırmaları beklenmedik biçimde ciddileşir.',
  'İki Kez Ölen Adam|Richard Osman':'Perşembe Günü Cinayet Kulübü üyeleri, geçmişten gelen bir tanıdığın ardından casusluk ve tehlikeli bir sırla karşılaşır. Grup yine kendi yöntemleriyle karmaşık bir vakayı çözmeye çalışır.',
  'Hedefi Bulmayan Kurşun|Richard Osman':'Perşembe Günü Cinayet Kulübü bu kez yıllar önce ortadan kaybolan bir televizyon habercisinin gizemini araştırır. Eski bir dosya, güncel tehlikelerle birleşir.',
  'Saç Örgüsü|Laetitia Colombani':'Hindistan, İtalya ve Kanada’da yaşayan üç kadının birbirinden uzak görünen hayatları anlatılır. Roman, kadınların zorluklar karşısında verdiği mücadeleyi ve dayanışmanın gücünü işler.',
  'Deniz Kurdu|Jack London':'Bir gemi kazasının ardından sert mizaçlı kaptan Wolf Larsen’in gemisine çıkan Humphrey Van Weyden, zorlu deniz hayatıyla ve güç üzerine fikir çatışmalarıyla yüzleşir.',
  'Gurur ve Önyargı|Jane Austen':'Elizabeth Bennet ile Bay Darcy’nin ilişkisi üzerinden aile beklentileri, sınıf farkları, önyargılar ve evlilik kararları ele alınır. Roman, insanların birbirini tanıma sürecindeki yanılgılarını sorgular.',
  'Kendine Ait Bir Oda|Virginia Woolf':'Woolf, kadınların edebiyat üretebilmesi için ekonomik bağımsızlık ve kendilerine ait çalışma alanının önemini tartışır. Kitap, kadınların edebiyat tarihindeki yerine odaklanan denemelerden oluşur.',
  'Bir Kimya Meselesi|Bonnie Garmus':'1960’ların ABD’sinde kimyager Elizabeth Zott, bilimin erkek egemen dünyasında kendine yer açmaya çalışır. Beklenmedik bir televizyon programı, kadınlara yeni bir bakış açısı sunmasına aracılık eder.',
  'Demir Ökçe|Jack London':'Oligarşik bir iktidarın yükselişini anlatan distopik roman, sermaye, toplumsal eşitsizlik ve örgütlü direniş üzerine kurulur. Anlatı, baskıcı bir geleceğin siyasi ve insani sonuçlarını sorgular.',
  'İnsanın Acısını İnsan Alır|Şükrü Erbaş':'Şükrü Erbaş’ın şiirsel dünyasında insanın yalnızlığı, kayıpları, sevgi arayışı ve başkalarıyla kurduğu bağlar öne çıkar. Eser, acıya insanın yakınlığıyla temas eden bir duyarlılık taşır.'
 };
 function localSynopsis(book){const key=L.norm(book?.title)+'|'+L.norm(book?.author);for(const [k,v] of Object.entries(SELECTED)){const [title,author]=k.split('|');if(L.norm(title)+'|'+L.norm(author)===key)return v;}return '';}
 function decodeEntities(s){return String(s||'').replace(/&(?:nbsp|amp|lt|gt|quot|apos|#39|#(\d+)|#x([0-9a-f]+));/gi,(all,dec,hex)=>{if(dec||hex){const cp=parseInt(dec||hex,hex?16:10);return cp>0&&cp<=0x10ffff?String.fromCodePoint(cp):'';}return { '&nbsp;':' ', '&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"}[all.toLowerCase()]||all;});}
 function plainText(raw){let s=typeof raw==='object'?String(raw?.value||''):String(raw||'');s=s.replace(/<(?:br|\/p|\/div|\/li)\b[^>]*>/gi,'\n').replace(/<[^>]*>/g,' ');s=decodeEntities(s);return s.replace(/\s+\n/g,'\n').replace(/\n\s+/g,'\n').replace(/[\t ]+/g,' ').replace(/\n{3,}/g,'\n\n').trim().slice(0,2200);}
 function matchCatalog(book,title,authors=[],isbnCandidates=[]){
   if(!title)return -1;
   const t=L.titleSimilarity(book.title,title);
   const a=book.author?Math.max(0,...authors.map(x=>L.titleSimilarity(book.author,x))):1;
   const clean=L.cleanISBN(book.isbn);
   const isbnExact=clean && isbnCandidates.some(x=>L.cleanISBN(x)===clean);
   if(!isbnExact && (t<.79 || (book.author&&a<.67)))return -1;
   const workTitle=L.norm(book.title),candidateTitle=L.norm(title);
   if(!isbnExact && (/(?:^| )(?:1|2|3|4)(?: |$)/.test(workTitle)||/(?:^| )(?:1|2|3|4)(?: |$)/.test(candidateTitle)) && workTitle!==candidateTitle && t<.97)return -1;
   return isbnExact?2:Math.min(1,0.69*t+0.31*a);
 }
 async function fetchJSON(url,signal,timeout=8500){
   const ctrl=new AbortController();const clock=setTimeout(()=>ctrl.abort(),timeout);
   const cancel=()=>ctrl.abort();if(signal)signal.addEventListener('abort',cancel,{once:true});
   try{const res=await fetch(url,{signal:ctrl.signal,headers:{Accept:'application/json'}});if(!res.ok)throw Error('HTTP '+res.status);return await res.json();}
   finally{clearTimeout(clock);if(signal)signal.removeEventListener('abort',cancel);}
 }
 async function searchGoogle(book,signal){
   const query=book.isbn&&L.validISBN(book.isbn)?`isbn:${L.cleanISBN(book.isbn)}`:`intitle:"${book.title}" inauthor:"${book.author}"`;
   const url=`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=10&printType=books`;
   const data=await fetchJSON(url,signal);
   const matches=(data.items||[]).map(x=>({record:x,info:x.volumeInfo||{},score:matchCatalog(book,x.volumeInfo?.title,x.volumeInfo?.authors||[],x.volumeInfo?.industryIdentifiers?.map(z=>z.identifier)||[])})).filter(x=>x.score>=.8 && plainText(x.info.description).length>=35).sort((a,b)=>b.score-a.score);
   const best=matches[0];if(!best)return null;
   const desc=plainText(best.info.description);const link=String(best.info.infoLink||'');
   return {text:desc,source:'Google Books',url:/^https:\/\/(?:books\.google\.[^/]+|www\.google\.[^/]+|play\.google\.com)\//i.test(link)?link:'https://books.google.com/',score:best.score};
 }
 async function searchOpenLibrary(book,signal){
   const p=new URLSearchParams({title:book.title,author:book.author||'',fields:'key,title,author_name,isbn',limit:'7'});
   const data=await fetchJSON(`https://openlibrary.org/search.json?${p}`,signal);
   const matches=(data.docs||[]).filter(x=>/^\/works\/OL\d+W$/.test(x.key||'')).map(x=>({record:x,score:matchCatalog(book,x.title,x.author_name||[],x.isbn||[])})).filter(x=>x.score>=.8).sort((a,b)=>b.score-a.score);
   for(const item of matches.slice(0,3)){
     if(signal?.aborted)throw new DOMException('İstek iptal edildi','AbortError');
     const work=await fetchJSON('https://openlibrary.org'+item.record.key+'.json',signal);
     const text=plainText(work.description);if(text.length>=35)return {text,source:'Open Library',url:'https://openlibrary.org'+item.record.key,score:item.score};
   }
   return null;
 }
 async function findSynopsis(book,{signal}={}){
   if(!book?.title)return null;
   if(typeof navigator!=='undefined' && navigator.onLine===false)return null;
   try{const g=await searchGoogle(book,signal);if(g)return g;}catch(e){if(signal?.aborted)throw e;}
   try{return await searchOpenLibrary(book,signal);}catch(e){if(signal?.aborted)throw e;return null;}
 }
 return {localSynopsis,plainText,matchCatalog,findSynopsis};
});
