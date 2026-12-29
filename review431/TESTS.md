# RoomStudio TEST 43.1 · Otomatik test kaydı

[Kaynak 113b10f](https://github.com/morukoyunda/roomstudio/commit/113b10fa7f58a7f543a7883120b75ff074b1290f) · [Ekran karşılaştırmaları](https://morukoyunda.github.io/roomstudio-preview/review431/)

Her koşu 49 zorunlu ve bir tarihsel senaryo içerir. npm test -- --project chromium ve npm test -- --project webkit kullanıldı. Test başına otomatik tekrar kapalıdır.

İlk WebKit koşusunda B15 eski sw.js dosyasına erişim hatası verdi. Bu koşu yayın kontrolünden geçmedi. Aynı test tek işçide art arda üç kez geçti. Tüm WebKit paketi aynı commit'ten üretilen dosyalarla yeniden çalıştırıldı. İlk ağ hatasının kesin nedeni doğrulanamadı.

B16, V0.39 kodundaki zorla yenilemenin açık sihirbazı kapatmasıdır. İstisna yalnız bu tarihi hata imzasına uygulanır. Adaya doğrudan geçişler ayrıca zorunludur. WebKit sürükleme için fare, düğme etkileşimleri için dokunma kullanır.

Fiziksel iPhone, iPad ve Android cihaz testleri ve ana ekrandan kurulu PWA kabulü NOT RUN.

| Senaryo | Chromium | WebKit ilk | WebKit tekrar |
|---|---|---|---|
| B11 yenileme sonrasında kayıt | passed | passed | passed |
| B12 cm JSON indirme | passed | passed | passed |
| B13 eski JSON açılı ve bağlantılı duvarları korur | passed | passed | passed |
| B17 RS-001 bozuk kayıt korunur | passed | passed | passed |
| B18 RS-002 eski sekme güncel kaydı ezemez | passed | passed | passed |
| RS-001 bilinmeyen alanlar korunur, kurtarma onay ve yedek gerektirir | passed | passed | passed |
| RS-002 eşzamanlı yazarlar iki tasarımı da korur | passed | passed | passed |
| RS-014 salt çizim kaydetmez | passed | passed | passed |
| RS-003 uyarı ve JSON kurtarma QuotaExceededError | passed | passed | passed |
| RS-003 uyarı ve JSON kurtarma SecurityError | passed | passed | passed |
| RS-001 bozuk kayıt varken yeni oda ve kurtarma erişilebilir | passed | passed | passed |
| B01 açılış | passed | passed | passed |
| B02 tanıtımı atlama tercihi | passed | passed | passed |
| B03 dört aşama 375x667 | passed | passed | passed |
| B04 dört aşama 667x375 | passed | passed | passed |
| B05 sıfır genişlik engellenir | passed | passed | passed |
| B06 ölçü düzeltildiğinde devam | passed | passed | passed |
| B07 dört duvar ve zemin | passed | passed | passed |
| B08 köşe ekle, geri al, yinele | passed | passed | passed |
| B09 köşe sürükleme ve geri alma | passed | passed | passed |
| B10 WebGL yoksa 2D plan | passed | passed | passed |
| Snap yakalama, tutma ve bırakma | passed | passed | passed |
| RS-017 onarım metni seçenek sayısına uyar | passed | passed | passed |
| B20 analitik alan, sınır ve iki zemin üretim yolu | passed | passed | passed |
| B21 pozitif alanlı kesişen sınır reddedilir | passed | passed | passed |
| B22 RS-008 yarım cm seviye farkında alan korunur | passed | passed | passed |
| B14 çevrimdışı açılış ve sihirbaz | passed | passed | passed |
| B15 V0.39 → V0.40 çevrimdışı model | passed | failed | passed |
| B16 RS-012 V0.39 → V0.40 açık sihirbazı korur (tarihsel) | failed | failed | failed |
| B19 RS-004 SVG navigasyonundan sonra çevrimdışı başlangıç | passed | passed | passed |
| RS-012 V0.40 → V0.43.1 Sketch, geçmiş, model ve çevrimdışı güncelleme | passed | passed | passed |
| RS-012 kurulum reddi sonrası çalışan V0.40 korunur missing | passed | passed | passed |
| RS-012 kurulum reddi sonrası çalışan V0.40 korunur mixed | passed | passed | passed |
| RS-004 manifest ve ilgisiz gezinmeler HTML kaydını değiştirmez | passed | passed | passed |
| Birden fazla dokunma hareketi sonrası hemen Geri Al | passed | passed | passed |
| D03 dönüş ve dokunma 320x568 | passed | passed | passed |
| D03 dönüş ve dokunma 393x852 | passed | passed | passed |
| D03 dönüş ve dokunma 768x1024 | passed | passed | passed |
| RS-012 V0.41 → V0.43.1 Sketch, geçmiş, model ve çevrimdışı güncelleme | passed | passed | passed |
| Şema geçişi özgün veriyi korur | passed | passed | passed |
| Yarım cm zemin JSON ve yerel kayıt | passed | passed | passed |
| RS-012 V0.42 → V0.43.1 Sketch, geçmiş, model ve çevrimdışı güncelleme | passed | passed | passed |
| V43 sekiz oda türü ve serbest eşya seçimi | passed | passed | passed |
| V43 taslak, geçmiş ve liste çevrimdışı korunur | passed | passed | passed |
| V43 v1 içe aktarım ve desteklenmeyen geometri koruması | passed | passed | passed |
| RS-012 V0.43 → V0.43.1 Sketch, geçmiş, model ve çevrimdışı güncelleme | passed | passed | passed |
| R02 çevrimdışı sekiz farklı illüstrasyon | passed | passed | passed |
| R03 girinti korunur, otomatik sığdırma ve araçlar | passed | passed | passed |
| R04 v2 oda, öneriler, tüm liste ve v3 JSON geçmişi | passed | passed | passed |
| R04 kayıt ile eşleşmeyen plan reddedilir | passed | passed | passed |
