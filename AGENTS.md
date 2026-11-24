# Instruções do projeto

## Manutenção

O projeto é mantido diretamente neste repositório. Código, schema MySQL e integrações podem ser alterados aqui. As credenciais reais são configuradas no servidor, fora do repositório e das pastas públicas.

## Git e segurança

- Este repositório é público. Nunca versionar credenciais, tokens, arquivos de configuração de produção, dados pessoais de tarefas ou backups do banco.
- Exemplos de configuração devem conter apenas valores vazios ou placeholders. Configurações reais ficam fora das pastas públicas do servidor e fora do Git.
- Antes de commits e pushes, revisar o conteúdo preparado e confirmar que arquivos privados e artefatos locais estão ignorados.
- Escrever mensagens de commit em pt-BR no padrão Conventional Commits: `tipo(escopo): descrição`, por exemplo `feat(tarefas): adiciona persistência no MySQL`.
- Não reescrever histórico publicado nem usar force push.
