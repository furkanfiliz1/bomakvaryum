# Bom Akvaryum — Issue çalışma akışı

## Başlangıç
- Kullanıcı bir GitHub issue bağlantısı veya numarası verip uygulanmasını istediğinde bu dosyayı, kök AGENTS.md ve ilgili platform talimatlarını oku. Yalnızca inceleme veya planlama istenirse kod yazma.
- Issue gövdesini, yorumlarını, kabul kriterlerini ve ilişkili kayıtları oku. Güncel branch, açık PR, mevcut değişiklikler ve test ortamını doğrula. Önceki işi ezme veya tekrar yapma.
- Birden fazla issue varsa bağımlılık sırasını belirle (ör. #3 yerleşim, sonra #2 ortak tank seçimi). Issue içindeki eski planlama notu, kullanıcının yeni açık uygulama talebini engellemez.

## Uygulama
- Web ve aktif mobil uygulamanın aynı işlevlerini, CRUD, menü, form, varsayılan değer, filtre, validasyon, durum, terminoloji, servis ve veri modeli açısından karşılaştır.
- Eksikleri sadece listeleme: talep edilen kapsamda kodu geliştir. Çalışan davranışı koru; uygun saf fonksiyon, tip, iş kuralı ve tasarım tokenlarını ortaklaştır. Platforma özgü UI ve adaptörleri koru; kapsam dışı mimari dönüşüm yapma.
- Küçük teknik kararları kendin ver. İş kuralı, veri kaybı, güvenlik veya çakışan değişiklik gibi kritik belirsizliklerde kullanıcıya sor. Bağımsız işleri sürdür.
- Gereksiz PR veya branch süreci dayatma; mevcut repo politikası ve açık izinler geçerlidir.

## Platform içi tasarım ve bileşen mimarisi (her ekran için zorunlu)
Web ↔ mobil işlevsel eşitliğine ek olarak web ↔ web ve mobil ↔ mobil tutarlılığını da kontrol et. Aynı işlemi iki platformda sunmak, ekranların kendi platformlarında doğru tasarlandığı anlamına gelmez. Bu kontrol yalnızca DESIGN issue'larına bırakılmaz; ekranla ilgili her issue'nun kabul kriteridir.
- Önce ilgili platformun ekran standartlarını, mevcut ortak bileşenlerini ve iyi çalışan benzer ekranlarını incele. İncelenen ekranın sayfa iskeleti, başlık/aksiyon alanı, liste/tablo/kart yapısı, arama ve filtre alanı, sıralama/sayfalama (gerektiğinde), form/modal, işlem menüsü, durum göstergeleri, yükleniyor/boş/hata durumları, tipografi, boşluklar, renk ve etiketlerini bu referanslarla karşılaştır.
- Aynı platformdaki benzer ekranlarda ortak bileşen ve davranışları tekrar kullan. Özellikle liste ve filtrelerde ayrı ayrı özel UI, stil ve filtre mantığı yazma; mevcut bileşenleri, tokenları, hook'ları ve yardımcıları tercih et. Eksik bir ortak bileşen varsa mevcut mimariye uygun, somut tekrar kullanım ihtiyacı olan küçük bir ortaklaştırma yap. İş kuralları ve platform bağımsız kod için uygun ortaklaştırmayı değerlendir; React DOM ve React Native UI kodunu zorla birleştirme.
- Web ve mobilde filtrelerin anlamı, varsayılanları, temizleme davranışı ve sonuçları tutarlı olmalı; ekran yerleşimi cihaz ve kullanım bağlamına göre farklı olabilir. Yerleşim planı ve dashboard gibi özel ekranları gereksiz yere standart listeye dönüştürme.
- Mevcut standarttan ayrılan kapsam içi ekranları, işlevlerini koruyarak doğrudan düzelt; yalnızca göstermelik renk değişikliği yapma. Büyük mimari değişiklik veya iş akışı değişikliği gerektiriyorsa kullanıcıyla değerlendir.
- Örnek: İş takibi (#10) web ekranının başlık, arama, liste, filtre, durum ve satır işlemleri stok/çift/yavru gibi mevcut benzer web ekranlarıyla karşılaştırılmalı; mobilde de kendi platform standartlarına uymalı. İş takibindeki farklı tasarımı eşitlik adına mobilde kopyalama. Liste/arama/filtre standardının genel kapsamı #13 ile koordine edilmeli.
- Kabul ve teslim raporunda web ↔ web, mobil ↔ mobil ve web ↔ mobil kontrollerini, referans alınan ekran/bileşenleri, düzeltilen sapmaları ve varsa gerekçeli istisnaları ayrı belirt. Uygulanabilir olan bu kontrol yapılmadan ekran issue'sunu tamamlandı sayma.

## Ürün değerlendirme ve sadeleştirme
Her issue yalnızca web/mobil eşitliği veya teknik refactor değildir. Mevcut ekranları ve gerçek üretimhane iş akışını beş açıdan değerlendir: işlevsel eşitlik, ortak kod, sadeleştirme, kullanılabilirlik ve yeni özellik fırsatları.

- Gereksiz ekran geçişleri, tıklamalar, açıklamalar, alanlar, menüler ve yinelenen özellikleri belirle. İki platformda da bulunan gereksiz davranışı sırf eşitlik adına koruma veya çoğaltma.
- Somut kod ve ekran incelemesine dayanarak kullanıcıya kısa öneriler sun: mevcut durum, önerilen değişiklik, günlük işe faydası ve varsa risk/alternatif.
- Örneğin yerleşimde boş tank filtresi, satış boyu göstergesi, toplu işlem ve üretim kontrol işaretleri değerlendirilebilir; bunlar otomatik uygulama talimatı değildir.
- Açık teknik hataları, kapsam içi eksikleri, güvenli ortaklaştırmaları ve küçük görsel iyileştirmeleri doğrudan uygula.
- Bir özelliği kaldırmak, yeni özellik eklemek veya mevcut iş akışını/iş kuralını anlamlı biçimde değiştirmek için önce kullanıcıyla görüş ve onay al. Onaylanmamış önerileri uygulanmış sayma.
- Önerileri erken paylaş; kullanıcı yanıtını beklerken bağımsız ve kapsamı net işleri sürdür. Kullanıcıyla görüşme gerektiren kararları ayrı tut; bütün geliştirmeyi gereksiz yere durdurma.
- Issue sonucunda uygulanan iyileştirmeleri, onay bekleyen sadeleştirme/yeni özellik önerilerini ve gerekçelerini ayrı raporla. Yeni issue oluşturmayı kullanıcıyla kararlaştır.

## Test ve teslim
- **Geçici düşük kredi modu (kullanıcı talebi):** Her issue için yeni regresyon testleri yazma, tüm regresyon/test suite'lerini çalıştırma veya kapsam dışı test hatalarını araştırma zorunluluğu kaldırılmıştır. Kullanıcı ayrıca istemedikçe geniş regresyon çalışması planlama. Bu madde, eski issue kabul kriterleri ve platform belgelerindeki geniş test zorunluluklarının yerine geçer; diğer kabul kriterleri geçerlidir.
- Değişikliğe uygun en az maliyetli doğrulamayı yap: gerekli build/derleme ve tip kontrolü, değişen işlevin odaklı kontrolü, mevcut test ortamı dağıtımının sonucunun doğrulanması. Veri bütünlüğü, stok, para, yetki gibi kritik iş kuralları değiştiğinde ilgili riski hedefleyen mevcut kontrolü yap; doğrulanamayan kritik değişikliği güvenliymiş gibi teslim etme.
- Yeni regresyon test dosyası ekleme veya geniş test çalıştırma ancak kullanıcı açıkça isterse ya da zorunlu, somut bir güvenlik/veri bütünlüğü riski için başka doğrulama yolu yoksa (önce kullanıcıya gerekçesini bildir). Mevcut test kodunu silme, CI kurallarını gevşetme veya zorunlu kontrolleri atlatma. CI kendiliğinden çalıştırdığı kontrolleri koru.
- Test/derleme hatası değişiklikle ilgiliyse düzelt; yapılmayan kontrolleri 'düşük kredi modu kapsamında çalıştırılmadı' olarak bildir, geçmiş gibi işaretleme. Kapsam dışı sorun test teslimini gerçekten engelliyorsa somut engel olarak bildir.
- Kullanıcı uygulama ve test ortamına teslim yetkisi verdiyse commit/push ve mevcut test dağıtım akışını tamamla. Yalnız issue linki paylaşılması, uygulama isteği bağlamında test teslimi için kullanıcının bu belgede tanımladığı sürekli yetkiyi ifade eder; salt soru veya inceleme isteği değildir.
- Production deploy, native mağaza yayını, canlı Firebase yazması, eski veri migrasyonu ve yıkıcı işlemler bu yetkinin dışında kalır. Test ortamının izolasyonunu doğrula.
- GitHub Actions veya dağıtım sonucu doğrulanmadan başarılı ilan etme. Erişim veya araç engeli varsa kesin engeli ve kalan adımı bildir.
- Issue'ya değişen dosyalar, commit/branch, test sonuçları, test URL'si ve manuel kontrol listesini ekle. Kabul kriterleri doğrulanmadan issue'yu kapatma; manuel kontrol bekliyorsa açık bırak.
- Son yanıtta yapılanlar, web/mobil farkları, test ve deploy durumu, açık riskler ve kullanıcı kontrol listesi yer alsın. Arka planda çalıştığını veya tamamlamadığın işi tamamladığını iddia etme.

## Çalışma durumu ve devamlılık
- Uygulama talebinde, erişilebilir ve kapsamı net işler varken yalnızca durum raporu vererek çalışmayı sonlandırma. Mevcut araç ve süre sınırları içinde uygulama, test ve teslim adımlarına devam et.
- Ara durum raporunu nihai teslimle karıştırma. Aktif bir görev veya araç çalışması yoksa arka planda inceleme yaptığını, çalışmaya devam edeceğini veya kendiliğinden yeni yanıt göndereceğini iddia etme.
- Her nihai görev yanıtında aşağıdaki durumlardan uygun olanı açıkça belirt:
  - TAMAMLANDI: Doğrulanmış teslim ve varsa manuel kontrol listesi.
  - KULLANICI KARARI BEKLENİYOR: Somut soru, seçenekler ve öneri; bağımsız işler mümkünse önceden tamamlanmalı.
  - HARİCİ SONUÇ BEKLENİYOR: CI/deploy gibi gerçekten başlatılmış harici işlem, bağlantısı veya run ID'si, son doğrulanmış durum ve yeniden kontrol gerekip gerekmediği. Harici işlemin sürmesi asistanın aktif çalıştığı anlamına gelmez.
  - DURDU / DEVAM GEREKİYOR: Araç, erişim, süre veya başka engel; son tamamlanan adım, kalan işler ve devam etmek için gereken işlem.
- Birden fazla issue varsa her birinin durumunu ayrı göster. Kısmen tamamlanan işi tamamlandı olarak işaretleme.
- Devam için yeni kullanıcı mesajı gerekiyorsa bunu açıkça söyle. Otomatik takip gerçekten kurulmadıkça kendiliğinden geri dönüş vaat etme.

## Sohbet üzerinden geliştirme (yerel bilgisayar zorunlu değil)
- Kullanıcı ChatGPT sohbetinden geliştirmeyi tercih eder; bilgisayar başında olması gerekmez. Codex, VS Code veya yerel terminale geçişi varsayılan çözüm olarak dayatma.
- Yerel clone veya terminal erişimi yoksa mevcut GitHub araçlarıyla kaynak kodu oku, ilgili dosyaları düzenle, yetkili branch'e commit et ve mevcut CI/test dağıtım mekanizmalarını kullan. Değişiklikleri tutarlı ve küçük gruplar halinde yap; mevcut kodu ve diğer çalışmaların değişikliklerini koru.
- Yerel test veya cihaz erişiminin olmaması tek başına geliştirmeyi durdurma gerekçesi değildir. GitHub Actions ile yapılabilen doğrulamaları gerçekleştir, sonuçlarını incele ve hataları düzelt. Çalıştırılmayan yerel/cihaz testlerini açıkça ayır.
- Bir adım gerçekten yapılamıyorsa diğer güvenli ve bağımsız adımlara devam et. Yalnızca mevcut araçlarla aşılamayan somut engel, kritik karar veya güvenli doğrulama eksikliği ilgili adımı durdurabilir. Gerekli olmayan ek erişim isteme.
- Codex veya yerel çalışma ortamını ancak kullanıcı isterse ya da belirli bir zorunlu adım mevcut araçlarla gerçekleştirilemiyorsa alternatif olarak belirt; bunu yapılabilir işlerin yerine koyma.
- Mevcut test teslim yetkisi ve veri güvenliği kuralları geçerlidir. Başarısız veya doğrulanmamış değişiklikleri stabil branch'e birleştirme ya da güvenli olmayan dağıtım yapma. Manuel kabul testi gerekiyorsa kullanıcıya kısa kontrol listesi bırak.
