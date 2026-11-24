<?php
declare(strict_types=1);

// PHP 8.1+, PDO MySQL and cURL. Configuration stays outside the document root.
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function reply(array $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}
function fail(string $message, int $status = 400): never { reply(['error' => $message], $status); }
set_exception_handler(function (Throwable $error): void {
    error_log('Rafael.tasks: ' . get_class($error) . ' code=' . $error->getCode());
    fail('Serviço indisponível. Confira a configuração do servidor.', 503);
});
$configPath = realpath(getenv('RAFAEL_TASKS_CONFIG') ?: '');
$documentRoot = realpath($_SERVER['DOCUMENT_ROOT']);
if (!$configPath || !is_file($configPath) || ($documentRoot && str_starts_with($configPath, rtrim($documentRoot, '/\\') . DIRECTORY_SEPARATOR))) {
    fail('A instalação ainda precisa de um arquivo de configuração privado no servidor.', 503);
}
$config = require $configPath;
if (empty($config['app_url']) || !str_starts_with($config['app_url'], 'https://')) fail('Configure o endereço HTTPS do aplicativo.', 503);
session_name('rafael_tasks');
session_start(['cookie_secure' => true, 'cookie_httponly' => true, 'cookie_samesite' => 'Lax', 'use_strict_mode' => true, 'cookie_lifetime' => 0]);
$_SESSION['csrf'] ??= bin2hex(random_bytes(32));
$action = $_GET['action'] ?? 'session';
$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST'], true)) fail('Método não permitido.', 405);
if ($method === 'POST') {
    if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) fail('Sessão inválida. Atualize a página.', 403);
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && $origin !== rtrim($config['app_url'], '/')) fail('Origem não permitida.', 403);
}
if (!empty($_SESSION['authenticated']) && time() - ($_SESSION['last_seen'] ?? 0) > 43200) unset($_SESSION['authenticated']);
if (!empty($_SESSION['authenticated'])) $_SESSION['last_seen'] = time();
if ($action === 'session') reply(['authenticated' => !empty($_SESSION['authenticated']), 'csrf' => $_SESSION['csrf']]);
if ($method === 'POST') {
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 1048576) fail('Conteúdo muito grande.', 413);
    $raw = file_get_contents('php://input', false, null, 0, 1048577);
    if (strlen($raw) > 1048576) fail('Conteúdo muito grande.', 413);
    try { $body = json_decode($raw, true, 64, JSON_THROW_ON_ERROR); }
    catch (JsonException $e) { fail('JSON inválido.'); }
    if (!is_array($body)) fail('Dados inválidos.');
} else { $body = []; }
$db = new PDO($config['db_dsn'], $config['db_user'], $config['db_password'], [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false,
]);
function readRecord(string $key, bool $lock = false): ?array {
    global $db;
    $q = $db->prepare('SELECT payload FROM app_records WHERE record_key = ?' . ($lock ? ' FOR UPDATE' : ''));
    $q->execute([$key]); $raw = $q->fetchColumn();
    return $raw === false ? null : json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
}
function writeRecord(string $key, array $value): void {
    global $db;
    $q = $db->prepare('INSERT INTO app_records (record_key, payload) VALUES (?, ?) ON DUPLICATE KEY UPDATE payload = VALUES(payload)');
    $q->execute([$key, json_encode($value, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
}
function ensureRecord(string $key): void {
    global $db;
    $q = $db->prepare("INSERT IGNORE INTO app_records (record_key, payload) VALUES (?, '{}')"); $q->execute([$key]);
}
if ($action === 'login' && $method === 'POST') {
    // Shared database rate limit survives new PHP sessions. Do not trust forwarded IP headers.
    $key = 'login:' . hash('sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $db->beginTransaction(); ensureRecord($key); $limit = readRecord($key, true) ?? [];
    if (time() - ($limit['since'] ?? 0) > 900) $limit = ['since' => time(), 'count' => 0];
    if (($limit['count'] ?? 0) >= 10) { $db->rollBack(); fail('Muitas tentativas. Tente novamente em 15 minutos.', 429); }
    $valid = password_verify((string) ($body['password'] ?? ''), $config['password_hash'])
        && hash_equals(strtolower($config['email']), strtolower((string) ($body['email'] ?? '')));
    $limit['count'] = $valid ? 0 : ($limit['count'] ?? 0) + 1; writeRecord($key, $limit); $db->commit();
    if (!$valid) fail('E-mail ou senha incorretos.', 401);
    session_regenerate_id(true); $_SESSION['authenticated'] = true; $_SESSION['last_seen'] = time();
    $_SESSION['csrf'] = bin2hex(random_bytes(32)); reply(['csrf' => $_SESSION['csrf']]);
}
if (empty($_SESSION['authenticated'])) fail('Sessão expirada. Recarregue a página para entrar novamente.', 401);
if ($action === 'logout' && $method === 'POST') {
    $_SESSION = []; session_destroy();
    setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
    reply(['ok' => true]);
}
require __DIR__ . '/calendar.php';
if ($action === 'calendar-status') {
    $stored = readRecord('google') ?? [];
    reply(['configured' => !empty($config['google_client_id']) && !empty($config['google_client_secret']), 'connected' => !empty($stored['token']), 'calendar' => $config['google_calendar_id'] ?? 'primary', 'account' => $stored['account'] ?? null]);
}
if ($action === 'google-connect' && $method === 'POST') {
    if (empty($config['google_client_id']) || empty($config['google_client_secret'])) fail('Configure o OAuth do Google no servidor.');
    $_SESSION['oauth_state'] = bin2hex(random_bytes(32)); $_SESSION['oauth_started'] = time();
    reply(['url' => 'https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
        'client_id' => $config['google_client_id'], 'redirect_uri' => rtrim($config['app_url'], '/') . '/api/index.php?action=google-callback',
        'response_type' => 'code', 'scope' => 'openid email https://www.googleapis.com/auth/calendar.events.owned',
        'access_type' => 'offline', 'prompt' => 'consent select_account', 'state' => $_SESSION['oauth_state'],
    ])]);
}
if ($action === 'google-callback' && $method === 'GET') {
    if (empty($_SESSION['oauth_state']) || time() - ($_SESSION['oauth_started'] ?? 0) > 600 || !hash_equals($_SESSION['oauth_state'], (string) ($_GET['state'] ?? ''))) fail('Autorização expirada ou inválida.', 403);
    unset($_SESSION['oauth_state'], $_SESSION['oauth_started']);
    if (empty($_GET['code'])) fail('Conexão com o Google cancelada. Volte ao aplicativo.');
    $token = googleRequest('https://oauth2.googleapis.com/token', 'POST', [
        'code' => $_GET['code'], 'client_id' => $config['google_client_id'], 'client_secret' => $config['google_client_secret'],
        'redirect_uri' => rtrim($config['app_url'], '/') . '/api/index.php?action=google-callback', 'grant_type' => 'authorization_code',
    ]);
    if (empty($token['refresh_token'])) fail('Google não retornou uma autorização persistente. Tente conectar novamente.');
    $identity = googleRequest('https://openidconnect.googleapis.com/v1/userinfo', 'GET', null, $token['access_token']);
    $expectedEmail = strtolower($config['google_personal_email'] ?? $config['email']);
    if (($identity['email_verified'] ?? false) !== true || !hash_equals($expectedEmail, strtolower($identity['email'] ?? ''))) {
        fail('Conecte somente a conta pessoal configurada para este aplicativo.', 403);
    }
    // Verify the target calendar before storing authorization. An explicit personal calendar avoids family calendars.
    $calendarCheck = googleRequest(calendarBase() . '/events?maxResults=1', 'GET', null, $token['access_token']);
    if (!empty($calendarCheck['_missing'])) fail('Calendário não encontrado. Confira o ID configurado no servidor.');
    $token['expires_at'] = time() + (int) $token['expires_in'];
    writeRecord('google', ['token' => sealToken($token), 'account' => $identity['email']]);
    header('Location: ' . rtrim($config['app_url'], '/') . '/?calendar=connected', true, 303); exit;
}
if ($action === 'tasks' && $method === 'GET') {
    $rows = $db->query("SELECT payload FROM app_records WHERE record_key LIKE 'task:%'")->fetchAll(PDO::FETCH_COLUMN);
    $tasks = [];
    foreach ($rows as $row) { $r = json_decode($row, true); if (isset($r['task']) && empty($r['deleted'])) $tasks[] = $r['task'] + ['_version' => $r['version']]; }
    reply(['tasks' => $tasks]);
}
if (($action === 'save' || $action === 'delete') && $method === 'POST') {
    $id = $body['id'] ?? ''; if (!is_string($id) || !preg_match('/^[a-zA-Z0-9-]{1,80}$/D', $id)) fail('Identificador inválido.');
    if ($action === 'save') validateTask($body);
    $db->beginTransaction(); ensureRecord('task:' . $id); $r = readRecord('task:' . $id, true) ?? [];
    if ((int) ($body['_version'] ?? 0) !== (int) ($r['version'] ?? 0)) { $db->rollBack(); fail('Esta tarefa mudou em outro dispositivo. Copie suas alterações, feche a edição, atualize a lista e abra novamente.', 409); }
    if ($action === 'delete' && empty($r['task'])) { $db->rollBack(); fail('Tarefa não encontrada.', 404); }
    $r['version'] = ($r['version'] ?? 0) + 1;
    if ($action === 'save') { unset($body['_version']); $r['task'] = $body; $r['task']['syncCalendar'] = $body['syncCalendar'] ?? true; }
    $r['deleted'] = $action === 'delete'; $r['pending'] = true;
    writeRecord('task:' . $id, $r); $db->commit();
    // Task is durable before talking to Google. Failures remain pending and are retried explicitly.
    $warning = syncTask($id);
    reply(['task' => $r['task'] + ['_version' => $r['version']], 'warning' => $warning]);
}
if ($action === 'calendar-sync' && $method === 'POST') {
    $rows = $db->query("SELECT record_key, payload FROM app_records WHERE record_key LIKE 'task:%'")->fetchAll(PDO::FETCH_ASSOC);
    $pending = [];
    foreach ($rows as $row) {
        $r = json_decode($row['payload'], true);
        if (!empty($r['pending'])) $pending[] = substr($row['record_key'], 5);
    }
    $warning = null; $processed = 0;
    foreach (array_slice($pending, 0, 5) as $id) {
        $warning = syncTask($id);
        if ($warning) break;
        $processed++;
    }
    reply(['warning' => $warning, 'processed' => $processed, 'remaining' => count($pending) - $processed]);
}
fail('Operação não encontrada.', 404);

function validateTask(array $task): void {
    if (isset($task['_version']) && (!is_int($task['_version']) || $task['_version'] < 0)) fail('Versão inválida.');
    if (!is_string($task['title'] ?? null) || trim($task['title']) === '' || strlen($task['title']) > 500) fail('Informe um título de até 500 caracteres.');
    foreach (['description' => 30000, 'category' => 200] as $key => $max) if (!is_string($task[$key] ?? null) || strlen($task[$key]) > $max) fail('Campo inválido: ' . $key);
    if (!in_array($task['status'] ?? '', ['todo', 'doing', 'review', 'done'], true) || !in_array($task['priority'] ?? '', ['baixa', 'media', 'alta', 'urgente'], true)) fail('Status ou prioridade inválidos.');
    if (!in_array($task['type'] ?? 'geral', ['geral', 'dev', 'social'], true)) fail('Tipo inválido.');
    $date = $task['dueDate'] ?? null;
    if ($date !== null) { $d = is_string($date) ? DateTimeImmutable::createFromFormat('!Y-m-d', $date) : false; if (!$d || $d->format('Y-m-d') !== $date) fail('Data inválida.'); }
    if (!is_array($task['tags'] ?? null) || count($task['tags']) > 50) fail('Tags inválidas.');
    foreach ($task['tags'] as $tag) if (!is_string($tag) || strlen($tag) > 100) fail('Tag inválida.');
    if (isset($task['syncCalendar']) && !is_bool($task['syncCalendar'])) fail('Preferência de agenda inválida.');
    if (!is_int($task['createdAt'] ?? null)) fail('Data de criação inválida.');
    foreach (['social', 'dev'] as $key) if (isset($task[$key]) && !is_array($task[$key])) fail('Campos específicos inválidos.');
    if (($task['type'] ?? '') === 'social' && !isset($task['social'])) fail('Preencha os campos do post.');
    if (($task['type'] ?? '') === 'dev' && !isset($task['dev'])) fail('Preencha os campos de desenvolvimento.');
    if (isset($task['social'])) {
        foreach (['format', 'stage', 'caption', 'hashtags', 'cta', 'assetsUrl', 'publishTime', 'postUrl'] as $key) {
            if (!is_string($task['social'][$key] ?? null) || strlen($task['social'][$key]) > 30000) fail('Campo social inválido.');
        }
        if (!is_array($task['social']['platforms'] ?? null) || count($task['social']['platforms']) > 20) fail('Plataformas inválidas.');
        foreach ($task['social']['platforms'] as $platform) if (!is_string($platform) || strlen($platform) > 100) fail('Plataforma inválida.');
    }
    if (isset($task['dev'])) {
        foreach (['project', 'client', 'kind', 'environment', 'estimateHours', 'repoUrl', 'previewUrl'] as $key) {
            if (!is_string($task['dev'][$key] ?? null) || strlen($task['dev'][$key]) > 3000) fail('Campo de desenvolvimento inválido.');
        }
        if (!isset($task['dev']['checklist'])) fail('Checklist inválido.');
    }
    foreach (['acceptance' => $task['acceptance'] ?? [], 'checklist' => $task['dev']['checklist'] ?? []] as $items) {
        if (!is_array($items) || count($items) > 200) fail('Checklist inválido.');
        foreach ($items as $item) if (!is_array($item) || !is_string($item['text'] ?? null) || strlen($item['text']) > 3000 || !is_bool($item['done'] ?? null)) fail('Item do checklist inválido.');
    }
    $time = $task['social']['publishTime'] ?? '';
    if (!is_string($time) || ($time !== '' && !preg_match('/^([01][0-9]|2[0-3]):[0-5][0-9]$/D', $time))) fail('Horário inválido.');
}
