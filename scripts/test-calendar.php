<?php
declare(strict_types=1);
require __DIR__ . '/../public/api/calendar.php';
$config = ['timezone' => 'America/Sao_Paulo', 'encryption_key' => base64_encode(random_bytes(32))];
function check(bool $condition, string $message): void {
    if (!$condition) throw new RuntimeException($message);
}
$task = ['id' => 'test', 'title' => 'Teste', 'description' => '', 'status' => 'todo', 'dueDate' => '2028-02-29'];
$event = eventForTask($task);
check($event['start'] === ['date' => '2028-02-29'], 'All-day start');
check($event['end'] === ['date' => '2028-03-01'], 'Exclusive all-day end across leap day');
$task['type'] = 'social'; $task['social'] = ['publishTime' => '23:50'];
$event = eventForTask($task);
check($event['start']['dateTime'] === '2028-02-29T23:50:00-03:00', 'Personal timezone');
check($event['end']['dateTime'] === '2028-03-01T00:20:00-03:00', 'Timed event crosses midnight');
$task['status'] = 'done';
check(str_starts_with(eventForTask($task)['summary'], '✓ '), 'Completed marker');
$token = ['access_token' => 'fixture-only', 'refresh_token' => 'fixture-refresh'];
$sealed = sealToken($token);
check(openToken($sealed) === $token, 'Token roundtrip');
check(!str_contains($sealed, 'fixture'), 'No plaintext token');
$config['encryption_key'] = base64_encode(random_bytes(32));
$rejected = false;
try { openToken($sealed); } catch (RuntimeException $e) { $rejected = true; }
check($rejected, 'Reject decryption with wrong key');
echo "8 calendar/security checks passed.\n";
