# 🫀 Dolaşım Sistemi Robot Simülasyonu (7. Sınıf Fen Bilimleri)

7. sınıf Fen Bilimleri **Büyük ve Küçük Kan Dolaşımı** kazanımları ile **blok tabanlı kodlama (mBlock / Scratch tarzı)** ve **bilgi işlemsel düşünme** becerilerini birleştiren interaktif web uygulaması.

## ✨ Özellikler
- **Öğrenci Grup Girişi:** İlk girişte `Grup No`, `Sınıf` ve `Öğrenci İsimleri` kaydı.
- **Öğretmen Üye Ol / Giriş Yap & Yönetim Paneli:** Tüm öğrenci gruplarının canlı deneme, hata, puan ve yıldız takibi.
- **Excel (`.xls`) Rapor İndirme:** Grup adı/no, toplam deneme sayısı, hatalı deneme sayısı, başarılı deneme sayısı, görev durumları, fen puanı, algoritma verimliliği ve toplam yıldız sütunlarıyla tek tıkla `.xls` indirilebilir.
- **Grafikli Öğrenci / Grup Karnesi:** Görev bazlı puan çubuk grafiği, doğru/hatalı deneme oranı halka grafiği, kazanım rozetleri ve yazdır / PDF kaydet desteği.
- **Vercel Postgres Veritabanı + Otomatik Yerel Mod:** `POSTGRES_URL` veya `DATABASE_URL` tanımlıysa tüm veriler bulut veritabanında saklanır; yerel/çevrimdışı ortamda otomatik olarak `localStorage` ile sorunsuz çalışır.

## 🚀 GitHub & Vercel Yayınlama Adımları

1. **GitHub'a Gönderme:**
   ```bash
   gh auth login
   gh repo create dolasim-sistemi-robot-simulasyonu --public --source=. --remote=origin --push
   ```
2. **Vercel'de Yayınlama ve Veritabanı (Postgres / Neon) Bağlama:**
   ```bash
   npx vercel login
   npx vercel --prod
   ```
   Ardından Vercel Dashboard → Projeniz → **Storage → Create Database (Postgres / Neon)** seçip projeye bağlayın (`POSTGRES_URL` ortam değişkeni otomatik eklenir). İlk API isteğinde `teachers`, `student_groups` ve `simulation_attempts` tabloları otomatik oluşturulur (isteğe bağlı olarak `schema.sql` de çalıştırılabilir).
