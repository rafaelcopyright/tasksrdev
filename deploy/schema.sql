-- External cPanel MySQL schema, explicitly authorized by the project owner.
-- Select the application database in phpMyAdmin before importing this file.
CREATE TABLE IF NOT EXISTS app_records (
    record_key VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    payload LONGTEXT NOT NULL,
    PRIMARY KEY (record_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
