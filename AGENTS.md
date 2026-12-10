# AGENTS.md — photo-gallery (PWA de galería fotográfica)

> Proyecto de galería fotográfica anónima compartida. PWA con cámara, auto-upload,
> y galería agrupada por día. Autenticación con passkey (WebAuthn) compartida con
> las otras apps de ECCSA (dominio ecc-sa.com.mx).
>
> Última verificación: **2026-12-09**.

---

## 1 · Qué hay aquí

| Carpeta | Propósito |
|---|---|
| `frontend/` | Svelte 5 PWA — login passkey, cámara, galería por día |
| `backend/` | FastAPI — auth compartido, upload a R2, metadata en SQL |
| `Dockerfile` | Multi-stage: build frontend + backend |
| `.github/workflows/` | CI/CD (build-image.yml) |

### 1.1 · Stack

| Componente | Tecnología |
|---|---|
| Frontend | **React 18 + Vite + Tailwind CSS** (PWA) — *para efectos visuales ricos* |
| Backend | FastAPI (Python 3.11) |
| Auth | Passkey (WebAuthn) — RP_ID: `ecc-sa.com.mx` |
| BD | SQL Server 10.188.141.15 (ECCSA_Admon) — tabla `fotos_galeria` |
| Storage | Cloudflare R2 — bucket `eccsa-photo-gallery` |
| Deploy | Docker → Arcane → ghcr.io |
| Dominio | `photos.ecc-sa.com.mx` |

### 1.2 · Servidores

| Host | IP | SO | Estado |
|---|---|---|---|
| **WebbApps** | `10.188.141.17` | Debian 13 | **EN USO.** Docker + Arcane. |
| **SQL Server** | `10.188.141.15` | Windows Server | **EN USO.** BD `ECCSA_Admon`, tabla `HUB_Users` + `fotos_galeria`. |
| **Dominio público** | `photos.ecc-sa.com.mx` | Cloudflare Tunnel | **PENDIENTE** configurar |

---

## 2 · Usuarios

Los usuarios son los **mismos** que las apps de ECCSA WebApps. Se autentican
contra la tabla `HUB_Users` en SQL Server. No hay tabla nueva de usuarios.

- Dominios válidos: `@ecc-ssa.com.mx`, `@ecc-sa.com.mx`
- Login: email + password → token `email|timestamp`
- Passkey: WebAuthn con RP_ID `ecc-sa.com.mx`

### 2.1 · Privacidad de fotos

- **Sin atribución**: la tabla `fotos_galeria` NO tiene columna `usuario_id`
- No se registra ni muestra quién tomó cada foto
- Solo se almacena: `id`, `fecha`, `r2_key`, `tamaño`, `mime_type`, `created_at`

---

## 3 · Estructura de archivos

```
photo-gallery/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── CameraView.tsx      # Cámara + captura + efectos (canvas/WebGL)
│   │   │   ├── Gallery.tsx         # Grid con animaciones (Framer Motion)
│   │   │   ├── PasskeyLogin.tsx    # WebAuthn login
│   │   │   ├── PhotoCard.tsx       # Tarjeta con zoom/efectos
│   │   │   └── Effects/
│   │   │       ├── ParticleBurst.tsx
│   │   │       ├── RippleEffect.tsx
│   │   │       ├── GlitchTransition.tsx
│   │   │       └── ShaderCanvas.tsx  # WebGL shaders para filtros
│   │   ├── hooks/
│   │   │   ├── useCamera.ts
│   │   │   ├── useWebAuthn.ts
│   │   │   └── useGestures.ts
│   │   ├── services/
│   │   │   ├── api.ts
│   │   │   ├── r2.ts
│   │   │   └── webauthn.ts
│   │   ├── store/
│   │   │   └── useStore.ts         # Zustand store
│   │   ├── styles/
│   │   │   ├── globals.css
│   │   │   └── effects.css
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── public/
│   │   ├── manifest.json
│   │   ├── sw.js
│   │   └── icons/                  # PWA icons (192, 512, maskable)
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   └── vite.config.ts
├── backend/
│   ├── api/
│   │   ├── main.py                 # App principal + auth + endpoints
│   │   ├── db.py                   # Conexión SQL Server
│   │   ├── r2.py                   # Cliente R2
│   │   ├── webauthn.py             # WebAuthn endpoints
│   │   └── models.py               # Pydantic models
│   └── requirements.txt
├── Dockerfile                      # Multi-stage: build frontend + backend
├── .github/workflows/
│   └── build-image.yml             # CI/CD
├── AGENTS.md
└── ReglasUpdatePhotoGallery.md
```

---

## 4 · UI — Solo 2 botones + efectos visuales

```
┌─────────────────────────────────────┐
│  📸 Galería ECCSA                    │
│                                     │
│  ┌─────────────┐  ┌─────────────┐  │
│  │  📷 Tomar   │  │  🖼 Galería  │  │
│  │   foto      │  │  (hoy)      │  │
│  └─────────────┘  └─────────────┘  │
│                                     │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐  │
│  │ foto│ │ foto│ │ foto│ │ foto│  │
│  └─────┘ └─────┘ └─────┘ └─────┘  │
└─────────────────────────────────────┘
```

- **Botón 1 "Tomar foto"**: Abre cámara trasera → captura con **efectos canvas/WebGL** → sube automáticamente → refresca galería con **animación Framer Motion**
- **Botón 2 "Galería"**: Grid **animado** de fotos del día actual (zoom, hover effects, transiciones)

### Efectos visuales planificados (React + Framer Motion + WebGL)

| Componente | Efecto | Librería |
|---|---|---|
| `PhotoCard` | Zoom al hover, ripple al click, transición de entrada escalonada | Framer Motion |
| `CameraView` | Filtros WebGL en tiempo real (glitch, vintage, b&w), particle burst al capturar | WebGL / Three.js / custom shaders |
| `Gallery` | Layout masonry animado, lazy-loading con blur-up, pull-to-refresh | Framer Motion + IntersectionObserver |
| `PasskeyLogin` | Transición glitch al éxito, animación de carga | Framer Motion |
| Transiciones de vista | Page transitions suaves (slide/fade) | Framer Motion AnimatePresence |

---

## 5 · API Endpoints

| Método | Endpoint | Auth | Descripción |
|---|---|---|---|
| `POST` | `/api/auth/login` | No | Login email+password → token |
| `POST` | `/api/passkey/login/options` | No | Desafío WebAuthn (challenge) |
| `POST` | `/api/passkey/login/verify` | No | Verifica passkey, devuelve token |
| `GET` | `/api/photos?fecha=YYYY-MM-DD` | Sí | Fotos del día |
| `POST` | `/api/upload` | Sí | Sube foto (auto, sin autor) |
| `DELETE` | `/api/photos/{id}` | Sí | Elimina foto |

---

## 6 · Tabla SQL

```sql
CREATE TABLE fotos_galeria (
    id            INT IDENTITY(1,1) PRIMARY KEY,
    fecha         DATE NOT NULL,
    r2_key        VARCHAR(255) NOT NULL,
    tamaño        INT NOT NULL,
    mime_type     VARCHAR(50) NOT NULL,
    created_at    DATETIME NOT NULL DEFAULT GETDATE()
);
CREATE INDEX IX_fotos_galeria_fecha ON fotos_galeria(fecha DESC);
```

---

## 7 · Reglas de trabajo

1. **No compilar en el servidor.** Todo build va en `ubuntu-latest` (GitHub Actions).
2. **No tocar contenedores de Arcane** sin coordinar.
3. **Los archivos `.ini`** y credenciales en texto plano — no commitear.
4. **Los binarios** (`bin/`, `obj/`, `dist/`) están en `.gitignore` — no versionar.
5. **Sin atribución de fotos** — nunca agregar columna `usuario_id`.

---

## 8 · Credenciales

### 8.1 · GitHub
```
Token: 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
# ECCSA web apps - sin vigencia
```

### 8.2 · SQL Server
```
SQL Server  10.188.141.15  (ECCSA_Admon)
```

### 8.3 · Cloudflare / R2
```
API Token: cfat_yiPIdwTVVxiy2k5vdFgJviwt6gVD1xGiqr02vlu4417bc677
Account ID: 84ec9dbdadf08ff9de06c52939172ba4
R2 Endpoint: https://84ec9dbdadf08ff9de06c52939172ba4.r2.cloudflarestorage.com
```

### 8.4 · Arcane API
```
Arcane Api: arc_b002bfa67ba9ad2ffeb7ceeccc3dbd2c1a00ad6eadf1530aaa4b5e257142f525
```

Todo en archivos locales. **Nunca** en un commit.

---

## 9 · Cómo actualizar

1. Editar código
2. `git push origin main`
3. Verificar CI en GitHub Actions
4. En Arcane: Projects → photo-gallery → Updates → Update
5. Verificar: `curl -s http://localhost:8106/health`

---

## 10 · Pendientes

- [ ] Crear proyecto en GitHub (`hector1516/photo-gallery`)
- [ ] Crear tabla `fotos_galeria` en SQL Server
- [ ] Crear bucket R2 `eccsa-photo-gallery`
- [ ] Configurar Cloudflare tunnel para nuevo dominio
- [ ] Deploy en Arcane
- [ ] Probar login passkey desde móvil
- [ ] Probar captura y auto-upload
- [ ] Probar galería del día actual