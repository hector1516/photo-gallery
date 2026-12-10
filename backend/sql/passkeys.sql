-- Passkeys (WebAuthn) para photo-gallery.
-- Idempotente: se puede ejecutar varias veces.
-- Aplicar en ECCSA_Admon (SQL Server 10.188.141.15).
IF OBJECT_ID('dbo.Passkeys','U') IS NULL
BEGIN
  CREATE TABLE dbo.Passkeys (
    id            INT IDENTITY(1,1) PRIMARY KEY,
    email         VARCHAR(255) NOT NULL,
    credential_id VARCHAR(512) NOT NULL,   -- base64url
    public_key    VARBINARY(MAX) NOT NULL,
    sign_count    BIGINT NOT NULL DEFAULT 0,
    transports    VARCHAR(120) NULL,
    created_at    DATETIME NOT NULL DEFAULT GETDATE()
  );
  CREATE UNIQUE INDEX UX_Passkeys_credential_id ON dbo.Passkeys(credential_id);
  CREATE INDEX IX_Passkeys_email ON dbo.Passkeys(email);
END
