# Guarda-Fontes

Repositório pessoal e gerenciador de tipografia para designers e desenvolvedores, com catálogo multi-fundições sempre atualizado, ativação/desativação nos softwares de design e coleções organizadas por tipo de projeto.

## Recursos

- **Ativação nos Softwares de Design (Estilo FontBase / Adobe Fonts)**: clique em **Ativar** em qualquer fonte para ligá-la no **Figma Desktop, Photoshop, Illustrator, InDesign, Affinity, Canva Desktop** e outros apps do sistema — e clique novamente para **Desativar** quando terminar o projeto.
- **Sincronizador Desktop leve (`/api/bridge/script`)**: script Node.js sem dependências externas (`guarda-fontes-sync.mjs`) que sincroniza sua conta em tempo real e gerencia uma pasta isolada `Guarda-Fontes` nas fontes do macOS, Windows ou Linux.
- **Catálogo Multi-Fundições (+2.400 famílias)**: reúne **Google Fonts**, **Fontshare (Indian Type Foundry — Satoshi, Clash Display, Cabinet Grotesk, Boska, Zodiak, Switzer...)** e **Fundições Indie (Fontsource)**, além de permitir cadastrar fontes customizadas.
- **Curadoria por Tipo de Projeto**: roteiros prontos com prévia editorial ao vivo para *Cafeteria & Padaria Artesanal*, *Alta Gastronomia*, *Moda & Editorial*, *Tech & SaaS*, *Beleza & Skincare*, *Arquitetura*, *Saúde & Bem-Estar*, *Cultura Urbana*, *Educação* e *Jurídico/Finanças*, com 1 clique para salvar como coleção ou ativar o kit inteiro.
- **Coleções, Combinador & Exportação**: agrupe fontes por cliente/projeto, defina papéis (`Títulos`, `Corpo`, `Destaque`, `Código`), teste combinações ao vivo, baixe arquivos `.ttf` ou copie snippets prontos (`CSS @import`, `HTML <link>`, `Next.js`, `Tailwind`).
- **Radar de Atualizações**: acompanhe lançamentos recentes e receba alertas quando uma fonte do seu acervo receber atualizações no catálogo oficial.

## Configuração local

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie `.env.example` para `.env.local` e preencha `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Inicie o servidor:
   ```bash
   npm run dev
   ```
