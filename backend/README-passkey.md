# Passkey (WebAuthn)

Las passkeys son **las mismas de Admon y Field**: tabla compartida
`HUB_Passkeys` en `ECCSA_Admon`, RP raíz `ecc-sa.com.mx`. No hay DDL para
esta app ni tabla `dbo.Passkeys`.

1. `WEBAUTHN_RP_ID` (default `ecc-sa.com.mx`) debe ser el rpId con el que se
   registró la credencial. Las passkeys legacy de Field
   (`field.ecc-sa.com.mx`) se rechazan: el navegador exige que el rpId
   coincida con el dominio de la página.
2. El origen se valida contra la allowlist del request: `https://ecc-sa.com.mx`,
   cualquier `*.ecc-sa.com.mx` y `localhost`/`127.0.0.1`. No hay variable de
   entorno para el origin.
3. El challenge viaja en un JWT (`state`) que se genera y verifica con
   `PASSKEY_JWT_SECRET` o, si no está, con `HUB_Config.photo_gallery_passkey_secret`
   (se crea sola la primera vez). El frontend debe devolver `state` en
   `/api/passkey/login/verify` y `/register/verify`.
4. Variables de R2: `R2_ACCESS_KEY`, `R2_SECRET_KEY` y, opcional,
   `R2_PUBLIC_BASE` (dominio público del bucket). Sin `R2_PUBLIC_BASE` las
   URLs de foto son presigned GET de 1 hora.
5. Para registrar una passkey nueva se necesita sesión
   (`POST /api/passkey/register/options` → `/register/verify`); si no, la
   opción es crearla desde Admon, que usa la misma tabla y el mismo rpId.
