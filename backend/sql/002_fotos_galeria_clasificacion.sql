-- Complemento: clasificacion de foto (WhatsApp/bot). Idempotente.
IF COL_LENGTH('dbo.fotos_galeria', 'tipo') IS NULL
  ALTER TABLE dbo.fotos_galeria ADD tipo VARCHAR(30) NULL;
IF COL_LENGTH('dbo.fotos_galeria', 'referencia') IS NULL
  ALTER TABLE dbo.fotos_galeria ADD referencia VARCHAR(100) NULL;
IF COL_LENGTH('dbo.fotos_galeria', 'nota') IS NULL
  ALTER TABLE dbo.fotos_galeria ADD nota VARCHAR(255) NULL;
