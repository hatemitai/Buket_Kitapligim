# Tai_Soft Kitaplığım v2.6 — Favori Kitaplarım + Hata Kontrolleri

## Yeni: Favori Kitaplarım

- Yönetici girişi yapınca yan menü ve mobil alt menüde **♥ Favori Kitaplarım** görünür.
- Her kitap kapağının sağ üstünde **♡ / ♥** bulunur. Favori işaretlemesini yalnızca GitHub üzerinden yetkilendirilmiş yönetici değiştirebilir. Kitap kapağına dokunmak yine durum/notlar/konu detaylarını açar.
- Kitap detayındaki **Favorilere Ekle / Favorilerden Çıkar** düğmesi aynı kaydı günceller.
- Yeni Kitap Ekle / Kitabı Düzenle formunda **Favori Kitaplarım listesine ekle** seçeneği bulunur.
- Favoriler sayfasında arama, sıralama, sayım ve boş liste görünümü bulunur; seçilen favoriler GitHub `data/library.json` dosyasındaki `favorite: true/false` değeriyle saklanır.
- Mevcut 68 kitap aynen korunur. Favori alanı olmayan eski kayıtlar otomatik **favori değil** sayılır. Hiçbir kitabı sizin adınıza rastgele favori seçmedim.
- CSV ve JSON yedeklerinde favori bilgisi korunur (`favorite` sütunu). Eski CSV ve JSON dosyaları da içe aktarılabilir.
- **Ziyaretçi izinleri değişmedi**: yalnızca Kitaplığım ve kitap detaylarını görüntüler. Favoriler menüsü ve değiştirme düğmeleri sadece yöneticiye gösterilir. Ancak GitHub public depo verileri genel erişime açıktır; buradaki `favorite` alanı da gizli değildir.

## Güvenli yükseltme

**Tavsiye edilen:** `Buket_Kitapligim_v2.6_Yalnizca_Guncelleme.zip` dosyasının içeriğini deponun ana dizinine yerleştirin. Bu pakette `data/library.json`, `assets/covers/` ve kullanıcı kapakları yoktur. Mevcut kitap kayıtlarınız korunur. Değişiklikler yayınlandıktan sonra uygulamayı bir kez kapatıp açın veya yenileyin; PWA önbellek sürümü güncellenmiştir.

**Tam sürüm:** `Buket_Kitapligim_v2.6_Tam.zip` içindeki `Buket_Kitapligim-main` klasörünün *içeriğini* GitHub depo köküne koyun. Halihazırda canlı kitaplığınız varsa tam sürümdeki `data/library.json` ile canlı kayıtlarınızı **asla üstüne yazmayın**; ZIP, 8 Aralık 2026 tarihinde yüklediğiniz 68 kitaplık anlık kopyayı içerir.

**Yönetici yetkisi** GitHub Fine-grained PAT ile doğrulanır, Supabase/SQL kullanılmaz. Ziyaretçiler GitHub public sayfada yalnızca okuyabilir; GitHub API'de yazma izinleri yoktur. Token saklama süresi ve sayfa yenileme davranışı v2.5 ile aynıdır (sessionStorage, en çok 12 saat, yeniden GitHub doğrulaması).

## Hata kontrolleri

- V2.5 paketinde eksik olan `.github/workflows/deploy.yml` yeniden eklendi: GitHub Pages Source = GitHub Actions seçiliyse proje yayınlanabilir.
- Eski sürümün testlerindeki sabit **57 kitap** varsayımı, yüklediğiniz 68 kitaplık güncel katalogla uyumlu hale getirildi.
- Kitap düzenlenirken mevcut `needsReview` durumu korunur ve favori tercihi kaybolmaz.
- GitHub ayarları bulunmayan yerel test sunucusunda da yüklenen 68 kitaplık `data/library.json` görüntülenir. Eski iPhone/Safari sürümleri için kapak dönüştürmede `createImageBitmap` alternatifi eklendi.
- Her kitap kapağı yolu ve önbellek listesi denetlendi; kayıt ve silme GitHub'ın SHA çakışma korumasını kullanmaya devam ediyor.
- Kod ve tarayıcı testlerinde ağ/GitHub API sahte cevaplarla doğrulandı. Gerçek GitHub hesabı, kamera OCR ve fiziksel Android/iPhone cihazlarında uçtan uca test yapılmadı.

---

# Önceki Sürüm v2.5 — Yönetici Oturumu

Bu proje **Supabase olmadan**, GitHub Pages üzerinde yayınlanan ve GitHub fine-grained token ile yalnızca yöneticinin değiştirebildiği kitaplık uygulamasıdır. Ziyaretçiler yalnızca görüntüler.

## v2.5 — Yönetici oturumu sayfa yenilenince korunur (YENİ)

- **Sorun düzeltildi:** Önceki sürümlerde GitHub yönetici anahtarı yalnızca JavaScript belleğinde olduğundan F5 veya mobil yenileme oturumu kapatıyordu.
- **Oturum devamlılığı:** Başarılı yetkilendirmeden sonra erişim anahtarı sadece aynı sekmenin `sessionStorage` alanında, en fazla **12 saat** saklanır. Sayfa yenilense de anahtar geri okunabilir. Sekme/tarayıcı oturumu kapandığında veya depolama silindiğinde tekrar giriş gerekebilir.
- **Güvenlik doğrulaması:** Her sayfa yüklemesinde `GET /user`, depo yetkileri ve kitaplık dosyası GitHub API üzerinden **yeniden doğrulanmadan** yönetici işlemleri açılmaz. İnternet kesilirse ziyaretçi gibi salt okunur görünüm korunur; bağlantı geri geldiğinde doğrulama yeniden denenir.
- **Çıkış:** Çıkış düğmesi hem bellekteki anahtarı hem de `sessionStorage` içindeki oturum kaydını siler. GitHub yetkisi iptal edilirse/süresi dolarsa yeniden giriş istenir.
- **Gizlilik:** Anahtar `localStorage`, cookie, HTML, ZIP, URL, `data/library.json` veya GitHub deposuna yazılmaz. Ancak geçici `sessionStorage` JavaScript tarafından erişilebildiği için yalnızca güvenilir cihazlarda ve **kısa süreli, tek depoyla sınırlandırılmış** bir fine-grained token kullanın. Tarayıcı eklentileri veya kötü amaçlı komut dosyaları risk oluşturabilir. GitHub hesabınızın gerçek parolasını buraya girmeyin.
- **Kurulum:** Mevcut kayıtları korumak için **yalnızca güncelleme** paketini kullanın. `data/library.json` ve `assets/covers/custom/` klasörüne dokunmayın. GitHub Pages dağıtımı tamamlandıktan sonra uygulamayı yenileyin. Bu değişiklik eski girişleri geriye dönük kurtaramaz; ilk kez bir defa yeniden giriş yapmanız gerekir.

**Değişen dosyalar:** `assets/app.js`, `assets/admin-session.js` (yeni), `assets/github-store.js`, `index.html`, `sw.js`, `README_TR.md`, `tests/test-v2-5-session.cjs`.

---

## v2.4 — Çevrimiçi Kitap Satın Al

- **Yönetici menüsü:** `Çevrimiçi Kitap Al` sekmesini açın (Android/iPhone uygulamasında alt menüde de bulunur). Önceden belirlenen ziyaretçi kısıtlaması korunur: ziyaretçiler **yalnızca Kitaplığım** listesini ve kitap detaylarını görür.
- **Arama:** Kitap adı ve tercihen yazar, varsa ISBN girin. 5 mağazada arama bağlantısı oluşturulur: **Kitapyurdu**, **BKM Kitap**, **D&R**, **idefix**, **Amazon Türkiye**.
- **URL yöntemi:** Amazon Türkiye'de kitap kategorisine doğrudan arama açılır. Diğer mağazalarda, ilgili alan adına daraltılmış **Google site araması** açılır. Bu yöntem mağazaların zamanla değişebilen dahili arama yollarına bağımlılığı azaltır. Dış sitelerin fiyat, stok veya arama sonucunu **uygulama doğrulamaz**.
- **Tekrar satın almayı önleme:** Aynı ISBN veya doğrulanmış kitap adı+yazar eşleşmesi, sahip olunan kitap için kesin uyarı üretir ve mağaza bağlantılarını geçici olarak kapatır. Açmak isteyen yönetici uyarıyı açıkça onaylamalıdır. Başlığı benzeyen başka seri/ciltler için ayrıca **benzer kayıt** uyarısı çıkar.
- **Alacaklarım:** Bu listeden kitabın mağaza aramasını tek tıkla başlatın. Ürün fiziksel olarak teslim alındığında **Teslim Aldım** düğmesiyle kaydı `owned` (Kitaplığımda) durumuna geçirin; değişiklik GitHub'a kaydedilir. Ücret ödendiği/sipariş verildiği anda otomatik sahiplik işaretlenmez.
- **Detay penceresinden arama:** Yönetici kitabın kapak detayını açıp `Mağazalarda Ara` düğmesiyle kitap adını ve yazarını arama ekranına aktarabilir.
- **Ödeme yapılmaz:** Tai_Soft ürün satmaz, alışveriş sepeti barındırmaz, fiyat/stok çekmez ve ödeme verisi toplamaz. Sipariş işlemleri ilgili satıcının kendi sitesinde gerçekleştirilir.
- **Kurulum:** Tam sürüm veya **yalnızca güncelleme** ZIP'inin içindeki dosyaları mevcut deponuza aktarın. Yalnızca güncelleme paketi `data/library.json` ve kapak görsellerini **içermez**; kayıtları korumak için tavsiye edilir.

**Değişen dosyalar:** `index.html`, `assets/app.js`, `assets/shop.js` (yeni), `assets/styles.css`, `sw.js`, `README_TR.md`, `tests/test-v2-4.cjs`. Service worker sürümü `taisoft-kitapligim-v2-4-20261205`; güncellemeyi görmezseniz uygulamayı kapatıp yeniden açın ve sayfayı yenileyin.

---

## Önceki v2.3 özellikleri



- **Kitap kapağına tıklayın/dokunun:** Kitap detay penceresi açılır; kitap adı, yazar, **Durum**, **Notlar** ve **Kitabın Konusu** gösterilir.
- **Ziyaretçiler de okuyabilir:** Kitaplık bağlantısını açan kullanıcılar detay penceresindeki kayıtlı notları ve açıklamaları görebilir; hiçbir alanı değiştiremez.
- **Yönetici düzenlemesi:** Detay penceresindeki *Kitabı Düzenle* düğmesi yalnızca GitHub yöneticisine açıktır. Yeni *Kitabın Konusu / Açıklaması* alanı `data/library.json` içine `description` olarak kaydedilir.
- **Açıklama önceliği:** Yönetici tarafından kaydedilen açıklama önce gelir. Açıklama boşsa tanınmış bazı kitaplar için özgün kısa konu özetleri gösterilir. Diğer kitaplar için Google Books / Open Library üzerinden başlık-yazar/ISBN doğrulaması yapılarak konu açıklaması aranır. Sonuç bulunamazsa açıkça belirtilir; kitap konusu uydurulmaz.
- **Konu açıklamasını kaydet:** Yönetici detayda bulunan özet için *Açıklamayı GitHub’a Kaydet* düğmesini kullanabilir. Yeni Kitap Ekle / Düzenle ekranında *Katalogdan Konu Açıklaması Getir* düğmesi de bulunur.
- **İçe/dışa aktarma:** JSON/CSV içinde `description` alanı desteklenir. Eski dosyalarda bu alan bulunmasa bile kayıtlar sorunsuz açılır.
- **Erişilebilirlik:** Kapaklar klavye ile seçilebilir düğmedir, ekran okuyucular için açıklayıcı etiket içerir.

### Önceki v2.2 özellikleri

- Kamera veya galeri kapak görüntüsü seçilince tanıma **otomatik** başlar; ayrıca OCR düğmesi yoktur.
- Kapaktaki yazıların **satır konumu ve yazı boyutu** hesaba katılır; başlık ve yazarın karışması azaltılır.
- Düşük kalite görüntüler için kontrast yükseltilmiş **ikinci OCR geçişi** kullanılır; Türkçe/İngilizce metinler desteklenir.
- Önce mevcut kitaplık, sonra gerekli durumlarda **Open Library ve Google Books** karşılaştırması yapılır. Kataloglara resim yüklenmez; yalnızca OCR ile çıkarılan başlık/ISBN sorguları gider.
- **Kitap Adı** ve **Yazar** alanları doğrudan doldurulur. Yazar tespit edilemezse uyarı verilir ve elle tamamlanmadan kaydetmeye izin verilmez.
- Aynı serinin farklı ciltleri karıştırılmaz; okunmayan cilt otomatik uydurulmaz.
- Yeni fotoğraf seçildiğinde bir önceki fotoğraftan otomatik yazılan alanlar temizlenir; kullanıcının elle yaptığı değişiklikler korunur.
- GitHub'a yüklenen kapak görsellerinin dosya uzantısı artık gerçek resim biçimiyle eşleşir.

**Önemli:** İki alanı doldurmaya çalışmak, her fotoğrafta %100 doğru sonucu garanti etmek değildir. Kaydetmeden önce kontrol edin. GitHub Pages, bilgisayar/telefon tarayıcısı ve internet gereksinimleri aşağıda açıklanmıştır.

---


**Güncelleme:** 05.12.2026 · sürüm 2.5  
**Platformlar:** Windows / Android / iPhone (PWA)  
**Veri kaynağı:** GitHub deposundaki `data/library.json`  
**Sunucu/veritabanı:** GitHub Pages + GitHub REST API; Supabase yok, SQL dosyası yok.

## Yeni özellikler

- **Paylaşılan kitaplık:** Ziyaretçiler oturum açmadan **yalnızca Kitaplığım** ekranını görüntüler, kitaplarda arama/filtreleme yapabilir. Ziyaretçiye ekleme, düzenleme, silme, sıfırlama ve veri içe aktarma düğmeleri gösterilmez.
- **Yönetici yetkisi GitHub üzerinden:** Yönetici GitHub'da oluşturduğu, yalnızca ilgili depoya kısıtlı, **Fine-grained personal access token** ile giriş yapar. Giriş sırasında GitHub API üzerinden hesap adı ve depo yazma yetkisi doğrulanır. Yazma işlemini GitHub'ın kendi yetki denetimi korur.
- **Kapak görselinden otomatik doldurma:** Kitap Ekle → Kitap Adı alanındaki **Telefon Kamerasıyla Çek** veya **Galeriden / Bilgisayardan Seç**. Tesseract.js ile cihazda Türkçe/İngilizce OCR, mevcut katalog eşleştirmesi ve gerektiğinde Open Library + Google Books başlık/ISBN sorgusu. Kitap adı, yazar, ISBN, yayınevi ve tanınırsa seri/cilt önerileri doldurulur; yönetici her alanı değiştirebilir.
- **Kapak dosyasını da GitHub'a kaydetme:** Seçilen görsel, desteklenen tarayıcılarda küçük WebP'ye, diğerlerinde JPEG/PNG'ye dönüştürülerek `assets/covers/custom/` klasörüne yüklenir. Kitap verisi `data/library.json` içine ayrı bir commit ile yazılır. Yükleme başarısızsa yeni kitap kaydı gönderilmez. İki commit arasında hata oluşursa kullanılmayan kapak dosyası kalabilir.
- **Ortak katalog:** Yönetici değişiklikleri GitHub'a kaydettiğinde GitHub Actions siteyi tekrar yayınlar. Diğer cihazlar/ziyaretçiler, yeni yayınlanan verileri sonraki açışlarında görür. Gerçek zamanlı işbirliği değildir; yayınlama gecikmesi olabilir.
- **SHA çakışma kontrolü:** İki ayrı yönetim oturumu aynı katalog sürümünü değiştirmeye çalışırsa ikinci kayıt reddedilir; GitHub'daki en güncel katalog üzerinden yeniden işlem yapılmalıdır.
- **Eski özellikler korundu:** Türkçe karakterle arama, ISBN doğrulama, barkod tarama (tarayıcıya bağlı), seri ve mükerrer kitap uyarısı, JSON/CSV aktarım, 57 başlangıç kitabı, PWA yükleme ve açık/koyu tema.

## 1. GitHub Pages kurulumu

1. GitHub'da **public** `taisoft-kitapligim` deposu oluşturun. Ücretsiz planlarda GitHub Pages barındırma koşulları GitHub politikalarına bağlıdır.
2. ZIP içindeki `TaiSoft_Kitapligim_GitHub/` klasörünün **içeriğini** `main` dalına ekleyin. Özellikle `index.html`, `assets/`, `data/library.json`, `.github/workflows/deploy.yml` ve `sw.js` bulunmalıdır.
3. **Settings → Pages → Build and deployment → Source → GitHub Actions** seçin.
4. **Actions** sekmesinde `GitHub Pages - Tai_Soft Kitapligim` iş akışının başarıyla tamamlandığını doğrulayın.
5. Varsayılan site adresi: `https://GITHUB_KULLANICI_ADINIZ.github.io/taisoft-kitapligim/`.
6. GitHub Pages üzerinde, depo hesabı/isim ve sayfa yolundan otomatik algılama vardır. **Özel alan adı**, **kurum/organizasyon** hesabı veya farklı depo için `assets/config.js` dosyasındaki `owner`, `repo`, `branch`, `adminGithubUsername` alanlarını doldurun. `adminGithubUsername` boş bırakılırsa yönetici hesabı depo sahibi kullanıcı adı kabul edilir.

## 2. GitHub yönetici girişi — SQL/Supabase olmadan

GitHub sayfalarında şifre saklayan bir sunucu bulunmadığından **doğrudan standart OAuth ile tek tıkla “GitHub Girişi”** sağlanmaz. Bu proje, GitHub'ın **Fine-grained personal access token** modeli ile **token kullanılarak yetkilendirme** yapar. Token bir GitHub şifresi değildir; kapsamı ve süresi sınırlı ayrı bir erişim anahtarıdır.

1. Kendi GitHub hesabınızla **https://github.com/settings/personal-access-tokens/new** sayfasını açın.
2. Token için açıklayıcı bir ad verin, kısa bir sona erme tarihi belirleyin.
3. **Resource owner:** Depoyu barındıran GitHub hesap/organizasyonunu seçin.
4. **Repository access:** `Only select repositories` → yalnızca `taisoft-kitapligim`.
5. **Repository permissions:** `Contents → Read and write` (Metadata: read genelde otomatik gelir). **Administration, Actions, Workflows, Secrets** yetkileri **gerekmez**.
6. Token'ı oluşturup kopyalayın; uygulamada **GitHub Yönetici Girişi** penceresine yapıştırın → **GitHub ile Yetkilendir**.
7. Uygulama, token ile `GET /user`, `GET /repos/{owner}/{repo}` ve katalog okuması yaparak GitHub kullanıcı adını ve depo erişim yetkisini kontrol eder. Kaydetme işlemi `PUT /repos/{owner}/{repo}/contents/...` üzerinden yapılır.
8. **Çıkış** düğmesine basıldığında token hem bellekten hem de `sessionStorage` alanından silinir. **Sayfa yenilemesinde yeniden giriş gerekmez**: geçici oturum yüklenip GitHub tarafından yeniden doğrulanır. Oturum en fazla **12 saat** saklanır ve depolama temizlenirse, süre dolarsa veya token geçersiz olursa giriş yenilenir. Token `localStorage`/cookie/HTML/repo içine yazılmaz. Tarayıcı uzantıları ve üçüncü taraf JavaScript güvenliği önemlidir.

**Dikkat:** Fine-grained token'ı GitHub'da yalnızca gerekli repo ile kısıtlayın. Token ekran görüntüsü, ZIP veya GitHub kaynak dosyalarına asla yapıştırmayın. Çalınırsa GitHub → Settings → Developer settings → Personal access tokens üzerinden iptal edin. GitHub'ın kendi yetkileri nedeniyle sadece arayüz düğmelerinin gizlenmesine güvenilmiyor.

### Yönetici ve ziyaretçi davranışı

| Özellik | Yönetici | Paylaşılan ziyaretçi |
|---|---|---|
| Kitaplığım ve arama | Evet | **Evet** |
| Kitap kapağı detayı, durum, notlar, konu | **Evet** | **Evet, salt okunur** |
| Çevrimiçi Kitap Satın Al / mağaza aramaları | **Evet** | **Hayır** |
| Alacaklarım → Teslim Aldım (GitHub kaydı) | **Evet** | **Hayır** |
| Konu açıklamasını kaydetme / düzenleme | **Evet (GitHub onaylı)** | Hayır |
| Kitap ekleme / düzenleme / silme | **Evet (GitHub onaylı)** | Hayır |
| Kapak OCR ve görsel yükleme | **Evet** | Hayır |
| Satın Alma Kontrolü / Alacaklarım / Yönetim | Evet | Hayır |
| JSON/CSV dışa/içe aktarma, sıfırlama | Evet | Hayır |
| PWA olarak cihaza yükleme | Evet | Evet |

**Not:** “Yalnızca görüntüleme”, **veri gizliliği değil düzenleme yetkisi** anlamına gelir. GitHub Pages ve public depo herkese açıktır. `data/library.json` içindeki başlık, ISBN, raf, not, ödünç verilen kişi gibi alanlar kaynak kodunu açan herkes tarafından okunabilir. **Gizli kişisel bilgileri bu dosyalara yazmayın.** Yalnızca davetlilerin okuyabildiği özel kitaplık istenirse GitHub Pages tek başına yeterli olmaz; ek kimlik doğrulamalı sunucu veya özel barındırma gerekir.

## 3. Telefon kamerasından ve galeriden kitap adı + yazar doldurma (v2.2)

1. GitHub yöneticisi olarak giriş yapın → **Yeni Kitap Ekle** penceresini açın.
2. **Kitap Adı** bölümündeki **📷 Telefon Kamerasıyla Çek** düğmesine dokunun. Telefonun arka kamerasıyla kitabın **ön kapağını** net çekin. Tarayıcınız dosya/kamera seçimi sunarsa kamerayı seçin. Alternatif olarak **Galeriden / Bilgisayardan Seç**'i kullanın.
3. **Çekim/seçim tamamlanınca** işlem ayrıca butona basmadan başlar: Tesseract.js (Türkçe/İngilizce) kapak yazılarını cihaz üzerinde okur; görüntüdeki metin konumlarını, boyutlarını ve seri numaralarını dikkate alır; mevcut 57 kitapla eşleştirir. Uygun başlıklarda Open Library ve Google Books kataloglarını çapraz kontrol eder. Görsel dış servislerle paylaşılmaz; sadece çıkarılan başlık veya ISBN katalog servisine gönderilebilir.
4. Yazıların kapaktaki konumu ve yüksekliği analiz edilir. Kitap adı **Kitap Adı** alanına, yazar **Yazar** alanına ayrı ayrı otomatik aktarılır. ISBN, yayınevi ve seri/cilt bilgileri de doğrulanabildiklerinde tamamlanır. Yeşil kenarlı alanlar otomatik dolan alanlardır. Birden fazla olası cilt varsa uygulama cilt uydurmaz; seri adı ve yazar önerir, cilt uyarısı gösterir. Kapak tanınmazsa alanları elle doldurabilirsiniz.
5. Mükerrer kitap uyarısını ve tüm alanların doğruluğunu kontrol edip **Kaydet**'e basın. GitHub API yazma yetkisi yalnızca yönetici girişinde vardır.

Artık ayrıca **Görüntüden Bilgileri Tanı**, **Tanınan Metin** veya **Bu metinle kitap kataloğunda ara** düğmeleri/alanları yoktur. Bir fotoğraf seçildiği anda tanıma ve otomatik doldurma yapılır. İşlem devam ederken Kaydet geçici olarak devre dışıdır.

**Doğruluk sınırları:** Hiçbir OCR yöntemi her kitap fotoğrafından **%100 eksiksiz ve hatasız** başlık/yazar çıkaramaz. Kitap sırtı, kapak üstündeki süslü yazılar, düşük çözünürlük, bulanıklık ve ışıma hatalara neden olabilir. Bu sürüm eksik yazarı uyarır ve kaydedilmesine izin vermez, ancak otomatik doldurulmuş metni yönetici yine de kontrol etmelidir. OCR dil dosyalarının ilk indirilmesi ve kitap kataloglarına sorgu için internet gerekir. Özellikle ISBN genellikle *arka kapakta* bulunduğundan yalnızca ön kapak fotoğrafından ISBN elde edilemeyebilir. iPhone'da dosya seçicisi HEIC dosyası döndürür ve tarayıcı bunu JPEG'e dönüştürmezse, JPG/PNG olarak paylaşmanız gerekir. İlk kullanımda internet gereklidir; doğrudan kamera seçeneğinin davranışı telefonun tarayıcısına bağlıdır.

## 4. Mevcut v1.0 verileri

v1.0 uygulaması kitapları cihazın **localStorage** alanında tutuyordu. v2.3 yalnızca **GitHub üzerindeki paylaşılan JSON**'u değiştirir. v1.0'da 57 başlangıç kitabı dışında kendi eklediğiniz kayıtlar varsa:

1. Eski v1.0 uygulamasından **JSON yedeği** indirin.
2. v2.3 uygulamasına yönetici olarak giriş yapın.
3. **Yedekle ve Aktar → JSON/CSV İçe Aktar** ile bu dosyayı ekleyin.
4. Mükerrer kayıtlar atlanır. Kitaplık GitHub'da güncellenir.

v1.0 localStorage otomatik olarak GitHub'a gönderilmez; böylece istemeden farklı cihazlardaki kişisel veriler yayınlanmaz.

## 5. Windows / Android / iPhone kurulumu

- **Windows 10/11:** Chrome/Edge ile GitHub Pages URL'sini açın → menü → Uygulamayı yükle.
- **Android:** Chrome ile siteyi açın → menü → Uygulamayı yükle / Ana ekrana ekle.
- **iPhone:** Safari ile siteyi açın → Paylaş → Ana Ekrana Ekle.

Bu bir PWA'dır; `.exe`, `.apk`, `.ipa` dosyası değildir. iOS/Android tarayıcılarının kamera, dosya seçimi, Service Worker ve OCR desteği sürümlere göre değişebilir.

## 6. Dosya yapısı

```text
index.html                      Sayfa, yönetici oturumu, kamera ile otomatik formu
assets/config.js                GitHub repo/yönetici adı — ASLA gizli anahtar içermez
assets/github-store.js          GitHub login / SHA / commit / kapak yükleme
assets/cover-ocr.js             Türkçe/İngilizce OCR + metin geometrisi, yazar tespiti, seri denetimi, Open Library/Google Books doğrulaması
assets/book-details.js          Kitap konu açıklaması (özgün kısa özetler + doğrulanmış katalog araması)
assets/app.js                   Uygulama arayüzü ve yönetici denetimleri
assets/logic.js                 ISBN / arama / tekrar kontrolü / veri doğrulama
assets/seed-data.js             57 kitaplık açılış kataloğu
assets/covers/seed-*.webp       Başlangıç kapak küçük resimleri
assets/covers/custom/           Yönetici tarafından eklenecek kapaklar (GitHub API)
assets/styles.css               Responsive tasarım
data/library.json               Ortak yayımlanan kitap kataloğu (57 kitap)
.github/workflows/deploy.yml    Pages Actions dağıtımı
sw.js                           PWA çevrimdışı önbelleği
manifest.webmanifest            PWA tanımı
tests/test-logic.cjs            Temel iş kuralı testleri
tests/test-v2.cjs               GitHub entegrasyon sözleşmesi / OCR tahmin testleri
tests/test-v2-1.cjs             Telefon kamerası + direkt form + önbellek testleri
tests/test-v2-2.cjs             İki alan, OCR satır konumu, katalog doğrulama, seri belirsizliği, eksik yazar testleri
tests/test-v2-3.cjs             Konu metni, başlık-yazar eşleşmesi, detay ekranı, güvenlik, yeni CSV alanı testleri
```

**Hiçbir Supabase SQL şeması, `01_schema_rls.sql`, backend veya erişim anahtarı dosyası gerekmez.**

## 7. Testler ve sınırlamalar

Yerelde klasörün içinde:

```bash
python -m http.server 8000
node tests/test-logic.cjs
node tests/test-v2.cjs
node tests/test-v2-1.cjs
node tests/test-v2-2.cjs
node tests/test-v2-3.cjs
```

Doğrulananlar: 57 kitap kayıt bütünlüğü, ISBN, Unicode/Türkçe eşleştirme, seri algılama, GitHub kullanıcı adı/izin denetimi, GitHub yazma ve eşzamanlı değişiklik çakışması, taklit edilmiş tarayıcı API yanıtlarıyla ziyaretçi/yönetici giriş ve kapak OCR/form/commit akışı. **Gerçek GitHub hesabınızda giriş, gerçek Tesseract CDN/dil dosyası indirmesi ve fiziksel iOS/Android cihazı uçtan uca test edilmemiştir.**

### Lisans ve veri güvenliği

Kod MIT lisanslıdır. Kitap kapağı görselleri ve Tai_Soft marka içeriği ilgili hak sahiplerine aittir. Public GitHub deposuna görselleri yüklemekten önce haklarınızı ve yayın izninizi kontrol edin.


## 8. Kitap kapağına dokunarak detayları açma (v2.3)

1. **Kitaplığım** sayfasında istediğiniz kitabın **kapak görseline** tıklayın veya telefondan dokunun. Aynı özellik yönetici hesabının Genel Bakış / Alacaklarım ekranlarında da kullanılabilir.
2. Açılan **Kitap Detayları** penceresinde kitabın adı, yazarı, **Durum** etiketi, **Notlar** ve **Kitabın Konusu** görüntülenir. Kayıtta not yoksa *Henüz not eklenmedi* ifadesi görünür.
3. **Konu açıklaması** önce GitHub kataloğundaki `description` alanından yüklenir. Boşsa tanınmış eserler için kısa özgün özet veya çevrimiçi katalogdan doğrulanmış açıklama görüntülenir. Harici katalog verisi bulunmayabilir ve her kitap için açıklama garanti edilmez.
4. Yönetici olarak giriş yapıldıysa *Kitabı Düzenle* seçeneğiyle **Notlar** ve **Kitabın Konusu / Açıklaması** alanları değiştirilip GitHub’a kaydedilebilir. Katalogdan getirilen uygun bir açıklamayı doğrudan kaydetme düğmesi de görünür.
5. Açıklamaların çevrimiçi sorgulanması için internet gerekir; katalog servisleri kota, yayın hakkı, tarayıcı ve erişim koşullarına bağlıdır. Daha önce yönetici tarafından kaydedilmiş metin GitHub kataloğundan çevrimdışı önbelleğe alınır.

**GitHub mevcut verilerini koruma:** Projeyi güncellerken varsa sunucuda değiştirilmiş `data/library.json` dosyanızın üzerine başlangıç katalog dosyasını **yazmayın**. Güncel `index.html`, `assets/*.js`, `assets/styles.css` ve `sw.js` dosyalarını yükleyin; katalog zaten varsa olduğu gibi bırakın. Açıklama alanı eski kayıtlar için opsiyoneldir.

**Kişisel veri uyarısı:** Notlar ve açıklamalar public GitHub Pages üzerinden ziyaretçilere görünür. Ödünç alan kişinin adı, telefon numarası, adresi veya gizli kişisel notları bu alanlara yazmayın. GitHub Pages özel ziyaretçi girişi sağlamaz.


## v2.6.1 — Sayfa başına git düğmesi

- Sayfa 300 pikselden fazla aşağı kaydırıldığında **sağ alt köşede ↑** düğmesi görünür.
- Düğmeye basıldığında sayfa yumuşak biçimde yukarı kayar. Hareket azaltma ayarı açık olan cihazlarda animasyonsuz çalışır.
- Mobil yönetici ekranında alt menünün üzerinde, ziyaretçi ekranında sağ alt köşede konumlanır.
- Açık bir iletişim penceresi (kitap detayları / giriş / kayıt) varken düğme gizlenir.
- Verileri değiştirmez; yönetici ve ziyaretçi erişimleri aynen korunur.

**Yalnızca güncelleme kurulumu:** `index.html`, `assets/styles.css`, yeni `assets/back-to-top.js` ve `sw.js` dosyalarını aynı yollara yükleyin. `data/library.json` ve `assets/covers/` klasörlerine dokunmayın. GitHub Pages dağıtımından sonra bir kez sayfayı yenileyin.
