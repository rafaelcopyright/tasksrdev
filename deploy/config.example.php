<?php
// Copy outside ALL public document roots as rafael-tasks-config.php.
// Set RAFAEL_TASKS_CONFIG to its absolute path in the server environment/.htaccess.
// Never upload this file with real values to Git or a public directory.
return [
    'app_url' => 'https://SEU-SUBDOMINIO',
    'db_dsn' => 'mysql:host=localhost;dbname=CPANEL_BANCO;charset=utf8mb4',
    'db_user' => 'CPANEL_USUARIO',
    'db_password' => '',
    'email' => 'SEU_EMAIL_PESSOAL',
    'password_hash' => '', // password_hash(..., PASSWORD_DEFAULT)
    'encryption_key' => '', // base64_encode(random_bytes(32))
    'timezone' => 'America/Sao_Paulo',
    'google_client_id' => '',
    'google_client_secret' => '',
    'google_personal_email' => 'SEU_EMAIL_PESSOAL', // OAuth rejects other Google accounts.
    'google_calendar_id' => 'primary', // Main calendar of the PERSONAL account authorized on Google.
];
