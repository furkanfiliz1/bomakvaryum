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

## Test ve teslim
- AGENTS.md ve ilgili platform belgelerindeki testleri çalıştır; ilgili regresyon testlerini ekle. Başarısız testleri incele ve düzelt. Çalıştırılamayan testleri açıkça bildir.
- Kullanıcı uygulama ve test ortamına teslim yetkisi verdiyse commit/push ve mevcut test dağıtım akışını tamamla. Yalnız issue linki paylaşılması, uygulama isteği bağlamında test teslimi için kullanıcının bu belgede tanımladığı sürekli yetkiyi ifade eder; salt soru veya inceleme isteği değildir.
- Production deploy, native mağaza yayını, canlı Firebase yazması, eski veri migrasyonu ve yıkıcı işlemler bu yetkinin dışında kalır. Test ortamının izolasyonunu doğrula.
- GitHub Actions veya dağıtım sonucu doğrulanmadan başarılı ilan etme. Erişim veya araç engeli varsa kesin engeli ve kalan adımı bildir.
- Issue'ya değişen dosyalar, commit/branch, test sonuçları, test URL'si ve manuel kontrol listesini ekle. Kabul kriterleri doğrulanmadan issue'yu kapatma; manuel kontrol bekliyorsa açık bırak.
- Son yanıtta yapılanlar, web/mobil farkları, test ve deploy durumu, açık riskler ve kullanıcı kontrol listesi yer alsın. Arka planda çalıştığını veya tamamlamadığın işi tamamladığını iddia etme.
