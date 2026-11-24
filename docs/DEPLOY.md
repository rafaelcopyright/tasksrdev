# Deploy automático para o cPanel

O workflow `.github/workflows/deploy.yml` executa a cada push na branch `main`. Também pode ser acionado pelo botão **Run workflow** em Actions, selecionando `main`.

## Configuração no GitHub

Em **Settings → Secrets and variables → Actions**:

| Tipo     | Nome           | Finalidade                                 |
| -------- | -------------- | ------------------------------------------ |
| Secret   | `FTP_USERNAME` | Usuário FTP restrito à pasta do subdomínio |
| Secret   | `FTP_PASSWORD` | Senha dessa conta FTP                      |
| Variable | `FTP_SERVER`   | Host FTP informado pelo provedor           |

O destino é `/`, a raiz **da conta FTP**, que foi restringida à pasta do subdomínio pelo proprietário. Não use uma conta com acesso à hospedagem inteira.

## O que o workflow faz

1. Instala dependências com `npm ci` e executa lint, TypeScript e testes.
2. Valida a sintaxe PHP e executa as verificações de calendário/criptografia.
3. Gera `dist-cpanel/` com `npm run build:cpanel`.
4. Transfere esse build para um job separado, sem executar scripts do projeto no job que recebe as credenciais FTP.
5. Publica pela porta 21 com **FTPS explícito**, certificado validado e sem apagar todo o conteúdo do destino.

As ações são fixadas por SHA completo e o token do workflow tem permissão de leitura do repositório. As credenciais FTP são acessadas somente no job de publicação e nunca são impressas pelo workflow. O artefato contém apenas o build público e é retido por um dia.

## Configuração inicial do servidor

O deploy publica arquivos; não cria o banco, não executa SQL e não instala a configuração privada. Faça essas etapas uma vez conforme [CPANEL.md](CPANEL.md).

O `.htaccess` **não é sobrescrito pelo FTP**, pois contém o caminho local de `RAFAEL_TASKS_CONFIG`. Na primeira instalação, envie manualmente o modelo `public/.htaccess` ao document root e configure a linha `SetEnv` com o caminho privado real. Alterações futuras nesse arquivo também precisam ser aplicadas no servidor. Assim, um push não apaga o caminho já configurado para a API.

O provedor deve aceitar FTPS explícito e apresentar um certificado válido para o host configurado. O workflow falha se a validação TLS não passar; não há fallback automático para FTP sem criptografia.

Arquivos privados, `.env`, configurações reais, backups e `.htaccess` estão excluídos da sincronização. A ação mantém um arquivo de estado no destino para atualizar/remover os arquivos que ela própria gerencia. Não apague esse estado nem altere a pasta da conta sem revisar o destino.

## Acompanhar e recuperar

Veja **Actions → Deploy cPanel via FTPS**. Se os testes falharem, o deploy não ocorre. Se o envio falhar, corrija a conexão/configuração e use **Re-run failed jobs**. Transferências FTP não são atômicas: durante o envio pode haver uma mistura temporária de versões; uma falha pode exigir uma nova execução para completar a atualização.

Para voltar a uma versão anterior, prefira um commit de reversão em `main`, que acionará um novo build/deploy sem reescrever o histórico. A publicação não altera nem restaura o banco de dados.
