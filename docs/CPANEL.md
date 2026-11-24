# Instalação pessoal — cPanel, PHP e MySQL

## Estado da entrega

O código inclui login pessoal, CRUD via PHP/MySQL, importação explícita do armazenamento antigo, sincronização aplicativo → Google e shell PWA. Publicação, conexão OAuth e banco real precisam ser configurados e validados no servidor. Não inclui sincronização Google → aplicativo nem edição offline: tarefas exigem conexão. Samsung Calendar exibirá os eventos se estiver sincronizando o calendário Google pessoal escolhido.

## Banco MySQL externo

O proprietário autorizou explicitamente neste chat a criação do SQL para o MySQL externo no cPanel, como exceção à regra do AGENTS.md. No phpMyAdmin, selecione o banco do aplicativo e importe `deploy/schema.sql`. Nenhum arquivo em `supabase/migrations/` ou `drizzle/` foi alterado. A estrutura é:

- Tabela `app_records`, engine InnoDB, charset utf8mb4.
- `record_key`: VARCHAR(191), chave primária, comparação binária/case-sensitive.
- `payload`: LONGTEXT obrigatório, contendo JSON.
- O usuário de execução precisa apenas SELECT, INSERT, UPDATE e DELETE nessa tabela.

Cada tarefa ocupa um registro `task:<id>` com conteúdo e versão. Exclusões deixam tombstones para sincronizar a remoção do evento e impedir recriação por clientes antigos. Os demais registros guardam autorização Google criptografada e controle de tentativas de login. Faça backup do banco e da chave de criptografia. Registros de controle de tentativas podem ser removidos periodicamente por manutenção após mais de um dia.

## Preparar o pacote

Na máquina de desenvolvimento com Node.js:

```sh
npm install
npm run test
npm run build:cpanel
```

Envie **o conteúdo** de `dist-cpanel/`, incluindo `.htaccess`, para o document root do subdomínio. O servidor não precisa de Node.js. O build Lovable original continua disponível com `npm run build`.

## Configuração privada

1. Crie o subdomínio e ative o certificado HTTPS no cPanel. Confirme a grafia exata do endereço antes de configurar o Google.
2. Use PHP 8.1 ou superior, com PDO MySQL, cURL, OpenSSL e sessões habilitados.
3. Crie o banco/usuário no cPanel, selecione esse banco no phpMyAdmin e importe `deploy/schema.sql`.
4. Copie `deploy/config.example.php` para uma pasta **fora de todas as pastas públicas**, por exemplo `/home/SEU_USUARIO/private/rafael-tasks-config.php`. O pai do subdomínio pode ser a pasta pública do domínio principal: não use essa pasta. No `.htaccess` enviado ao servidor, descomente e ajuste `SetEnv RAFAEL_TASKS_CONFIG /home/SEU_USUARIO/private/rafael-tasks-config.php`. Essa linha contém apenas o caminho, nunca credenciais. Nunca coloque credenciais dentro de `public/`, `dist-cpanel/` ou Git. Restrinja a leitura do arquivo ao usuário da hospedagem. Se necessário, configure `open_basedir` para permitir esse arquivo.
5. Configure endereço HTTPS, DSN, usuário e senha MySQL, e-mail pessoal e hash de senha. Não há cadastro público nem senha padrão. Para redefinir a senha, substitua o hash nesse arquivo.

Gere os valores no terminal PHP do servidor, sem colocar a senha em argumentos do shell ou no histórico. Exemplo de script temporário executado **fora da pasta pública**, com a senha lida da entrada padrão:

```php
<?php
echo "Senha (entrada visível no terminal): ";
$password = rtrim(fgets(STDIN), "\r\n");
echo password_hash($password, PASSWORD_DEFAULT), PHP_EOL;
echo 'Chave: ', base64_encode(random_bytes(32)), PHP_EOL;
```

Copie o hash para `password_hash` e a chave para `encryption_key`. Apague o script temporário. A chave deve permanecer estável; trocar a chave exige reconectar o Google.

## Google Agenda pessoal

1. No Google Cloud, habilite Google Calendar API, configure a tela de consentimento e crie cliente OAuth do tipo **aplicativo da Web**.
2. Cadastre exatamente o URI de redirecionamento `https://SEU-SUBDOMINIO/api/index.php?action=google-callback`.
3. Coloque o ID/segredo OAuth apenas no arquivo privado do servidor.
4. Configure `google_personal_email` com seu e-mail Google pessoal; o callback rejeita outras contas. `google_calendar_id = primary` usa o calendário principal **da conta autorizada**. Conecte com seu e-mail pessoal e confirme a tela do Google. Para um calendário específico, configure seu ID antes da primeira conexão. Não selecione o calendário da família.
5. No aplicativo, entre com a senha pessoal e clique em **Conectar Google pessoal**. Depois use **Sincronizar pendências** para tarefas já existentes.
6. Escopos solicitados: identidade/e-mail para verificar a conta pessoal e eventos nos calendários de propriedade da conta. Apenas o calendário configurado recebe gravações. A implementação não solicita acesso a Gmail ou contatos.
7. Em consentimento externo no modo de teste, autorizações persistentes podem expirar após sete dias. Configure o status de publicação apropriado no Google Cloud; requisitos de verificação dependem da configuração do projeto.

Tarefas com data e envio ativado geram eventos. Sem horário são eventos de dia inteiro, com fim exclusivo no dia seguinte. Posts com horário geram eventos de 30 minutos no fuso configurado. Tarefas sem data aguardam a definição do prazo. Alterar tarefa atualiza o evento; excluir, retirar a data ou desativar envio remove o evento vinculado. Concluir mantém o evento, marcado com ✓. IDs determinísticos evitam duplicatas em retentativas. Não altere o calendário configurado depois de sincronizar sem limpar/migrar os eventos antigos; o backend bloqueia esse caso para evitar gravação no destino errado.

Documentação consultada: [OAuth para aplicações Web](https://developers.google.com/identity/protocols/oauth2/web-server), [criação de eventos](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert).

## Verificação no servidor antes de usar

- Login correto/incorreto, bloqueio após tentativas repetidas e logout.
- Criar tarefa no computador, abrir no celular e atualizar: conteúdo persistente e compartilhado.
- Editar a mesma tarefa em dois dispositivos: a versão antiga deve receber conflito; atualizar antes de reaplicar mudanças.
- Importar tarefas antigas: só ocorre por botão explícito e a cópia do navegador é preservada.
- Conectar conta pessoal; conferir o calendário no Google e Samsung.
- Criar/alterar/excluir eventos, testar dia inteiro e horário próximo da meia-noite.
- Desconectar a internet: o shell pode abrir, mas dados privados e gravações não funcionam offline.
- Instalar pelo menu do Chrome Android ou “Adicionar à Tela de Início” no Safari iOS. Conferir ícone, modo independente e atualização do aplicativo.
- Simular falha do Google: tarefa deve continuar salva e pendência deve permitir nova tentativa.

## Atualizações e retorno à versão anterior

Guarde o pacote anterior, faça backup do banco e substitua os arquivos do build. O service worker troca de versão conforme os assets; feche e reabra o aplicativo após atualizar. Não restaure banco antigo sem avaliar tarefas/eventos criados depois do backup. A sincronização é de saída; modificações feitas diretamente no Google não atualizam as tarefas.
