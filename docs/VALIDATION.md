# Verificação da versão cPanel

## Executado localmente

- Build estático de produção para cPanel: sem runtime Node.js no servidor.
- TypeScript: `npx tsc --noEmit`.
- Vitest: 13 testes, incluindo falha de persistência, conflito, resposta antiga após gravação, pendência de agenda e importação explícita sem apagar a cópia local.
- PHP 8.4 CLI: validação de sintaxe dos arquivos da API e configuração de exemplo.
- `scripts/test-calendar.php`: 8 verificações de dia inteiro, fim exclusivo em ano bissexto, horário de São Paulo, virada da meia-noite, conclusão, criptografia e rejeição de chave incorreta.
- Navegador Chromium: login, criação, recarga, preferência padrão de agenda, conflito preservando o formulário e ausência de overflow nas três visualizações a 390px. Capturas em `reports/browser/`.
- PWA no build de produção: service worker ativo, JavaScript precacheado, respostas de API ausentes do cache e shell abrindo offline.
- Lint: sem erros; seis avisos existentes de Fast Refresh em componentes de UI.

Os testes de navegador usam uma **API simulada**, com dados fictícios. Não comprovam o acesso ao MySQL nem ao Google reais.

## Pendente no ambiente de produção

- Importar o schema no MySQL do cPanel e executar o roteiro de CRUD/login/concorrência do guia.
- Configurar HTTPS, arquivo privado e credenciais OAuth.
- Autorizar o e-mail pessoal e verificar criação, alteração e remoção de eventos reais.
- Confirmar a sincronização desse calendário no Samsung Calendar.
- Instalação no aparelho Android/iOS real e atualização entre versões.

O scanner textual de estados sinalizou ausência do termo inglês “submitting”. Esse fluxo existe com a variável `busy`, botões desabilitados e rótulos “Entrando…”/“Salvando…”, verificados no código e no navegador; o scanner não interpreta esses nomes. A checagem HTTP auxiliar retornou 200 e HTML não vazio.

## Reproduzir o teste de navegador

Instale o navegador uma vez com `npx playwright install chromium`. Com `npm run dev:cpanel` em execução, rode `npm run test:browser`. Para verificar o PWA, gere o build, sirva-o com `npx vite preview --config vite.cpanel.ts --port 4173`, defina `SMOKE_URL=http://127.0.0.1:4173` e `VERIFY_PWA=1` no ambiente e execute o mesmo teste.
