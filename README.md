# Ekspertiz Software

Bu klasörün içindeki dosyaları GitHub deposunun köküne koyun. Render'da New → Blueprint ile depoyu seçin. Alternatif olarak New → Web Service için ad olarak ekspertizsoftware, çalışma ortamı olarak Node, plan olarak Free, build komutu olarak `npm run build`, başlangıç komutu olarak `npm start` girin.

- Ana sayfa / ve /index.html adreslerinden açılır.
- /panel için mevcut Cloudflare oturumu yerine aynı hesapla yeniden giriş yapılır.
- /ekspertiz.zip V3.0 sürümüdür. Derleme sırasında indirme açık olmalıdır. Dosyanın SHA-256 değeri derlemede ve açılışta kontrol edilir.
- Duyuru, giriş doğrulaması ve indirme izni mevcut Cloudflare Pages uygulamasını kullanır. Eski projeyi silmeyin. Bu hizmete erişilemezse indirme ve yönetim kapanır.
- /healthz sunucu durumunu bildirir.
- Kurulum dosyasını değiştirmek için yeni sürümü doğrulayıp build.js ve server.js içindeki beklenen SHA-256 değerlerini ve index.html sürüm bilgisini güncelleyin.
