# ReglasUpdatePhotoGallery.md — runbook de actualización

## 1 · Repositorio

- **Repo**: `hector1516/photo-gallery` (por crear)
- **Rama que despliega**: `main`
- **Workflow**: `build-image.yml`
- **Paquete en ghcr.io**: `hector1516/photo-gallery`
- **Contenedor**: `photo-gallery`
- **Puerto host**: 8106 → 8000
- **Salud**: `/health`

## 2 · Cadena de despliegue

```
editas código
   → git push a main
   → CI en ubuntu-latest: build + push a ghcr.io/hector1516/photo-gallery:latest y :<sha>
   → Arcane (docker.ecc-sa.com.mx) ve el digest nuevo
   → operador: Projects → photo-gallery → Updates → Update
   → Arcane recrea el contenedor desde el compose del Project
```

## 3 · Cómo actualizar

```bash
# 1. estado del repo
git status --short && git log --oneline -3

# 2. commit y push a main
git push origin main

# 3. comprobar que el CI quedó verde
#    https://github.com/hector1516/photo-gallery/actions

# 4. ver el digest nuevo en el registry
docker buildx imagetools inspect ghcr.io/hector1516/photo-gallery:latest

# 5. en Arcane: Projects → photo-gallery → Updates → Update

# 6. verificar DENTRO del servidor
docker inspect --format '{{.Image}}' photo-gallery
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8106/health
```

## 4 · Configuración requerida

### 4.1 · Variables de entorno (Docker)

Las de SQL heredan del `.env.global` de Arcane (`HUB_DB_*`); las de R2 hay que
declararlas en el compose del proyecto.

```
HUB_DB_SERVER=10.188.141.15
HUB_DB_DATABASE=ECCSA_Admon
HUB_DB_USER=sa
HUB_DB_PASSWORD=<password>
R2_ENDPOINT=https://84ec9dbdadf08ff9de06c52939172ba4.r2.cloudflarestorage.com
R2_ACCESS_KEY=<access_key>
R2_SECRET_KEY=<secret_key>
R2_BUCKET=eccsa-photo-gallery
```

### 4.2 · SQL Server

Tabla `fotos_galeria` (DDL idempotente en `backend/sql/fotos_galeria.sql`):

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

**Las passkeys NO tienen tabla propia.** Se usa la compartida `HUB_Passkeys`
(la de Admon y Field), con `RpId = 'ecc-sa.com.mx'`: la misma passkey del
usuario sirve en las tres apps. No crear `dbo.Passkeys`.

### 4.3 · Cloudflare

- **Dominio**: `photos.ecc-sa.com.mx` (o el que se elija)
- **Tunnel**: Cloudflare Tunnel → `localhost:8000`
- **R2 Bucket**: `eccsa-photo-gallery`

### 4.4 · Arcane

- Crear proyecto `photo-gallery` en Arcane
- Compose con imagen `ghcr.io/hector1516/photo-gallery:latest`
- Puerto: `8106:8000`
- Variables de entorno del §4.1

## 5 · Pendientes (React + Effects)

### Infraestructura base
- [ ] Crear proyecto en GitHub (`hector1516/photo-gallery`) — **privado**
- [ ] Crear tabla `fotos_galeria` en SQL Server (10.188.141.15)
- [ ] Crear bucket R2 `eccsa-photo-gallery` + CORS config
- [ ] Configurar Cloudflare Tunnel → `photos.ecc-sa.com.mx` → `localhost:8000`
- [ ] Deploy en Arcane (puerto 8106 → 8000)

### Backend (FastAPI)
- [ ] Implementar endpoints WebAuthn: `/api/passkey/login/options`, `/api/passkey/login/verify`
- [ ] Endpoint `/api/auth/login` (email+password)
- [ ] Endpoint `/api/photos` (GET con fecha, DELETE)
- [ ] Endpoint `/api/upload` (multipart, max 5MB, sin autor)
- [ ] Health check `/health`

### Frontend (React 18 + Vite + Tailwind + Framer Motion + Three.js)
- [ ] `package.json` + `tsconfig.json` + `tailwind.config.js` + `vite.config.ts`
- [ ] `App.tsx` + `main.tsx` + `App.css` / `globals.css` + `effects.css`
- [ ] **Componentes core**: `App.tsx`, `CameraView.tsx`, `Gallery.tsx`, `PhotoCard.tsx`, `PasskeyLogin.tsx`
- [ ] **Efectos WebGL/Canvas**: `ShaderCanvas.tsx`, `ParticleBurst.tsx`, `RippleEffect.tsx`, `GlitchTransition.tsx`
- [ ] **Animaciones**: `Gallery.tsx` con Framer Motion (layout, stagger, drag), `PhotoCard` zoom/hover
- [ ] **Cámara + efectos**: `CameraView.tsx` + `ShaderCanvas.tsx` (filtros WebGL en tiempo real)
- [ ] **WebAuthn**: `PasskeyLogin.tsx` + `useWebAuthn.ts` hook
- [ ] **Hooks**: `useCamera.ts`, `useWebAuthn.ts`, `useGestures.ts`
- [ ] **Servicios**: `api.ts`, `r2.ts`, `webauthn.ts`
- [ ] **Store**: `useStore.ts` (Zustand)
- [ ] **PWA**: `manifest.json`, `sw.js` (workbox), iconos (192, 512, maskable)
- [ ] **Tailwind + PostCSS** configurado

### Testing & Deploy
- [ ] Probar login passkey desde móvil (iOS Safari / Android Chrome)
- [ ] Probar captura + efectos WebGL + auto-upload a R2
- [ ] Probar galería del día actual con animaciones Framer Motion
- [ ] Verificar PWA installable + offline (sw.js cache)
- [ ] Push a main → CI verde → Arcane Update → health check