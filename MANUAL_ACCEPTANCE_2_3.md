# #2 / #3 — Yerleşim ve tank seçimi manuel kabul planı

Yalnızca test ortamında: [Web](https://furkanfiliz1.github.io/bomakvaryum/) · [Expo web](https://furkanfiliz1.github.io/bomakvaryum/mobil/). Canlı veri kullanmayın. Her satırı web ve mobilde ayrı deneyin; sonuç OK / Hata / Veri yok olarak kaydedilebilir. Fiziksel iPhone testi ayrıca yapılmalıdır.

| No | Ekran / adım | Beklenen | Web | Mobil |
|---|---|---|---|---|
| 1 | Satış, alış ve yeni stok formunda hedef seçilmeden aç | 2D seçici açık, kat → oda → set → bölüm seçilir; liste de kullanılabilir | ☐ | ☐ |
| 2 | Önceden seçili tank ile form aç | Seçim korunur; planı açmak isteğe bağlı; liste aynı sonucu verir | ☐ | ☐ |
| 3 | Yavru/çift ekle, hedef seç; taşıma ve çoklu boylama | Aynı izinli hedefler, doğru bölme; çoklu satırlarda plan isteğe bağlı | ☐ | ☐ |
| 4 | Yerleşim → 2D oda → Boş akvaryum / bölme | Boş bölüm bulunan setler vurgulu; eşleşmeyenler soluk; liste bölümün adını gösterir | ☐ | ☐ |
| 5 | Bölünmüş tankın bir bölümü boş, diğeri dolu | Yalnız boş bölüm eşleşir; aktif çift, yumurta veya sayılmamış stok boş sayılmaz | ☐ | ☐ |
| 6 | Eşleşen bölümü seç (başka oda/kat dahil) | İlgili kat, oda, set, bölüm ve detay açılır; işlem otomatik yapılmaz | ☐ | ☐ |
| 7 | Satış boyu stok olan set; damızlık ve satış altı seti | İlk sette yeşil nokta ve satış filtresi eşleşmesi; damızlık/satış altı tek başına eşleşmez | ☐ | ☐ |
| 8 | Satış filtresinden önden/3D görünüme geç | Doğru bölüm gösterilir; diğer öncelikli durumlarla birlikte etiket veya detayda satış bilgisi görünür | ☐ | ☐ |
| 9 | İş takibinde açık 20/30/40. gün deneme veya serbest yüzüş kontrolü olan tank | Üretim kontrolü filtresinde görünür; turuncu set noktası, bölümde kontrol etiketi | ☐ | ☐ |
| 10 | Tamamlanmış veya ileri tarihe ertelenmiş iş (40. gün hariç) | Kontrol eşleşmesi kaldırılır; 40. gün zorunlu kontrol kuralı korunur | ☐ | ☐ |
| 11 | Tüm akvaryumlar filtresine dön; farklı kata/odaya git | Normal görünüm geri gelir; plan geometrisi, stok ve doluluk değişmez | ☐ | ☐ |
| 12 | Yerleşim editöründe set seç/döndür/kopyala ve planı kaydetmeden çık | İşlem görünümündeki filtreler düzenleme modunu etkilemez; taslağın mevcut kuralları korunur | ☐ | ☐ |
| 13 | iPhone: filtre ve arama listesi aç/kapat, çoklu bölme seç | Boş ekran/donma olmamalı; geri dönüş ve klavye çalışmalı | — | ☐ |

Hata bildirimi: satır no, platform/cihaz, tank/bölüm kodu, beklenen ve görülen sonuç, ekran görüntüsü. Issue #2 ve #3 manuel kabul tamamlanana kadar açık kalır.
