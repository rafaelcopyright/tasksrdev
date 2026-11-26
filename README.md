# Rafael.tasks

Gestor pessoal de tarefas com Kanban, calendário, visão dos próximos dias e campos específicos para desenvolvimento e publicações em redes sociais. Inclui login pessoal, persistência em MySQL e integração de saída com o Google Agenda.

A interface usa React, TypeScript, Tailwind CSS e Vite. A API usa PHP e MySQL. O build para cPanel não precisa de Node.js no servidor.

## Banco de dados no cPanel

1. Crie um banco MySQL e um usuário no cPanel. Guarde os nomes completos, incluindo o prefixo adicionado pelo cPanel.
2. Vincule o usuário ao banco. Para importar a estrutura, use uma conta com permissão de criação de tabelas; para executar a aplicação, o usuário precisa de `SELECT`, `INSERT`, `UPDATE` e `DELETE`.
3. Abra o phpMyAdmin, selecione o banco criado e importe [deploy/schema.sql](deploy/schema.sql).
4. Configure a conexão no arquivo privado do servidor, conforme a próxima seção. Não é necessário inserir o nome do banco ou suas credenciais no código do aplicativo.

## Credenciais e configuração privada

**Este repositório é público. Nunca faça commit de senhas, tokens, chaves ou arquivos de configuração reais. Não envie senhas pelo chat, por issues ou por comentários de commits.**

1. Copie [deploy/config.example.php](deploy/config.example.php) para uma pasta **fora de todas as pastas públicas** da hospedagem, com o nome `rafael-tasks-config.php`. Exemplo de caminho: `/home/SEU_USUARIO/private/rafael-tasks-config.php`.
2. Edite essa cópia diretamente no servidor. Não preencha o arquivo de exemplo versionado. Restrinja a leitura do arquivo privado ao usuário da hospedagem.
3. Preencha a conexão MySQL:

   | Campo         | Valor no arquivo privado                                                                                     |
   | ------------- | ------------------------------------------------------------------------------------------------------------ |
   | `db_dsn`      | `mysql:host=localhost;dbname=CPANEL_BANCO;charset=utf8mb4`, substituindo host e nome pelos dados do provedor |
   | `db_user`     | Nome completo do usuário MySQL                                                                               |
   | `db_password` | Senha do usuário MySQL                                                                                       |

4. Configure também `app_url`, o e-mail de login, `password_hash` e `encryption_key`. As instruções para gerar o hash da senha e a chave estão no [guia de instalação](docs/CPANEL.md). As credenciais OAuth do Google também ficam somente nesse arquivo privado.
5. No `.htaccess` do document root do subdomínio, ajuste e descomente a linha abaixo usando o caminho real do arquivo:

   ```apache
   SetEnv RAFAEL_TASKS_CONFIG /home/SEU_USUARIO/private/rafael-tasks-config.php
   ```

O pai da pasta do subdomínio pode ser a pasta pública do domínio principal. Portanto, não basta mover a configuração um nível acima: confirme que ela está fora de **todas** as pastas públicas. A linha `SetEnv` contém apenas o caminho, nunca as credenciais.

## Publicação automática

Todo push na branch `main` aciona o GitHub Actions para verificar o código, executar testes, gerar o build e publicar via FTPS na raiz da conta FTP restrita ao subdomínio.

Em **Settings → Secrets and variables → Actions**, mantenha:

| Tipo     | Nome           | Conteúdo                                       |
| -------- | -------------- | ---------------------------------------------- |
| Secret   | `FTP_USERNAME` | Usuário FTP                                    |
| Secret   | `FTP_PASSWORD` | Senha FTP                                      |
| Variable | `FTP_SERVER`   | Host coberto pelo certificado FTPS do provedor |

As credenciais MySQL não precisam estar no GitHub para esse deploy: elas permanecem no arquivo privado do servidor. A publicação não cria o banco, não executa SQL e não sobrescreve o `.htaccess` do servidor. Na primeira instalação, envie manualmente o modelo [public/.htaccess](public/.htaccess) e configure o caminho privado.

Veja os detalhes e a recuperação de falhas em [docs/DEPLOY.md](docs/DEPLOY.md).

## Desenvolvimento local

Com Node.js 22 atualizado e npm instalados:

```sh
git clone https://github.com/rafaelcopyright/tasksrdev.git
cd tasksrdev
npm ci
npm run dev:cpanel
```

Esse comando serve a interface. Login e tarefas precisam da API PHP e do MySQL configurados; o Vite sozinho não executa PHP. Para validar a interface com uma API simulada, consulte [docs/VALIDATION.md](docs/VALIDATION.md).

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build:cpanel
```

O pacote público fica em `dist-cpanel/`. Para publicação manual, envie o conteúdo dessa pasta ao document root, preservando a configuração do `.htaccess` já existente.

## PWA e Google Agenda

O aplicativo pode ser instalado no celular pelo navegador quando publicado em HTTPS. Apenas a estrutura pública da interface fica em cache; acessar e editar tarefas exige conexão.

Use o botão **Instalar aplicativo**, disponível também antes do login. Quando o navegador não oferece o aviso automático, o botão mostra as instruções para adicionar à tela inicial. Nos checklists, use **Adicionar** para incluir critérios pelo toque; Enter continua disponível como atalho.

O envio à agenda vem ativado por padrão e pode ser desativado por tarefa. Tarefas com data e sem horário geram eventos de dia inteiro. A integração aceita apenas o e-mail pessoal configurado. Alterações feitas diretamente no Google Agenda não atualizam as tarefas.

Para configurar OAuth, instalar no celular e conferir a sincronização do calendário pessoal no Samsung Calendar, siga [docs/CPANEL.md](docs/CPANEL.md).
