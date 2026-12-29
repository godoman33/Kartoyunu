# Monopoly Deal – çevrimiçi + Android hazırlığı

## Mevcut durum
- Oyun kuralları ve oda yönetimi mevcut `server.js` içinde korunmuştur.
- Tarayıcı arayüzü `www/index.html` içine alınmıştır.
- Sunucu `/api/health` sağlık kontrolü sunar.
- Oda kodları 8 karaktere çıkarılmıştır.
- Oda oluşturma/katılma sırasında oyuncuya özel rastgele oturum anahtarı verilir. Durum ve hamle isteklerinde `X-Player-Token` kontrol edilir.
- İstemci API adresini `www/api-config.js` dosyasından alır.

## 1) Bilgisayarda test
Node.js 20 veya üzeri kurulu olmalı.

```bash
npm start
```

Tarayıcıdan `http://localhost:3000` açılır. Aynı ağdaki telefonlarla test için bilgisayarın yerel IP adresi ve `http://BILGISAYAR_IP:3000` kullanılabilir.

## 2) İnternette yayınlama
Bu proje Render gibi Node.js destekleyen bir servise gönderilebilir. GitHub deposu oluşturup bu klasörü yükleyin, Render'da **New > Blueprint** ile `render.yaml` dosyasını seçin. Servis adresi oluşunca `https://...` biçimindeki adresi not edin.

Önemli: Ücretsiz barındırma servislerinde uykuya geçme/yeniden başlama olabilir. Bu sürümde oda ve oyun verileri RAM'de tutulduğu için sunucu yeniden başlarsa devam eden odalar kaybolur. İlk testlerde sorun değil; kalıcı oyun için sonraki aşamada Redis veya veritabanı eklenmelidir. Ücretsiz servislerin güncel uyku ve kota koşulları ayrıca kontrol edilmelidir.

## 3) APK hazırlama
Önce sunucuyu internette yayınlayın. Ardından `www/api-config.js` dosyasını açıp şu satırı gerçek adresle değiştirin:

```js
window.MONOPOLY_API_BASE = 'https://SENIN-SUNUCU-ADRESIN';
```

Sonra Android Studio ve Android SDK kurulu bir bilgisayarda:

```bash
npm install
npx cap add android
npx cap sync android
npx cap open android
```

Android Studio'da **Build > Build Bundle(s) / APK(s) > Build APK(s)** seçin. APK genellikle `android/app/build/outputs/apk/debug/app-debug.apk` altında oluşur.

## Güvenlik / sonraki geliştirme
Bu ilk internet hazırlığında oyuncu token kontrolü eklendi; yine de herkese açık yayın öncesinde istek hız sınırı, oda süresi/temizliği, daha güçlü oyuncu doğrulaması ve sunucu yeniden başladığında oyunların korunması eklenmelidir. Oyun şu an 1,3 saniyelik polling ile güncellenir; WebSocket sonraki optimizasyon olabilir.
