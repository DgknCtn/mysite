# Doğukan Çetin, kişisel site

Tek sayfalık statik site. Derleme adımı ve bağımlılığı yok. `main` dalı GitHub Pages'te yayınlanır: https://dgknctn.github.io/mysite/

## Dosyalar

- `index.html`: içerik, paylaşım etiketleri ve yapısal veri
- `style.css`: tasarım. Renkler dosyanın başında, açık ve koyu tema için birlikte tanımlı
- `script.js`: tema düğmesi, "Bugün" çizgisi, adres kopyalama ve iletişim formu
- `404.html`: bulunamayan sayfalar
- `assets/`: CV, portre, site simgesi ve paylaşım görseli

## Çalıştırma ve test

```sh
python3 -m http.server 3000   # http://localhost:3000
node verify.mjs               # Node 22+ ve Google Chrome gerekir
```

Test, altı ekran boyutu ve tema birleşiminde taşma ile kontrastı; ayrıca bağlantıları, formu, 404 sayfasını ve JavaScript kapalı hâli denetler. Ekran görüntüleri `.preview/` klasörüne yazılır.

## İletişim formu

GitHub Pages sunucu kodu çalıştırmaz. Bu yüzden form, ziyaretçinin e-posta uygulamasında hazır bir taslak açar.

Mesajların doğrudan gelmesi için Formspree gibi bir form servisinde hesap açıp verilen adresi `index.html` içindeki `data-endpoint=""` alanına yazın. Form kendiliğinden e-posta alanını gösterir ve doğrudan gönderime geçer.

## Adres değişirse

`https://dgknctn.github.io/mysite/` adresi `index.html` içinde, `/mysite/` yolu `404.html` içinde geçer. Özel alan adına geçerken ikisini de güncelleyin.
