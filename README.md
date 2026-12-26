# Doğukan Çetin, kişisel site

Tek sayfalık statik site. Derleme adımı ve bağımlılığı yok. `main` dalı GitHub Pages'te yayınlanır: https://dgknctn.github.io/mysite/

## Dosyalar

- `index.html`: içerik, paylaşım etiketleri ve yapısal veri
- `style.css`: tasarım, renkler dosyanın başında
- `script.js`: yıl ve adres kopyalama
- `404.html`: bulunamayan sayfalar
- `assets/`: CV, portre, site simgesi ve paylaşım görseli

## Çalıştırma ve test

```sh
python3 -m http.server 3000   # http://localhost:3000
node verify.mjs               # Node 22+ ve Google Chrome gerekir
```

Test, beş ekran genişliğinde taşma ile kontrastı; ayrıca bağlantıları, dosyaları, 404 sayfasını ve JavaScript kapalı hâli denetler. Ekran görüntüleri `.preview/` klasörüne yazılır.

## Adres değişirse

`https://dgknctn.github.io/mysite/` adresi `index.html` içinde, `/mysite/` yolu `404.html` içinde geçer. Özel alan adına geçerken ikisini de güncelleyin.
