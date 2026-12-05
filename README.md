# Papo na Arena Radar

Radar dos **produtos da semana** citados no podcast **Papo na Arena**: ranking dos mais mencionados, episódios, categorias e o que cada pessoa recomendou.

**Acesse:** https://radar.carlosbronze.com

Ouça o podcast: [Spotify](https://open.spotify.com/show/7lcBkPYn5HgEZjTkJhNUFJ) · [YouTube](https://www.youtube.com/@PaponaArena)

Este site é feito com [Claude Code](https://claude.com/claude-code) e hospedado na [Vercel](https://vercel.com). A primeira versão foi feita no [Replit](https://replit.com).

---

## O que dá para fazer no site

- **Dashboard:** números gerais, produtos mais citados, categorias, evolução de menções por episódio e último episódio.
- **Episódios:** lista por ano e página de cada episódio, com quem apresentou (hosts e cohosts), os produtos citados e links para YouTube e Spotify.
- **Produtos:** ranking com busca e ordenação; a página do produto mostra quem citou e em quais episódios.
- **Categorias:** produtos agrupados por tipo.
- **Pessoas:** hosts, convidados e quem enviou produtos, com tudo o que cada um recomendou.
- Visual inspirado na Product Arena, só com tema claro (paleta, tipografia e regras em [`DESIGN.md`](DESIGN.md)).

## Stack

| Camada | Tecnologias |
|---|---|
| Front-end | React 18, TypeScript, Vite, [wouter](https://github.com/molefrog/wouter) (rotas) |
| UI | Tailwind CSS, [shadcn/ui](https://ui.shadcn.com) (Radix UI), Recharts, Lucide |
| Build e hospedagem | Plugins do Vite que prerenderizam cada página, `sitemap.xml` e `llms.txt`; site estático na [Vercel](https://vercel.com) |
| Analytics | [PostHog](https://posthog.com) (opcional) |

Os dados do podcast ficam **no próprio código** (`client/src/lib/data/`). Não há banco de dados nem API para o conteúdo.

No build, esses dados viram um JSON separado do JavaScript (`assets/radar-data-[hash].json`, gerado por `script/vite-radar-data.ts`). O HTML aponta para o JSON atual, e o navegador baixa o JSON antes de renderizar. Assim código e dados têm caches independentes: um episódio novo não obriga a baixar o código de novo, e vice-versa. No build e nos scripts, `client/src/lib/data-static.ts` carrega os dados direto dos arquivos.

## Rodando localmente

Requisitos: **Node.js 22 ou superior** e **pnpm** (a versão está no campo `packageManager` do `package.json`; com o Corepack ligado, ela é instalada sozinha).

```bash
git clone https://github.com/bronze/paponaarena-radar.git
cd paponaarena-radar
pnpm install
pnpm dev
```

O app abre em http://localhost:5000.

### Variáveis de ambiente (opcionais)

Crie um arquivo `.env` na raiz para ativar o PostHog:

```
VITE_POSTHOG_KEY=...
VITE_POSTHOG_HOST=...
```

Sem elas, o app funciona normalmente e o PostHog simplesmente não é iniciado. O `.env` está no `.gitignore`.

### Scripts

| Comando | O que faz |
|---|---|
| `pnpm dev` | Servidor de desenvolvimento do Vite (porta 5000), com as páginas já prerenderizadas |
| `pnpm build` | Valida os dados e gera o site estático em `dist/public/` (um HTML por página) |
| `pnpm preview` | Serve o `dist/public/` gerado, como vai ficar no ar |
| `pnpm check` | Checagem de tipos (`tsc`) |
| `pnpm check:data` | Valida a consistência dos dados (ids, menções, hosts/cohosts) |

## Estrutura do projeto

```
client/
  index.html          # metadados padrão do site
  public/             # robots.txt, imagens e arquivos estáticos
  src/
    pages/            # dashboard, episódios, produtos, categorias, pessoas, sobre
    components/       # UI (shadcn/ui), sidebar, SEO por rota
    lib/
      data/           # TODOS os dados, um arquivo por tipo:
                      #   episodes.ts, products.ts, people.ts, mentions.ts
      data-utils.ts   # agregações e rankings (recebe os dados via initData)
      data-static.ts  # carrega os dados no Node (build e scripts); nunca no navegador
      seo.ts          # title, description, canonical e JSON-LD por rota
script/
  build.ts            # checagens + build do Vite + conferência das páginas geradas
  check-data.ts       # validação dos dados
  vite-prerender.ts   # plugin do Vite: prerender no dev e HTML de cada página no build
  vite-radar-data.ts  # plugin do Vite: dados num JSON separado do JavaScript
  site/
    routes.ts         # rotas que existem (404 real) e sitemap.xml
    prerender.ts      # injeta head e conteúdo de cada rota no HTML
    llms.ts           # llms.txt e llms-full.txt
attached_assets/      # avatares e áudios usados nas páginas de pessoa
```

Atalhos de import: `@/` aponta para `client/src/` e `@assets/` para `attached_assets/`.

## Modelo de dados

Tudo vive em `client/src/lib/data/`, uma lista por arquivo (`episodes.ts`, `products.ts`, `people.ts`, `mentions.ts`), reexportadas por `index.ts`:

| Entidade | Campos principais |
|---|---|
| `Episode` | `id`, `title`, `date`, `description`, `hosts`, `cohosts?`, `youtubeLink?`, `spotifyLink?` |
| `Product` | `id`, `name`, `category`, `url?`, `parentId?`, `alsoCredits?` |
| `Person` | `id`, `name`, `linkedinUrl?` |
| `Mention` | `id`, `episodeId`, `personId`, `productId`, `context?` |

**Papéis nos episódios**

- `hosts`: quem apresenta o episódio (normalmente Arthur e Aíquis, mas é preenchido a cada episódio, sem padrão implícito).
- `cohosts`: convidados que participam ao vivo, no palco ou em call.
- Quem apenas envia o produto por rede social ou comentário **não** entra em `hosts` nem em `cohosts`: aparece só nas menções, como "Comunidade".

**Regras de contagem** (em `data-utils.ts`)

- Produto com `parentId` é uma variação: as menções contam para o produto pai, e a variação não aparece nos rankings.
- Produto com `alsoCredits` é um combo: uma menção credita todos os produtos listados.
- Rankings e totais de categoria consideram só produtos "raiz".

## Como adicionar um episódio

1. Em `client/src/lib/data/episodes.ts`, adicione o episódio ao final de `episodes`, **com `hosts`** (e `cohosts`, se houver).
2. Cadastre em `people.ts` e `products.ts` quem ou o que ainda não existir (ids em kebab-case, sem acento).
3. Adicione as menções ao final de `mentions.ts`, com ids no formato `m{episodio}-{n}` (ex.: `m137-1`).
4. Valide:

   ```bash
   pnpm check && pnpm check:data
   ```

Quem usa o [Claude Code](https://claude.com/claude-code) pode automatizar as menções com o comando `/add-produtos`, definido em [`.claude/commands/add-produtos.md`](.claude/commands/add-produtos.md).

## SEO

O site é uma SPA, mas cada rota é gerada no build como um HTML pronto para buscadores e prévias de link:

- `<head>` por página (title, description, canonical, Open Graph, Twitter Card);
- dados estruturados JSON-LD (`WebSite`, `PodcastSeries`, `PodcastEpisode`, `BreadcrumbList`);
- `sitemap.xml` gerado a partir dos dados e `robots.txt`;
- rotas inexistentes devolvem status 404 de verdade.

O plano e o que já foi feito estão em [`seo-todo.md`](seo-todo.md).

## Deploy

O site é estático e fica na Vercel, em https://radar.carlosbronze.com. O repositório está conectado ao projeto: cada push no `main` gera um deploy de produção, e outras branches geram previews. A configuração está em [`vercel.json`](vercel.json) (`pnpm build`, saída em `dist/public/`, URLs sem `.html` e sem barra no final, cache longo em `/assets/`). A migração do Replit para a Vercel está registrada em [`vercel-todo.md`](vercel-todo.md).

A única configuração na Vercel são as variáveis `VITE_POSTHOG_KEY` e `VITE_POSTHOG_HOST` (production e preview). O DNS do `carlosbronze.com` também fica na Vercel; o `radar` precisa do seu próprio CNAME (ver a Fase 4 do `vercel-todo.md`).

O gerenciador de pacotes oficial é o **pnpm** (`pnpm-lock.yaml`); não use `npm install`.

## Documentação extra

- [`posthog-setup-report.md`](posthog-setup-report.md): eventos de analytics instrumentados.

## Contribuindo

Sugestões e correções são bem-vindas. Se encontrou uma menção errada, um produto faltando ou uma pessoa duplicada, abra uma *issue* ou um *pull request* alterando os arquivos em `client/src/lib/data/`. Rode `pnpm check && pnpm check:data` antes de enviar.

## Licença

MIT, conforme o campo `license` do `package.json`.
