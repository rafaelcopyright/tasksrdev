# Welcome to your Lovable project

## Rafael.tasks — instalação cPanel

O deploy automático de pushes na branch `main` está documentado em [docs/DEPLOY.md](docs/DEPLOY.md).

A versão pessoal com API PHP, MySQL e Google Agenda tem instruções em [docs/CPANEL.md](docs/CPANEL.md). Gere o pacote estático com `npm run build:cpanel`; o resultado fica em `dist-cpanel/`. Essa hospedagem não precisa executar Node.js.

O schema autorizado para o MySQL externo está em `deploy/schema.sql`. Configure credenciais somente no servidor, fora de todas as pastas públicas, seguindo o guia. Dados privados e edição exigem conexão; o PWA mantém apenas o shell público em cache.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
