# Passkey (WebAuthn)

1. Aplica el DDL en `ECCSA_Admon`: `sqlcmd -S 10.188.141.15 -U <user> -d ECCSA_Admon -i backend/sql/passkeys.sql` (o pega el archivo en SSMS). Es idempotente.
2. Variables del backend: `WEBAUTHN_RP_ID` (`ecc-sa.com.mx`) y `WEBAUTHN_ORIGIN` (`https://photos.ecc-sa.com.mx`) deben coincidir con el dominio real o la verificación falla.
3. Variables de R2: `R2_ACCESS_KEY`, `R2_SECRET_KEY` y, opcional, `R2_PUBLIC_BASE` (dominio público del bucket). Sin `R2_PUBLIC_BASE` las URLs de foto son presigned GET de 1 hora.
4. Orden: primero registrar la passkey (`/api/passkey/register/options` → `/register/verify`) con el email del usuario `HUB_Users`; hasta entonces el login discoverable responde `No hay passkey registrada para este usuario`.
5. Sin la tabla `dbo.Passkeys` los endpoints responden 500 con la ruta de este DDL.
