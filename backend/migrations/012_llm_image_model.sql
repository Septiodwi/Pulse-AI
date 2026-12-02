SET @migration_sql = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'app_settings' AND column_name = 'llm_image_model') = 0,
  'ALTER TABLE app_settings ADD COLUMN llm_image_model VARCHAR(200) NOT NULL DEFAULT ''''',
  'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;
