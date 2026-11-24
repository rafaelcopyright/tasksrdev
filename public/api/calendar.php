<?php
declare(strict_types=1);

function googleRequest(string $url, string $method, ?array $body = null, ?string $access = null): array {
    $curl = curl_init($url);
    $headers = ['Accept: application/json'];
    if ($access) $headers[] = 'Authorization: Bearer ' . $access;
    $options = [CURLOPT_RETURNTRANSFER => true, CURLOPT_CUSTOMREQUEST => $method, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 15];
    if ($body !== null) {
        if ($access) { $headers[] = 'Content-Type: application/json'; $options[CURLOPT_POSTFIELDS] = json_encode($body, JSON_THROW_ON_ERROR); }
        else { $headers[] = 'Content-Type: application/x-www-form-urlencoded'; $options[CURLOPT_POSTFIELDS] = http_build_query($body); }
    }
    $options[CURLOPT_HTTPHEADER] = $headers; curl_setopt_array($curl, $options);
    $raw = curl_exec($curl); $code = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE); curl_close($curl);
    if ($raw === false) throw new RuntimeException('Google indisponível');
    if ($code === 404 || $code === 410) return ['_missing' => true];
    if ($code === 409) return ['_exists' => true];
    if ($code < 200 || $code >= 300) throw new RuntimeException('Google recusou a operação', $code);
    return $raw === '' ? [] : json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
}
function calendarBase(): string {
    global $config;
    return 'https://www.googleapis.com/calendar/v3/calendars/' . rawurlencode($config['google_calendar_id'] ?? 'primary');
}
function tokenKey(): string {
    global $config;
    $key = base64_decode($config['encryption_key'] ?? '', true);
    if ($key === false || strlen($key) !== 32) throw new RuntimeException('Chave de criptografia inválida');
    return $key;
}
function sealToken(array $token): string {
    $iv = random_bytes(12); $tag = '';
    $encrypted = openssl_encrypt(json_encode($token, JSON_THROW_ON_ERROR), 'aes-256-gcm', tokenKey(), OPENSSL_RAW_DATA, $iv, $tag);
    if ($encrypted === false) throw new RuntimeException('Falha ao proteger autorização');
    return base64_encode($iv . $tag . $encrypted);
}
function openToken(string $sealed): array {
    $raw = base64_decode($sealed, true);
    if ($raw === false || strlen($raw) < 29) throw new RuntimeException('Autorização inválida');
    $json = openssl_decrypt(substr($raw, 28), 'aes-256-gcm', tokenKey(), OPENSSL_RAW_DATA, substr($raw, 0, 12), substr($raw, 12, 16));
    if ($json === false) throw new RuntimeException('Falha ao ler autorização');
    return json_decode($json, true, 64, JSON_THROW_ON_ERROR);
}
function accessToken(): string {
    global $config;
    $stored = readRecord('google', true);
    if (empty($stored['token'])) throw new RuntimeException('Conecte sua agenda pessoal');
    $token = openToken($stored['token']);
    if (($token['expires_at'] ?? 0) < time() + 120) {
        $fresh = googleRequest('https://oauth2.googleapis.com/token', 'POST', [
            'client_id' => $config['google_client_id'], 'client_secret' => $config['google_client_secret'],
            'refresh_token' => $token['refresh_token'], 'grant_type' => 'refresh_token',
        ]);
        $token = array_merge($token, $fresh, ['expires_at' => time() + (int) $fresh['expires_in']]);
        $stored['token'] = sealToken($token);
        writeRecord('google', $stored);
    }
    return $token['access_token'];
}
function eventForTask(array $task): array {
    global $config;
    $date = $task['dueDate']; $zone = new DateTimeZone($config['timezone'] ?? 'America/Sao_Paulo');
    $event = [
        'summary' => ($task['status'] === 'done' ? '✓ ' : '') . $task['title'],
        'description' => $task['description'] . "\n\nRafael.tasks",
        'status' => 'confirmed',
        'extendedProperties' => ['private' => ['rafaelTaskId' => $task['id']]],
    ];
    $time = ($task['type'] ?? '') === 'social' ? ($task['social']['publishTime'] ?? '') : '';
    if ($time !== '') {
        $start = new DateTimeImmutable($date . 'T' . $time . ':00', $zone);
        $event['start'] = ['dateTime' => $start->format(DateTimeInterface::RFC3339), 'timeZone' => $zone->getName()];
        $event['end'] = ['dateTime' => $start->modify('+30 minutes')->format(DateTimeInterface::RFC3339), 'timeZone' => $zone->getName()];
    } else {
        $event['start'] = ['date' => $date];
        $event['end'] = ['date' => (new DateTimeImmutable($date, $zone))->modify('+1 day')->format('Y-m-d')];
    }
    return $event;
}
function syncTask(string $id): ?string {
    global $db, $config;
    try {
        $db->beginTransaction(); $r = readRecord('task:' . $id, true);
        if (!$r || empty($r['pending'])) { $db->commit(); return null; }
        $task = $r['task'];
        $wanted = empty($r['deleted']) && ($task['syncCalendar'] ?? true) && !empty($task['dueDate']);
        $calendar = $config['google_calendar_id'] ?? 'primary';
        // Include calendar identity so a configuration change cannot patch another calendar's event.
        if (isset($r['calendar']) && $r['calendar'] !== $calendar) throw new RuntimeException('Calendário alterado');
        $eventId = 'rt' . hash('sha256', rtrim($config['app_url'], '/') . ':' . $id . ':' . ($r['eventGeneration'] ?? 0));
        // Also clean a deterministic ID after a timed-out insertion whose response was lost.
        if ($wanted || !empty($r['event']) || !empty(readRecord('google')['token'])) {
            $access = accessToken(); $base = calendarBase() . '/events';
            if ($wanted) {
                $event = eventForTask($task);
                $result = googleRequest($base . '/' . $eventId, 'PUT', $event, $access);
                if (!empty($result['_missing'])) {
                    $result = googleRequest($base, 'POST', ['id' => $eventId] + $event, $access);
                    if (!empty($result['_exists'])) $result = googleRequest($base . '/' . $eventId, 'PUT', $event, $access);
                    if (!empty($result['_missing'])) throw new RuntimeException('Evento ou calendário indisponível');
                }
                $r['event'] = $eventId; $r['calendar'] = $calendar;
            } else {
                googleRequest($base . '/' . $eventId, 'DELETE', null, $access); unset($r['event'], $r['calendar']);
                $r['eventGeneration'] = ($r['eventGeneration'] ?? 0) + 1;
            }
        }
        $r['pending'] = false; writeRecord('task:' . $id, $r); $db->commit(); return null;
    } catch (Throwable $error) {
        if ($db->inTransaction()) $db->rollBack();
        error_log('Rafael.tasks calendar: code=' . $error->getCode());
        return 'Tarefa salva. Sincronização com a agenda pendente; confira a conexão com o Google e tente sincronizar novamente.';
    }
}
