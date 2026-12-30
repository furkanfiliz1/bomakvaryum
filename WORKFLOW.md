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
- AGENTS.md ve ilgili platform belgelerindeki testleri çalıştır; ilgili regresyon testlerini ekle. Başarısız testleri incele ve düzelt. Çalıştırılamayan testleri açıkça bildir.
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
