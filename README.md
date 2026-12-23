# Guarda-Fontes

Repositório pessoal de tipografia e coleções de fontes para uso em projetos digitais, com catálogo sincronizado em tempo real e persistência na nuvem via Supabase.

## Recursos

- **Catálogo sempre atualizado**: conectado aos metadados públicos do Google Fonts (`1.960+` famílias), com filtros por categoria, fontes variáveis, busca por nome/designer e ordenação por popularidade, tendência, lançamentos e atualizações recentes.
- **Testador tipográfico ao vivo**: personalize frases de teste, tamanho, peso, espaçamento entre letras, altura de linha, eixos variáveis e alternância entre fundo claro e escuro.
- **Acervo pessoal na nuvem**: guarde fontes do catálogo ou cadastre fontes customizadas (Fontshare, fundições próprias ou URLs CSS), com favoritos, tags, anotações de uso e backup em JSON.
- **Coleções por projeto & Combinador de Fontes**: agrupe tipografias por projeto, atribua papéis (`Títulos`, `Corpo`, `Destaque`, `Código`), teste combinações ao vivo e exporte o kit completo em CSS.
- **Radar de Atualizações**: acompanhe novos lançamentos e detecte automaticamente quando fontes guardadas no seu acervo recebem novos pesos ou atualizações.
- **Código pronto para projetos**: copie snippets para `CSS @import`, `HTML <link>`, `Next.js (next/font/google)` e `Tailwind CSS`.

## Configuração local

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie `.env.example` para `.env.local` e preencha `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
