SET @users_display_name_exists = (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'users'
      AND column_name = 'display_name'
);

SET @users_display_name_ddl = IF(
    @users_display_name_exists = 0,
    CONCAT(
        'ALTER TABLE `users` ADD COLUMN `display_name` VARCHAR(160) NOT NULL DEFAULT ',
        CHAR(39), CHAR(39)
    ),
    'SELECT 1'
);

PREPARE add_users_display_name FROM @users_display_name_ddl;
EXECUTE add_users_display_name;
DEALLOCATE PREPARE add_users_display_name;
