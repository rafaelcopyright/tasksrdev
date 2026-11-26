<?php
declare(strict_types=1);
// Public manifest endpoint: correct MIME type without changing the server's private .htaccess.
header('Content-Type: application/manifest+json; charset=utf-8');
header('Cache-Control: no-cache');
header('X-Content-Type-Options: nosniff');
readfile(__DIR__ . '/manifest.webmanifest');
