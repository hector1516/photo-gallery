# Rediseño UI + fixes de cámara y passkey — photo-gallery

Fecha: 2026-12-10. Autor: OpenCode.

## 1 · Bugs (causa raíz, con evidencia)

### 1.1 Passkey "inicia sesión pero se queda en la pantalla"

**Causa raíz 1 — backend: el challenge firmado nunca coincide con el del JWT.**
`backend/api/webauthn.py:295` hace:

```python
state, _challenge = _issue_challenge("login")   # el challenge se descarta
options = generate_authentication_options(rp_id=RP_ID, ...)  # la librería genera otro
```

`_issue_challenge` mete `ch` (32 bytes aleatorios) en el JWT; `generate_authentication_options`
—sin `challenge=`— genera **otro** challenge distinto. Al verificar,
`expected_challenge` (el `ch` del JWT) ≠ challenge firmado por el navegador →
`InvalidChallengeException` → `401 "No se pudo verificar la passkey"`.
Mismo bug en `passkey_register_options`.

Evidencia (API desplegada, antes del fix):

```
options.challenge = -NGG0tsATOl8lvB_1slUHTc84lEc04h6vUUjvghrT8l-GgH5tQTAnq-Zh9ynANMD2G3_71sV7jjapwZ55m4mhg
jwt ch           = EvopCV5ULigmdsAR62yPQdamrqWHqV35rVJMfaAwbng
MISMATCH <-- bug
```

Referencia que sí funciona: `admon/api/routers/passkeys.py:204` pasa `challenge=challenge`.

**Causa raíz 2 — frontend: el error del passkey nunca se muestra.**
`PasskeyLogin.tsx:239` — el botón "Continuar con Passkey" llama `onPasskeyLogin`
directamente, sin pasar por `handleSubmit`. `setError()` nunca corre, `isLoading`
nunca se activa: el 401 se pierde y la pantalla de login se queda igual, sin
explicación. Por eso "parece" que la passkey inicia sesión pero no avanza.

### 1.2 Cámara: pantalla en blanco

**Causa raíz 3 — `App.tsx` deja la app sin contenido.**
`handleOpenCamera` hace `setView('camera')`, pero la vista `camera` no tiene
rama en el `AnimatePresence`: el bloque `main` se desmonta y `<main>` queda
vacío. El overlay `CameraView` solo se monta si `cameraActive` pasa a `true`,
y eso ocurre **después** de que `getUserMedia` resuelva (permiso del navegador).
Mientras tanto: pantalla en blanco.

**Causa raíz 4 — el error de `getUserMedia` se traga.**
`useCamera` guarda `error` en estado, pero `App.tsx` nunca lo renderiza. Si el
permiso se deniega o no hay cámara, `cameraActive` queda `false` y la app
queda **blanca para siempre**, sin botón de volver.

**Causa raíz 5 — el shader puede tapar el video con un canvas negro.**
`CameraView` oculta el `<video>` (`opacity-0`) whenever `showEffects` está on.
Si WebGL falla (contexto, compilación) el canvas queda opaco y no hay fallback.
Además el shader `bw` declara `float gray` dos veces → error de compilación en
ese filtro.

**Causa raíz 6 — `stopCamera` no limpia si no hay stream.**
`useCamera.ts:37` — `setCameraActive(false)` vive dentro de `if (stream)`.

Extra: el botón "Tomar primera foto" del estado vacío de la galería no hace
nada (`Gallery.tsx:108` y `:153`).

## 2 · Dirección de diseño (unslop + frontend-design)

- **Producto**: app interna del equipo ECCSA para guardar y ver, juntos, las
  fotos de los eventos. Sin autoría: se sube, se ve, se borra.
- **Carácter**: *nostálgico, táctil, directo*.
- **Mundo**: la cámara instantánea retro de `IMG_1611.jpeg` — papel fotográfico,
  plástico crema, metal teal, luz de estudio.
- **Momentos**: (1) la ilustración de la cámara como marca de la app;
  (2) la franja arcoíris que sale del objetivo, como detalle de firma.
- **Firma**: franja arcoíris de 6 colores (rojo→naranja→amarillo→verde→azul→
  violeta) — barra bajo el banner y borde de la tarjeta de la cámara.

### Paleta (de la imagen)

| Token | Hex | Uso |
|---|---|---|
| `paper` | `#FBF7EF` | fondo |
| `cream` | `#F3E7D3` | cuerpo de cámara, superficies |
| `teal` | `#6FB7B2` / `#4F9E99` | acento primario (bordes,Secondary) |
| `ink` | `#2E2A25` / `#6B6458` | texto |
| `gold` | `#DFA63C` | detalles, foco |
| `rojo` | `#D2504B` | obturador, acción destructiva |

Fuera: morados, gradientes de color, glows, glass, blur, `animate-ping`,
emojis, etiquetas MAYÚSCULAS con tracking.

### Tipografía

- Display: `ui-rounded / SF Pro Rounded / Segoe UI Variable Display` (redondeada,
  como la ilustración). Body: `system-ui`. Mono: `ui-monospace` para cifras.
- Se quita Inter + Google Fonts: la PWA funciona sin internet y no depende de
  una fuente que nadie eligió.

### Layout

```
┌──────────────────────────────────────────────┐
│ [cámara]  Galería ECCSA            [salir]   │
│          Guarda las fotos de los eventos en   │
│          un solo lugar, con todo el equipo   │
│ ═══════ franja arcoíris ═══════              │
├──────────────────────────────────────────────┤
│ ┌────────────────┐ ┌────────────────┐        │
│ │      📷        │ │      ▦         │        │
│ │   Tomar foto   │ │  Galería de hoy│        │
│ │ Abre la cámara │ │ Mira lo que el │        │
│ │ y sube al      │ │ equipo subió   │        │
│ │ instante       │ │ hoy            │        │
│ └────────────────┘ └────────────────┘        │
├──────────────────────────────────────────────┤
│ (primera vez) Cómo se usa                     │
│  1. Toca "Tomar foto"  2. La foto se sube sola│
│  3. Todos la ven en "Galería de hoy"          │
└──────────────────────────────────────────────┘
```

## 3 · Plan de trabajo

1. Backend: challenge del JWT = challenge de las opciones (login y register) +
   log del motivo del fallo.
2. Frontend: botón de passkey pasa por el mismo manejador (loading + error
   visible).
3. Frontend: cámara — vista siempre con contenido, estado "activando", error
   con reintento, fallback si WebGL falla, `stopCamera` limpio.
4. Rediseño: paleta, tipografía, banner con usuario + descripción, subtítulos
   bajo cada botón, aviso de instrucciones al primer ingreso.
5. Identidad: iconos PWA y marca generados desde `IMG_1611.jpeg`.
6. Verificación: `npm run build`, prueba de challenge contra la API, Playwright
   con cámara falsa (pantalla principal + cámara + captura), deploy y health.

## 4 · Verificación

| Qué | Cómo | Estado |
|---|---|---|
| Challenge passkey | `POST /api/passkey/login/options` → comparar `options.challenge` vs `ch` del JWT | pendiente |
| Build | `npm run build` (tsc + vite) | pendiente |
| Cámara | Playwright + `--use-fake-device-for-media-stream` | pendiente |
| Deploy | push → CI → Arcane update → `/health` | pendiente |
