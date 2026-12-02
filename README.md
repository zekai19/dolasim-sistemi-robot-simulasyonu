# 🫀 KardiyoBot — Dolaşım Sistemi Robot Simülasyonu

**Canlı Uygulama:** https://dolasim-sistemi-robot-simulasyonu.vercel.app  
**Hedef Kitle:** 7. Sınıf Fen Bilimleri öğrencileri ve Fen Bilimleri öğretmenleri

---

## 🎯 Eğitsel Amaç ve Hedeflenen Problem

7. sınıf öğrencilerinin soyut bulabildiği **Büyük ve Küçük Kan Dolaşımı** kavramlarını, somut bir çizgi izleyen robot parkuru ve **mBlock / Scratch tarzı blok tabanlı kodlama** ile deneyimleyerek kalıcı biçimde öğrenmelerini hedefler.

### Hedeflenen Öğrenme Çıktıları
- **Fen Bilimleri (Dolaşım Sistemi):**
  - Kalbin odacıklarını (sağ/sol kulakçık ve karıncık) ve temiz (O₂) / kirli (CO₂) kan ayrımını kavrar.
  - **Görev 1 (Büyük Kan Dolaşımı):** Sol karıncıktan çıkıp vücut hücrelerinde madde alışverişi (O₂ bırak, CO₂ al) yaparak sağ kulakçığa dönüşü modeller.
  - **Görev 2 (Küçük Kan Dolaşımı):** Sağ karıncıktan çıkıp akciğerlerde gaz değişimi (CO₂ bırak, O₂ al) yaparak sol tarafa dönüşü uygular.
  - **Görev 3 (Tam Tur):** Kesintisiz dolaşımı tek algoritmada birleştirir.
- **Bilgi İşlemsel Düşünme:** Algoritma kurma, döngü (`Defa Tekrarla`), koşul (`Eğer Çizgi Rengi == Mavi/Kırmızı İse`) ve anlık pedagojik geri bildirimle hata ayıklama (*debugging*).

---

## ✨ Temel Özellikler

- **Güvenli Kayıt, Giriş ve Yetkilendirme:**
  - Hem **Öğrenci (Grup No + Sınıf + E-posta + Şifre)** hem de **Öğretmen (E-posta + Şifre)** kayıt ve giriş desteği.
  - Şifreler sunucu katmanında tuzlanmış **PBKDF2-SHA256** ile özetlenerek **Vercel Postgres (Neon)** veritabanında saklanır.
  - Oturumlar **HttpOnly, SameSite=Lax, Secure** HMAC-SHA256 imzalı çerezlerle yönetilir; giriş yapmayan kullanıcılar otomatik olarak giriş ekranına yönlendirilir (`/api/attempts` ve `/api/report` uç noktaları oturumsuz isteklerde `401 Unauthorized` döner).
- **Kullanıcı Başı Günlük Kullanım Kotası ve Limit Takibi:**
  - Her kullanıcının zaman-tabanlı günlük simülasyon çalıştırma kotası vardır (**Öğrenci: 15 deneme/gün**, **Öğretmen: 50 deneme/gün**, her gün `00:00 TSİ` yenilenir).
  - Kullanıcılar üst bardaki **`⚡ Kalan Hak`** göstergesinden ve **`Kullanım Kotam`** panelindeki ilerleme çubuğundan kalan haklarını canlı takip edebilir; limit dolduğunda sunucu `HTTP 429` döner ve bilgilendirme ekranı açılır.
- **Öğretmen Değerlendirme Paneli ve Excel (`.xls`) Raporlama:**
  - Tüm grupların toplam deneme, hatalı deneme, görev durumları, fen puanı, algoritma verimliliği ve yıldız özetleri canlı tablo ve sınıf karşılaştırma grafiğiyle izlenir.
  - Tek tıkla UTF-8 uyumlu **`.xls` Excel raporu** indirilebilir.
- **Grafikli Öğrenci / Grup Karnesi:**
  - Görev bazlı çubuk grafik, doğru/hatalı deneme oranı halka grafiği, kazanım rozetleri, deneme geçmişi ve **Yazdır / PDF Kaydet** desteği.
- **Duyarlı (Responsive) Tasarım:** Masaüstü, akıllı tahta ve mobil telefon ekranlarında (blok paleti / çalışma alanı mobil sekmeli görünümüyle) sorunsuz çalışır.

---

## 🛠️ Teknik Mimari ve Güvenlik

- **Ön Yüz (`public/index.html`, `public/assets/`):** Sıfır harici kütüphane bağımlılığıyla hızlı açılan, dokunmatik uyumlu HTML/CSS/JS arayüz ve saf SVG grafik motoru.
- **Sunucu Katmanı (`api/`):** Vercel Serverless Functions:
  - `POST /api/auth` — Kayıt ol & giriş yap (HttpOnly oturum çerezi oluşturur)
  - `GET /api/me` — Aktif oturum ve günlük kalan kota sorgusu
  - `POST /api/logout` — Güvenli oturum kapatma
  - `POST /api/attempts` — Günlük kota doğrulaması (`429`) ve deneme/hata kaydı
  - `GET / DELETE /api/report` — Rol bazlı raporlama (Öğretmen tüm grupları, öğrenci kendi grubunu görür)
- **Veritabanı (`schema.sql`):** Vercel Postgres (Neon) üzerinde `users`, `student_groups` ve `simulation_attempts` tabloları.
- **Anahtar Güvenliği:** Kodda ve Git deposunda hiçbir API anahtarı veya veritabanı parolası bulunmaz; tüm bağlantılar sunucu tarafında Vercel ortam değişkenleri (`POSTGRES_URL` / `DATABASE_URL`) üzerinden yapılır.

---

## 📖 Nasıl Kullanılır?

1. **Canlı adresi açın:** https://dolasim-sistemi-robot-simulasyonu.vercel.app
2. **Kayıt Ol / Giriş Yap:**
   - Öğrenciler **Kayıt Ol → Öğrenci (Grup)** seçerek `Grup No`, `Sınıf`, `Ad Soyad`, `E-posta` ve `Şifre` ile kayıt olur.
   - Öğretmenler **Kayıt Ol → Öğretmen** seçerek hesap oluşturur ve **Öğretmen Paneli** üzerinden tüm grupları izleyip `.xls` raporu indirebilir.
3. **Kodla ve Çalıştır:** Blok paletinden blokları sürükleyip (veya tıklayarak) çalışma alanına ekleyin, **`🚩 Çalıştır`** ile robotu test edin.
4. **Karne ve Kota Takibi:** Üst menüden **`📊 Karnem`** ile grafikli karnenizi, **`⚡ Kalan Hak`** ile günlük kullanım kotanızı takip edin.
