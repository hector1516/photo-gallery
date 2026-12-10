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

- Proyecto `photo-gallery` (id `79176da3-b7e0-41c6-8732-1ea0754d336e`, dirName
  `photo-gallery`), en el agente `0`.
- Compose con imagen `ghcr.io/hector1516/photo-gallery:latest`
- Puerto: `8106:8000`, red `hub_default`
- Variables de entorno del §4.1. Las `HUB_DB_*` y `TZ` salen del `.env.global`
  de Arcane; las `R2_*` van literales en el compose (el `.env.global` no
  acepta keys nuevas: hay que editarlo con permisos de root).
- **Healthcheck**: la imagen es `python:3.11-slim`, **no trae `curl`**. Usar
  python, como `colaboradores`:

  ```yaml
  healthcheck:
    test:
      - CMD-SHELL
      - >-
        python3 -c "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/health', timeout=5).read()" 2>/dev/null || exit 1
    interval: 30s
    timeout: 5s
    retries: 3
    start_period: 20s
  ```

  Con `curl` el contenedor arranca pero queda `unhealthy` y Arcane marca el
  deploy como fallido.

### 4.5 · ghcr: el server no tiene credencial válida (pendiente)

**Síntoma:** `docker pull` de cualquier paquete de `ghcr.io` falla con
`unauthorized` / `denied: denied`, y el deploy de Arcane responde
`failed to prepare project images for deploy: ... unauthorized`.

**Causa (verificada 2026-12-10):**

- El PAT de `contras.txt` (`github_pat_...`, fine-grained) **sí** puede leer
  los 6 paquetes viejos (`admon`, `field`, `workersadmon`, `dashboard`,
  `colaboradores`, `mailbox`) pero **no** `hector1516/photo-gallery`: le falta
  `Packages: Read` en ese repo dentro de su selección.
- El token que el daemon tenía en `/root/.docker/config.json` está **muerto
  para todos** los paquetes. O sea: hoy el server no puede hacer pull de
  ninguna imagen de ghcr, tampoco de las otras 6 apps.

**Arreglo (una vez, en la UI de GitHub):** en el PAT fine-grained, agregar
`hector1516/photo-gallery` a *Repository access* con permiso *Packages: Read*
(o cambiar a *All repositories*). Después:

```bash
ssh root@10.188.141.17
sudo docker login ghcr.io -u hector1516 -p <PAT>   # actualiza /root/.docker/config.json
```

y en Arcane: Projects → photo-gallery → Updates → Update.

**Workaround usado mientras tanto (2026-12-10):** la imagen se subió al
server como artefacto de CI y se cargó con `docker load`, y Arcane la levantó
con `action=up`. El build siguió en `ubuntu-latest`; lo que se saltó fue el
pull. Efecto secundario: una imagen cargada a mano no tiene `RepoDigest`, así
que Arcane la clasifica como *local build* y **no marca actualizaciones**
hasta que haya un pull normal.

## 5 · Pendientes (React + Effects)

### Infraestructura base
- [x] Crear proyecto en GitHub (`hector1516/photo-gallery`) — **privado**
- [x] Crear tabla `fotos_galeria` en SQL Server (10.188.141.15)
- [x] Crear bucket R2 `eccsa-photo-gallery` + CORS config
- [x] Configurar Cloudflare Tunnel → `photos.ecc-sa.com.mx` → `localhost:8106`
- [x] Deploy en Arcane (puerto 8106 → 8000) — `healthy`, `/health` 200
- [ ] **PAT de GitHub con `Packages: Read` en `photo-gallery`** (§4.5)

### Backend (FastAPI)
- [x] Implementar endpoints WebAuthn: `/api/passkey/login/options`, `/api/passkey/login/verify`
- [x] Endpoint `/api/auth/login` (email+password)
- [x] Endpoint `/api/photos` (GET con fecha, DELETE)
- [x] Endpoint `/api/upload` (multipart, max 5MB, sin autor)
- [x] Health check `/health`

### Frontend (React 18 + Vite + Tailwind + Framer Motion + Three.js)
- [x] `package.json` + `tsconfig.json` + `tailwind.config.js` + `vite.config.ts`
- [x] `App.tsx` + `main.tsx` + `App.css` / `globals.css` + `effects.css`
- [x] **Componentes core**: `App.tsx`, `CameraView.tsx`, `Gallery.tsx`, `PhotoCard.tsx`, `PasskeyLogin.tsx`
- [x] **Efectos WebGL/Canvas**: `ShaderCanvas.tsx`, `ParticleBurst.tsx`, `RippleEffect.tsx`, `GlitchTransition.tsx`
- [x] **Animaciones**: `Gallery.tsx` con Framer Motion (layout, stagger, drag), `PhotoCard` zoom/hover
- [x] **Cámara + efectos**: `CameraView.tsx` + `ShaderCanvas.tsx` (filtros WebGL en tiempo real)
- [x] **WebAuthn**: `PasskeyLogin.tsx` + `useWebAuthn.ts` hook
- [x] **Hooks**: `useCamera.ts`, `useWebAuthn.ts`, `useGestures.ts`
- [x] **Servicios**: `api.ts`, `r2.ts`, `webauthn.ts`
- [x] **Store**: `useStore.ts` (Zustand)
- [x] **PWA**: `manifest.json`, `sw.js` (workbox), iconos (192, 512, maskable)
- [x] **Tailwind + PostCSS** configurado

### Testing & Deploy
- [ ] Probar login passkey desde móvil (iOS Safari / Android Chrome) — la
      misma passkey de Admon ya se sirve en `allowCredentials` con
      `rpId: ecc-sa.com.mx` (verificado por API)
- [ ] Probar captura + efectos WebGL + auto-upload a R2
- [ ] Probar galería del día actual con animaciones Framer Motion
- [ ] Verificar PWA installable + offline (sw.js cache)
- [x] Push to main → CI verde → Arcane Update → health check
- [ ] CORS de R2 (no bloquea: las fotos usan URLs presigned)