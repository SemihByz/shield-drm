# ShieldDRM — Dinamik Lisanslama & Sızıntı Önleme Platformu

Dijital ürünler (özellikle PDF içerikler) için kriptografik lisanslama, cihaz limiti kontrolü, güvenli teslimat bağlantıları ve dinamik/adli PDF filigranlama platformu.

## Proje Yapısı

```text
shield-drm/
├── backend/    # FastAPI, SQLAlchemy (async), PyMuPDF, kriptografi & JWT
└── frontend/   # Next.js 15, React 19, TypeScript, Tailwind CSS
```

## Temel Özellikler

- **Kriptografik Lisanslama:** HMAC-SHA256 ile imzalanan ve doğrulanan lisans anahtarları
- **Cihaz Limiti & Aktivasyon:** Lisans bazlı aktivasyon ve cihaz kontrolü
- **Dinamik PDF Filigranlama:** PyMuPDF ve Fernet şifreleme ile alıcıya özel görünür/adli iz bırakma
- **Güvenli Teslimat:** Süreli teslimat bağlantıları ve SMTP e-posta gönderimi
- **Yönetim Paneli:** Ürün, lisans ve indirme loglarını yönetmek için Next.js arayüzü

## Kurulum

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
```

Sanal ortamı aktifleştirin:
- **Windows (PowerShell):** `.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Bağımlılıkları yükleyin ve ortam dosyasını hazırlayın:

```bash
pip install -r requirements.txt
cp .env.example .env
```

`.env` içindeki `SECRET_KEY`, `LICENSE_HMAC_SECRET` ve gerekirse SMTP ayarlarını güncelleyin. Ardından sunucuyu başlatın:

```bash
uvicorn app.main:app --reload
```

API dokümantasyonu: `http://127.0.0.1:8000/docs`

### 2. Frontend (Next.js)

```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```

Uygulama adresi: `http://localhost:3000`

## Testler

Backend testlerini çalıştırmak için:

```bash
cd backend
pytest
```
