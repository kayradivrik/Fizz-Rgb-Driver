# Gear Studio — Fantech Shooter III & Redragon K617 Fizz

**Fantech Shooter III (WGP13S)** oyun kolu ve **Redragon K617 Fizz 60% RGB** mekanik klavye için tek çatı altında çalışan yerel C motorlu (1000Hz + 35 FPS RGB) masaüstü kontrol merkezi.

## Fantech Shooter III (WGP13S) Özellikleri
- **Canlı Test & Görselleştirici**: Tüm tuşlar, tetikler, çift Hall-Effect stick circularity (`%` hata) ve 1000Hz polling rate osiloskopu.
- **Asimetrik Titreşim Laboratuvarı**: 150ms keepalive destekli bağımsız sol/sağ motor kontrolü, 4 seviyeli ön ayar ve haptik desenler.
- **Stick & Tetik Kalibrasyonu**: İç/dış ölü bölge, 5 tepki eğrisi, eksen ters çevirme ve Saç Tetik (Hair-Trigger).
- **Tuş Atama, Turbo & PC Kontrol Modu**: Kolla fare/scroll/ses/medya kontrolü (`BACK + START` ile her yerden aç/kapa).
- **Koldan Menü Navigasyonu**: `LB/RB` sekme geçişi, `D-Pad` odak gezintisi, `A` seç/tıkla, `←/→` kaydırıcı ayarı (`RT` hızlı), `Y` profil değişimi.

## Redragon K617 Fizz 60% RGB Özellikleri (`fizz-rgb-driver-main` entegrasyonu)
- **23 Canlı Yazılım Efekti** (35–60 FPS doğrudan 382-byte `Col08` RAM akışı): Sabit Renk, Tuş Bazlı Boyama, Gökkuşağı Dalga/Spiral, Spektrum, 3 Renkli Gradyan, Nefes Alma, Kuzey Işıkları, Okyanus, Yıldız, Lava, Matrix, Ateş, Cyberpunk Glitch, Polis Çakar, Kalp Atışı, Radar, **4 Reaktif Yazım Efekti** (Dalga, Tek Tuş, Artı Çizgi, Kıvılcım) ve **Shooter III Senkron**.
- **8 Donanımsal Firmware Modu (`Col05` + `Col06`)**: Uygulama kapansa bile klavye belleğinde kalan FW efektleri.
- **10 Hazır K617 Profili + Tuş Bazlı Boyama**: Türk Bayrağı, CS2 Comp, Valorant FPS, LoL MOBA, Cyberpunk Neon, Matrix Hacker, Minecraft, Sunset Vibes, Synthwave 80s ve özel profil kaydetme.
- **Klavye Makro Tetikleyicileri & Paylaşılan Makro Stüdyosu**: `Toggle Loop` (Auto-Clicker 40 CPS, BunnyHop), Unicode metin yazma (`GG WP!`), CS2/Valorant Quick Switch, canlı kayıt ve `F1–F12` (`FN+1..=`) dahil tüm tuşlara bağlama.

## Komutlar

```bash
npm run build   # Yerel C motorunu ve arayüzü derle
npm start       # Uygulamayı başlat
npm run dev     # Geliştirme modu
```
