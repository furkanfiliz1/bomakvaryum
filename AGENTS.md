# Bom Akvaryum — Agent çalışma kuralları

## Issue çalışma akışı
- Her issue görevinden önce kökteki [WORKFLOW.md](WORKFLOW.md) dosyasını oku ve uygula.
- Kullanıcının issue uygulama talebi, WORKFLOW.md kapsamındaki test teslimi için sürekli yetkidir; production ve canlı veri işlemleri hariçtir.

## Repository yapısı
- `web/`: React + TypeScript + Vite uygulaması.
- `mobile/`: React Native CLI ve `mobile/expo-pilot/`: Expo uygulaması. Aktif mobil akışın Expo karşılığını da incele.
- Bunlar aynı işletme ürününün iki istemcisidir. Henüz paylaşılan workspace paketleri yoktur. Mimarilerini yalnızca bu dosya nedeniyle birleştirme.
- Görevden önce `git status`, aktif branch, ilgili package.json ve mevcut modül servislerini incele. Kullanıcının yerel değişikliklerini koru.

## Kapsam ve eşitlik
- Kullanıcı yalnızca bir platformu açıkça hedeflemedikçe, işlevsel değişikliklerde hem web hem mobil karşılığını incele ve fonksiyonel eşitliği kabul kriteri olarak değerlendir.
- Dashboard göstergeleri/uyarıları, yavru ve üretim kontrol görevleri, satış/alış, stok hareketleri, tank yerleşimi, müşteri/tedarikçi bakiyesi, kasa ve tahsilat dahil iş kuralları tutarlı olmalı.
- Eşitlik aynı UI kodu veya görünüm anlamına gelmez; aynı iş anlamı, yetki, doğrulama, durum, hesaplama, hata ve uyarı davranışı anlamına gelir.
- Var olmayan davranışı kopyalama: önce kod ve dokümandan kuralı doğrula. Eksik, farklı, uygulanmış, test edilmiş ve planlanan işleri ayrı raporla.
- Dashboard'daki yavru uyarısı gibi küçük bir değişiklikte dahi her iki platformun veri kaynağı, tarih hesabı, görünürlük koşulları, navigasyon ve uyarı tekrarını kontrol et.

## Mevcut dokümantasyon
- Web için `web/AGENTS.md`, `web/WEB_V2.md`, `web/P0_TESTING.md`, `web/REFACTOR_PLAN.md`, `web/BREEDING.md` ve ilgili modül dokümanlarını oku.
- Mobil için `mobile/MOBILE_V2.md`, `mobile/TEST_V2.md`, `mobile/SCREEN_STANDARDS.md` ve ilgili testleri oku.
- Web'deki önceki 'mobil kapsam dışı' ifadesi artık ürün genelinde geçerli değil. Web klasörüne özel talimatlar web mimarisini korur; platformlar arası eşitlik ve raporlama için bu kök dosya geçerlidir.
- Eski dokümanlarda geçen `develop-v2`, `expo-pilot` veya önceki repository adları tarihsel bağlam olabilir; güncel branch ve yol bilgisini Git'ten doğrula.

## İş kuralları ve veri güvenliği
- Açıkça talep edilmeyen iş kurallarını, Firebase proje bağlantılarını, Firestore şemasını, erişim kurallarını, kayıt kimliklerini ve mobil bundle/package ID'lerini değiştirme.
- Canlı veride test yazması, otomatik eski kayıt migrasyonu, seed, toplu silme, sahte başarılı işlem veya ödeme/stok düzeltmesi yapma.
- Yazma testlerini yalnızca doğrulanmış izole test ortamında ve sentetik verilerle yap.
- Stok, kasa, bakiye ve ödeme hareketlerinde transaction, idempotency ve veri tutarlılığını koru. Kısmi tahsilat ve alış ödemesi stoğu mükerrer etkilememeli; para iadesi ile işlem iptali ayrıdır.
- Net, tahmini ve sayılmamış stok farklıdır; otomatik birleştirme veya tahmini değerleri kesin toplam gibi sunma.
- Türkiye saat dilimini (`Europe/Istanbul`), yerel takvim gününü ve TRY tutar gösterimini koru.
- Sırları, kullanıcı parolalarını, servis hesabı anahtarlarını, imza materyalini veya gerçek işletme verilerini koda, test çıktısına, loglara ya da Git'e ekleme. Var olan dosyalarda şüpheli bilgi varsa içeriği tekrarlamadan bildir.

## Uygulama ve test
- Gereksiz yeniden yazım, dependency güncellemesi, Turborepo/pnpm/shared package dönüşümü yapma. Önce mevcut kodu düzelt.
- Komutları repository kökünde değil, ilgili uygulama klasöründe çalıştır.
- WORKFLOW.md içindeki geçici düşük kredi modu geçerlidir: yeni regresyon testi yazma ve tüm test paketlerini çalıştırma zorunlu değildir. İlgili platformda yalnız gerekli build/tip kontrolü ve değişikliğe yönelik kontrolleri seç. Eski issue ve platform belgelerindeki geniş test yükümlülüğü bu kuralla geçici olarak daraltılmıştır. Mevcut CI ve test kodunu koru.
- Web: bağımlılıklar gerektiğinde `npm ci --legacy-peer-deps`; temel doğrulama için uygun olduğunda `npm run ts-check` ve `npm run build-test`. Mobil: bağımlılıklar gerektiğinde `npm ci`; aktif mobil uygulamaya uygun derleme ve odaklı kontrol. Tüm test paketleri, geniş lint taraması ve native cihaz testleri her issue'da zorunlu değildir; mevcut zorunlu CI kontrolleri ve kritik veri bütünlüğü doğrulamaları geçerlidir.
- Eski hatalar ve test engellerini değişiklik kaynaklı regresyonlardan ayır. Çalıştırılmayan testi geçti olarak bildirme.
- Her görev sonunda web/mobil değişen dosyaları, doğrulanan iş kurallarını, test komutları ve sonuçlarını, açık riskleri, commit/push/deploy durumlarını açıkça belirt.

## Git, CI ve dağıtım
- Kullanıcının açık izni veya WORKFLOW.md kapsamındaki sürekli test teslim yetkisi olmadan commit, push, merge, release veya deploy yapma. Production ve native mağaza yayını için ayrıca açık izin gerekir.
- `main` stabil kaynak olarak değerlendirilsin; başka branch politikası otomatik dayatılmasın.
- GitHub Actions workflow dosyaları repository kökündeki `.github/workflows/` altında olmalıdır. `mobile/.github/workflows/` altındaki dosyaların otomatik çalışacağını varsayma.
- Geçiş nedeniyle iş akışlarındaki çalışma dizini, path filtreleri, cache lockfile yolu ve branch tetikleyicilerini ayrıca incele.
- Web Pages yalnız test için `/bomakvaryum/`, Expo Pages `/bomakvaryum/mobil/` altında yayınlanır. Production bomakvaryum.com manuel build ve dosya yükleme akışı korunur; Pages dışı Vite base `/` ve çıktı dizinleri değiştirilmez. Expo baseUrl yalnız CI export sırasında ayarlanır; native kimlikler korunur.
- GitHub Pages, test/production Firebase ve native mobil dağıtım birbirinden ayrı süreçlerdir. Test Firebase dışındaki sistemlere otomatik bağlanma, deploy veya yazma yapma.
- `npm run dev` ile test Firebase'in kullanıldığını varsayma; ortamı doğrula.
