# RoomStudio TEST 41.1

PR #1 — c16f567c6b6fd078538f116a74edbf2662e5ae77 temel alınan test kopyası.
D03 yön değişimi düzeltmesi. Test kayıt anahtarları ve PWA kimliği korunur. Yalnız yapay test verileri kullanın.

## Depolama

GitHub Pages aynı hesap altındaki proje yollarına aynı origin verir.
Yol ayrımı localStorage, IndexedDB ve Cache Storage için bir güvenlik sınırı
sağlamaz. Tam izolasyon için iOS/iPadOS 17+ üzerinde yeni bir Safari profili
kullanın ve bu profilde canlı RoomStudio'yu hiç açmayın. Başka bir seçenek
tamamen ayrı bir HTTPS alan adıdır. Aynı profilde tarayıcı kotası paylaşılır.
Genel site verilerini temizlemeyin.

- Proje ve Web Locks anahtarı rsPreview41.project, yedekler rsPreview41.project.backup.*
- localStorage tercihleri rsPreview41.intro.v1.hide ve rsPreview41.discover.v1.seen
- IndexedDB rsPreview41.saves
- Cache Storage rsPreview41-shell-v41-1. Aktivasyonda başka cache listelenmez
  veya silinmez. V0.40 temizleme önekiyle çakışmaz.
- Worker yalnız göreli ./ kapsamında. Manifest kimliği, scope ve başlangıç
  adresi bu dizine aittir. Üretim yoluna yönlendirme yapılmaz.
- Başlık, rozet, ana ekran ismi ve indirilen JSON dosya adları TEST için
  ayrıldı. Dosya biçimi, geometri ve sihirbaz davranışları değişmedi.
- Değişen HTML ve manifest için sw.js SHA-256 özetleri yeniden üretildi.

## Doğrulama

Yerel Chromium'da /roomstudio/ altında 980776a kopyası ve aynı kökte
/roomstudio-preview/ altında test kopyası çalıştırıldı. Boş başlayan test
oturumunda oluşturulan beş yüzeyli oda ile dört yüzeyli örnek canlı model
çevrimdışı yeniden açıldı. Canlı örnek kayıt, tercih ve yedek, IndexedDB
işaret değeri, iki cache içindeki yanıt özetleri ve worker adresi korundu.
Fiziksel Safari kabulü ve sürüm yükseltmesi bu kontrolün dışındadır.
