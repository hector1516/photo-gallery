-- Galería fotográfica de ECCSA.
-- Idempotente: se puede ejecutar varias veces.
-- Aplicar en ECCSA_Admon (SQL Server 10.188.141.15).
--
-- Las passkeys NO se crean aquí: son las mismas de Admon y Field, en la tabla
-- compartida `HUB_Passkeys` (rpId raíz `ecc-sa.com.mx`).
--
-- Fotos anónimas: sin columna `usuario_id`, no se registra quién tomó cada foto.
IF OBJECT_ID('dbo.fotos_galeria','U') IS NULL
BEGIN
  CREATE TABLE dbo.fotos_galeria (
    id            INT IDENTITY(1,1) PRIMARY KEY,
    fecha         DATE NOT NULL,
    r2_key        VARCHAR(255) NOT NULL,
    [tamaño]      INT NOT NULL,
    mime_type     VARCHAR(50) NOT NULL,
    created_at    DATETIME NOT NULL DEFAULT GETDATE()
  );
  CREATE INDEX IX_fotos_galeria_fecha ON dbo.fotos_galeria(fecha DESC);
END
