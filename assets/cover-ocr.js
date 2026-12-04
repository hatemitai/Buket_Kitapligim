/* Tai_Soft Kitaplığım v2.2 — local Turkish/English cover text extraction + catalog verification.
 * Camera/gallery images remain on the device; only OCR keywords/ISBN go to public catalog APIs.
 * OCR and public catalogs can be incomplete. Never fabricate an unreadable author.
 */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.TaiCoverOCR=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const CDN='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';
  const EXCLUDE=/^(?:isbn[\s:.-]|www\.|https?:|(?:roman|kitap|baskı|yayınevi|yayınları|yayıncılık|çeviren|çeviri|editör|editor|bestseller|publisher|edition|new york times|çok satan|tüm haklar)[.!\s]*$)/iu;
  let loading=null;
  function loadTesseract(){
    if(typeof Tesseract!=='undefined')return Promise.resolve(Tesseract);
    if(loading)return loading;
    if(typeof document==='undefined')return Promise.reject(Error('OCR yalnızca tarayıcıda kullanılabilir.'));
    loading=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src=CDN;script.crossOrigin='anonymous';
      script.onload=()=>typeof Tesseract!=='undefined'?resolve(Tesseract):reject(Error('OCR kitaplığı açılamadı.'));
      script.onerror=()=>reject(Error('OCR bileşeni indirilemedi. İnterneti kontrol edin.'));
      document.head.append(script);
    }).catch(e=>{loading=null;throw e;});return loading;
  }
  function lines(text){return String(text||'').split(/[\n\r]+/).map(l=>l.replace(/\s+/g,' ').trim()).filter(l=>l.length>=2&&l.length<=140);}
  function scrub(text){return String(text||'').replace(/^[\s•*.:;!|_\-=~]+|[\s•*.:;!|_\-=~]+$/g,'').replace(/\s+/g,' ').trim();}
  function goodRow(text){const s=scrub(text);return s.length>=2&&s.length<=110&&/\p{L}/u.test(s)&&!EXCLUDE.test(s)&&!/^\d[\d\s\-Xx]{5,}$/.test(s)&&!/^\p{N}+$/u.test(s);}
  function findISBN(text,logic){
    const candidates=String(text||'').match(/(?:97[89][\s-]*)?\d[\d\s-]{8,22}[\dXx]/g)||[];
    for(const s of candidates){const compact=logic.cleanISBN(s);if(logic.validISBN(compact))return compact;}return '';
  }
  function detectSeries(title){
    const m=String(title||'').match(/^(.{3,80}?)\s+(?:cilt\s+)?([1-9]|10)(?=\s*(?:[-–—:]|$))/iu);
    return m?{series:m[1].trim(),volume:m[2]}:{series:'',volume:''};
  }
  function parseTSV(tsv){
    const table=new Map();const rows=String(tsv||'').split(/\r?\n/);
    for(let i=1;i<rows.length;i++){
      const c=rows[i].split('\t');if(c.length<12||c[0]!=='5')continue;
      const str=scrub(c.slice(11).join(' '));if(!str)continue;
      const confidence=Number(c[10]);if(!Number.isFinite(confidence)||confidence<5)continue;
      const key=c.slice(1,5).join('-'),left=Number(c[6]),top=Number(c[7]),width=Number(c[8]),height=Number(c[9]);
      if(![left,top,width,height].every(Number.isFinite))continue;
      let g=table.get(key);if(!g){g={parts:[],left,top,right:left+width,bottom:top+height,conf:0,weight:0};table.set(key,g);}
      g.parts.push({left,text:str});g.left=Math.min(g.left,left);g.top=Math.min(g.top,top);
      g.right=Math.max(g.right,left+width);g.bottom=Math.max(g.bottom,top+height);
      g.conf+=confidence*str.length;g.weight+=str.length;
    }
    return [...table.values()].map(g=>({text:scrub(g.parts.sort((a,b)=>a.left-b.left).map(p=>p.text).join(' ')),
      left:g.left,top:g.top,width:g.right-g.left,height:g.bottom-g.top,confidence:g.weight?g.conf/g.weight:0}))
      .filter(x=>x.text.length>=2).sort((a,b)=>a.top-b.top||a.left-b.left);
  }
  function normalizeInput(data){
    if(typeof data==='string')return {text:data,rows:lines(data).map((text,i)=>({text,top:i*50,height:30,left:0,width:350,confidence:65})),layout:false};
    const text=String(data?.text||'');let rows=Array.isArray(data?.rows)?data.rows:(Array.isArray(data?.lines)?data.lines:[]);
    if(!rows.length)rows=lines(text).map((t,i)=>({text:t,top:i*50,height:30,left:0,width:350,confidence:65}));
    return {text,rows:rows.filter(x=>x&&typeof x.text==='string'),layout:!!data?.layout};
  }
  function compactAuthor(s){return scrub(s).replace(/^(?:yazar|author|by|written\s+by)\s*[:\-]?\s*/iu,'');}
  function authorLike(s){
    const a=compactAuthor(s);const bits=a.split(/\s+/);
    return a.length>=5&&a.length<=55&&bits.length>=2&&bits.length<=5&&
      bits.every(x=>/^\p{L}[\p{L}.'-]*$/u.test(x)&&x.length>=2)&&!EXCLUDE.test(a);
  }
  function authorEvidence(author,rows,logic){
    const target=logic.norm(author);if(!target)return 0;
    const rowStrings=rows.map(x=>logic.norm(x.text));
    if(rowStrings.some(x=>x===target))return 1;
    if(rowStrings.some(x=>x.includes(target)&&target.length>=5))return .96;
    const joined=logic.norm(rows.map(x=>x.text).join(' '));if(joined.includes(target))return .91;
    const tokens=target.split(' ').filter(t=>t.length>=3);
    if(tokens.length>=2){const matched=tokens.filter(t=>joined.includes(t));if(matched.length===tokens.length)return .86;
      if(matched.length>=2)return .76;
    }
    return Math.max(0,...rowStrings.map(x=>logic.titleSimilarity(author,x)*.75));
  }
  function textEvidence(title,rows,logic){
    const target=logic.norm(title);if(!target)return 0;
    const normalized=rows.map(r=>logic.norm(r.text));
    if(normalized.some(t=>t===target))return 1;
    if(normalized.some(t=>t.includes(target)&&target.length>=4))return .96;
    const joined=normalized.join(' ');
    if(joined.includes(target))return .94;
    let best=Math.max(0,...normalized.map(t=>logic.titleSimilarity(title,t)*.93));
    for(let i=0;i<normalized.length;i++){
      for(let n=2;n<=3&&i+n<=normalized.length;n++){
        const sample=normalized.slice(i,i+n).join(' ');
        best=Math.max(best,logic.titleSimilarity(target,sample)*.97);
      }
    }
    const tokens=target.split(' ').filter(t=>t.length>=3);
    if(tokens.length>=2){const found=tokens.filter(t=>joined.includes(t)).length;
      best=Math.max(best,(found/tokens.length)*.85);
    }
    return Math.min(1,best);
  }
  function rankTextCandidates(rows,known,logic){
    const clean=rows.map((r,i)=>({...r,index:i,text:scrub(r.text)})).filter(r=>goodRow(r.text));
    const heights=clean.map(r=>r.height||25).sort((a,b)=>a-b);const median=heights[Math.floor(heights.length/2)]||25;
    const knownAuthors=[...new Set(known.map(b=>b.author).filter(Boolean))];
    function isKnownAuthor(s){return knownAuthors.some(x=>logic.titleSimilarity(s,x)>.89);}
    const candidates=[];
    for(let i=0;i<clean.length;i++){
      for(let n=1;n<=3&&i+n<=clean.length;n++){
        const selected=clean.slice(i,i+n);
        if(n>1 && selected.some((r,k)=>k&&r.index-selected[k-1].index>2))break;
        if(n>1 && selected.some(r=>isKnownAuthor(r.text)))continue;
        // Two independent two-word rows often represent title + author, not one long title.
        
        const title=scrub(selected.map(r=>r.text).join(' '));
        if(!goodRow(title)||title.length>95||isKnownAuthor(title))continue;
        const largest=Math.max(...selected.map(r=>r.height||median));
        const fontsize=Math.max(.5,Math.min(2.7,largest/median));
        const words=title.split(' ').length;
        const alpha=title.replace(/[^\p{L}]/gu,'').length;
        const score=fontsize*.85+Math.min(1,title.length/26)*.55+(words<=8?.17:0)+
          (selected.every(r=>r.confidence>=40)?.15:0)-(n-1)*.20-
          (alpha<4?.9:0)-(words>9?.4:0)+
          (n===1&&title.length<4?-.6:0)+(n===1 ? .08/(i+1):0)-
          (n>1&&selected.every(r=>r.text.trim().split(/\s+/).length===2)?.38:0)-
          (n>1&&selected[selected.length-1].text.split(' ').length===2?.22:0);
        candidates.push({title,score});
      }
    }
    const unique=new Map();for(const c of candidates){const k=logic.norm(c.title);if(!k)continue;
      if(!unique.has(k)||c.score>unique.get(k).score)unique.set(k,c);
    }
    return [...unique.values()].sort((a,b)=>b.score-a.score).slice(0,7);
  }
  function findKnownMatch(rows,known,logic,isbn){
    // ISBN is decisive only if valid and present in the catalog.
    const isbnMatch=isbn&&known.find(b=>b.isbn&&logic.cleanISBN(b.isbn)===isbn);
    if(isbnMatch)return {book:isbnMatch,confidence:'isbn'};
    const whole=logic.norm(rows.map(r=>r.text).join(' '));
    const uniquelyNumbered=known.filter(b=>b.series&&b.volume&&whole.includes(logic.norm(b.series+' '+b.volume)));
    if(uniquelyNumbered.length===1)return {book:uniquelyNumbered[0],confidence:'known'};
    for(const row of rows){
      const parsed=detectSeries(row.text);if(!parsed.series||!parsed.volume)continue;
      const candidates=known.filter(b=>b.series&&logic.norm(b.series)===logic.norm(parsed.series)&&String(b.volume)===parsed.volume);
      if(candidates.length===1)return {book:candidates[0],confidence:'known'};
    }
    let best=null,bestScore=0;
    for(const b of known){
      if(!b.title)continue;
      let e=textEvidence(b.title,rows,logic);
      if(e<.87){
        const normTitle=logic.norm(b.title);
        if(rows.some(r=>{const line=logic.norm(r.text);if(line.length<7||line.split(' ').length<2||!normTitle.startsWith(line+' '))return false;
          const other=known.filter(k=>logic.norm(k.title).startsWith(line+' '));
          return other.length===1;
        }))e=.91;
      }
      if(e<.87)continue;
      const au=b.author?authorEvidence(b.author,rows,logic):0;
      // Longer titles with author evidence are safer than very short generic words.
      const score=e+(au>.82?.11:0)+(logic.norm(b.title).length>8?.035:0);
      if(score>bestScore){best={book:b,confidence:au>.82?'known+author':'known'};bestScore=score;}
    }
    if(best && best.book.series && best.book.volume){
      const series=logic.norm(best.book.series);
      const alternatives=known.filter(x=>x.id!==best.book.id && x.volume && x.series && logic.norm(x.series)===series && String(x.volume)!==String(best.book.volume));
      if(alternatives.some(x=>textEvidence(x.title,rows,logic)>=textEvidence(best.book.title,rows,logic)-.095))return null;
    }
    return best;
  }
  function pickAuthor(rows,title,known,logic){
    const authorList=[...new Set(known.map(b=>b.author).filter(Boolean))];
    const matched=authorList.map(author=>({author,score:authorEvidence(author,rows,logic)}))
      .sort((a,b)=>b.score-a.score)[0];
    if(matched?.score>=.83)return {author:matched.author,reliable:true};
    const titleNorm=logic.norm(title);
    const textRows=rows.map((r,i)=>({...r,index:i,text:compactAuthor(r.text)}));
    let titleIndex=textRows.findIndex(r=>logic.titleSimilarity(r.text,title)>.83);
    if(titleIndex<0)titleIndex=Math.max(0,Math.floor(textRows.length/2));
    const options=textRows.filter(r=>authorLike(r.text)&&logic.titleSimilarity(r.text,title)<.7)
      .map(r=>{
        const position=titleIndex>=0?Math.abs(r.index-titleIndex):8;
        const titleNames=titleNorm.split(' ').filter(x=>x.length>=3);
        const overlap=titleNames.filter(x=>logic.norm(r.text).includes(x)).length;
        const nameLen=r.text.split(' ').length;
        const score=(position<=2?2.2:position<=4?1.4:.1)+
          (r.index<titleIndex?.28:0)+(nameLen===2?.4:0)+(r.confidence||65)/230-
          overlap*.55;
        return {author:compactAuthor(r.text),score};
      }).sort((a,b)=>b.score-a.score);
    return options.length?{author:options[0].author,reliable:options[0].score>=2}: {author:'',reliable:false};
  }
  function chooseText(raw,knownBooks=[],logic){
    const data=normalizeInput(raw),rows=data.rows,txt=data.text||rows.map(r=>r.text).join('\n');
    const isbn=findISBN(txt,logic),known=findKnownMatch(rows,knownBooks,logic,isbn);
    if(known){const b=known.book;return {title:b.title,author:b.author||'',isbn:isbn||b.isbn||'',publisher:b.publisher||'',series:b.series||'',volume:b.volume||'',matchedId:b.id,lines:rows.map(x=>x.text),confidence:known.confidence,source:'library',candidates:[{title:b.title,score:5}]};}
    const whole=logic.norm(rows.map(r=>r.text).join(' '));
    const families=new Map();for(const b of knownBooks){if(b.series&&b.volume){const key=logic.norm(b.series);
      if(!families.has(key))families.set(key,[]);families.get(key).push(b);
    }}
    for(const [key,family] of families){
      if(family.length<2 || !whole.includes(key))continue;
      const authors=[...new Set(family.map(b=>b.author).filter(Boolean))];
      const familyAuthor=authors.length===1?authors[0]:pickAuthor(rows,family[0].series,knownBooks,logic).author;
      return {title:family[0].series,author:familyAuthor,isbn,publisher:'',series:family[0].series,volume:'',
        matchedId:null,lines:rows.map(x=>x.text),confidence:'uncertain',seriesAmbiguous:true,authorReliable:!!familyAuthor,source:'ocr',candidates:[{title:family[0].series,score:3}]};
    }
    const titles=rankTextCandidates(rows,knownBooks,logic);
    const title=titles[0]?.title||'';
    const picked=pickAuthor(rows,title,knownBooks,logic);
    return {title,author:picked.author,isbn,publisher:'',...detectSeries(title),matchedId:null,
      lines:rows.map(x=>x.text),confidence:picked.reliable?'ocr':'uncertain',authorReliable:picked.reliable,source:'ocr',candidates:titles};
  }
  // Same OCR worker used for both passes. If a canvas isn't available (unit mocks), use raw File.
  async function canvasImage(file,{enhance=false}={}){
    if(typeof document==='undefined'||typeof createImageBitmap!=='function')return file;
    let bitmap;
    try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});}catch(e){return file;}
    try{
      const maxSide=2200,scale=Math.min(2.5,maxSide/Math.max(bitmap.width,bitmap.height));
      const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d',{willReadFrequently:enhance});
      ctx.fillStyle='white';ctx.fillRect(0,0,width,height);ctx.drawImage(bitmap,0,0,width,height);
      if(enhance){const img=ctx.getImageData(0,0,width,height),d=img.data;
        // Contrast normalization, retaining continuous tone (better than hard threshold for colored covers).
        for(let i=0;i<d.length;i+=4){const g=.299*d[i]+.587*d[i+1]+.114*d[i+2];
          const v=Math.min(255,Math.max(0,(g-128)*1.58+128));d[i]=d[i+1]=d[i+2]=v;}
        ctx.putImageData(img,0,0);
      }
      return canvas;
    }finally{bitmap.close?.();}
  }
  async function recognize(file,onProgress=()=>{}){
    if(!file||!/^image\//.test(file.type)||file.size>12*1024*1024)throw Error('12 MB altında geçerli bir JPG, PNG veya WebP fotoğrafı seçin.');
    const T=await loadTesseract();let phase=0;
    const worker=await T.createWorker(['tur','eng'],1,{logger:m=>{
      if(m.status==='recognizing text')onProgress(Math.min(99,Math.round((phase===0?(m.progress||0)*.72:.72+(m.progress||0)*.28)*100)));
    }});
    try{
      await worker.setParameters?.({tessedit_pageseg_mode:'3',preserve_interword_spaces:'1'});
      const firstImage=await canvasImage(file);const first=await worker.recognize(firstImage,{}, {text:true,tsv:true});
      const baseText=first.data?.text||'';const firstRows=parseTSV(first.data?.tsv);
      const all=[{text:baseText,rows:firstRows}];
      if(firstRows.length<3 || firstRows.filter(x=>x.confidence>=55).length<3){
        phase=1;onProgress(72);
        const secondImage=await canvasImage(file,{enhance:true});
        const result=await worker.recognize(secondImage,{}, {text:true,tsv:true});
        all.push({text:result.data?.text||'',rows:parseTSV(result.data?.tsv)});
      }
      const merged=new Map();for(const variant of all){
        for(const r of variant.rows){const id=scrub(r.text).toLocaleLowerCase('tr-TR');
          if(!merged.has(id)||r.confidence>merged.get(id).confidence)merged.set(id,r);
        }
      }
      const best=all.sort((a,b)=>b.rows.filter(x=>x.confidence>=50).length-a.rows.filter(x=>x.confidence>=50).length)[0];
      const rows=best.rows.length?best.rows:(merged.size?[...merged.values()].sort((a,b)=>a.top-b.top):[]);
      onProgress(100);
      return {text:all.map(a=>a.text).filter(Boolean).join('\n'),lines:rows,layout:rows.length>0};
    }finally{await worker.terminate();}
  }
  function catalogCandidates(candidates,guess,rows,logic){
    const map=new Map();for(const c of candidates){
      if(!c?.title||!c?.author)return;
      const evidence=textEvidence(c.title,rows,logic);
      const authorScore=authorEvidence(c.author,rows,logic);
      const titleGuess=logic.titleSimilarity(c.title,guess.title);
      // Public catalog match must be visually corroborated, not merely plausible.
      if(evidence<.78 && !(guess.isbn&&c.isbn&&guess.isbn===c.isbn))continue;
      let score=(evidence*.75)+(authorScore*.20)+(titleGuess*.05);
      if(guess.isbn&&c.isbn===guess.isbn)score+=.4;
      const key=logic.norm(c.title)+'|'+logic.norm(c.author);
      const normalized={...c,evidence,authorEvidence:authorScore,score};
      if(!map.has(key)||normalized.score>map.get(key).score)map.set(key,normalized);
    }
    return [...map.values()].sort((a,b)=>b.score-a.score);
  }
  async function readCatalog(url,timeout=5200){
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);
    try{const r=await fetch(url,{signal:controller.signal});if(!r.ok)return null;return await r.json();}
    catch(e){return null;}finally{clearTimeout(timer);}
  }
  async function searchCatalog(raw,known=[],logic){
    const guess=chooseText(raw,known,logic);
    if(guess.matchedId||guess.seriesAmbiguous||(!guess.title&&!guess.isbn))return null;
    const {rows}=normalizeInput(raw);
    const suggestions=guess.candidates.filter(x=>x.title.length>=4&&x.title.length<=80).slice(0,3);
    const unique=[...new Set([guess.isbn ? 'ISBN:'+guess.isbn : '', ...suggestions.map(x=>x.title)])].filter(Boolean);
    const searches=[];
    for(const term of unique.slice(0,3)){
      if(term.startsWith('ISBN:')){
        const isbn=term.slice(5);
        searches.push(readCatalog(`https://openlibrary.org/search.json?isbn=${encodeURIComponent(isbn)}&limit=5&fields=title,author_name,isbn,publisher`)
          .then(d=>(d?.docs||[]).map(x=>({title:x.title||'',author:x.author_name?.[0]||'',publisher:x.publisher?.[0]||'',isbn}))));
        continue;
      }
      const oParams=new URLSearchParams({title:term,limit:'6',fields:'title,author_name,isbn,publisher'});
      searches.push(readCatalog('https://openlibrary.org/search.json?'+oParams)
        .then(d=>(d?.docs||[]).map(x=>({title:x.title||'',author:x.author_name?.[0]||'',publisher:x.publisher?.[0]||'',isbn:''}))));
    }
    // Plain-text Google Books query: qualified `intitle:` searches suffered API regressions in 2026.
    for(const term of unique.filter(x=>!x.startsWith('ISBN:')).slice(0,2)){
      searches.push(readCatalog('https://www.googleapis.com/books/v1/volumes?'+new URLSearchParams({q:term,maxResults:'7',printType:'books'}))
        .then(d=>(d?.items||[]).map(x=>({title:x.volumeInfo?.title||'',author:x.volumeInfo?.authors?.join(', ')||'',publisher:x.volumeInfo?.publisher||'',isbn:''}))));
    }
    const sets=await Promise.all(searches);const candidates=sets.flat().filter(Boolean);
    const ranked=catalogCandidates(candidates,guess,rows,logic),top=ranked[0];
    if(!top||top.score<.73||top.evidence<.82)return null;
    // If no author from the cover supports a public record, don't silently assert an unrelated author.
    const hasAuthor=top.authorEvidence>=.73;
    return {title:top.title,author:hasAuthor?top.author:(guess.authorReliable?guess.author:''),
      publisher:top.publisher||'',isbn:guess.isbn||'',...detectSeries(top.title),matchedId:null,
      confidence:hasAuthor?'catalog-verified':'catalog-title-only',source:'catalog',
      authorReliable:hasAuthor,score:top.score};
  }
  return {lines,scrub,findISBN,detectSeries,parseTSV,normalizeInput,authorEvidence,textEvidence,
    rankTextCandidates,chooseText,recognize,searchCatalog,catalogCandidates,CDN};
});
