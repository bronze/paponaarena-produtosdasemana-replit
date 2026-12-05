# Migração: Replit → Vercel (radar.carlosbronze.com)

Objetivo: publicar o site como arquivos estáticos na Vercel, em `https://radar.carlosbronze.com`, sem perder SEO nem links já compartilhados, e depois tirar o que sobrou do Replit.

Ponto de partida (conferido no código):
- Não há banco de dados. Postgres, `drizzle.config.ts`, `shared/schema.ts`, `server/storage.ts` e `db:push` são sobras do template.
- Tudo que o servidor Express entrega sai dos dados em `client/src/lib/data/`, então dá pra gerar no build: HTML de cada página, 404, `sitemap.xml`, `llms.txt` e `llms-full.txt`. Com isso o Express deixa de ser necessário, inclusive no dev (Fase 1).
- Única variável de ambiente: `VITE_POSTHOG_KEY` / `VITE_POSTHOG_HOST` (usadas no build).
- `replit.app` aparece em: `client/src/lib/seo.ts` (`SITE_URL`), `client/index.html`, `client/public/robots.txt`, `README.md`, `PRODUCT.md`, `seo-todo.md`, `geo-todo.md`.

---

## Fase 1 — Trocar o Express por Vite puro, com plugin de prerender (local, nada muda no ar)

O Express só existe pra montar o HTML de cada página na hora. Um plugin do Vite faz o mesmo no dev e grava os arquivos no build, com uma lógica só pros dois.

- [x] Tirar de `server/` o que não depende do Express e levar pra `script/site/`: `prerender.ts`, `llms.ts` e a parte do `seo.ts` com `isKnownRoute`, sitemap e `legacyRedirect` (este último vai ser usado no redirect da Fase 5).
- [x] Criar um plugin do Vite (`script/vite-prerender.ts`) que:
  - [x] **no dev**: responde aos pedidos de página com `client/index.html` + `transformIndexHtml` + `prerender()`, com status 404 de verdade pra rotas desconhecidas; serve `/sitemap.xml`, `/llms.txt` e `/llms-full.txt`. Carrega os módulos via `ssrLoadModule`, então mudar dados ou o prerender vale na próxima página, sem reiniciar.
  - [x] **no build**: grava em `dist/public/` um HTML por rota conhecida (`/` → `index.html`, `/produtos` → `produtos.html`, `/produtos/x` → `produtos/x.html` etc.; ~1.340 páginas: 6 listas + 112 episódios + 769 produtos, incluindo variações, + 421 pessoas + 28 categorias), o `404.html` (com `noindex`), `sitemap.xml`, `llms.txt` e `llms-full.txt`.
- [x] Scripts: `dev` → `vite`, `build` → checagens de dados + `vite build`, `preview` → `vite preview`. Sai o `start`.
- [x] Manter no build as checagens atuais (`checkData`, `checkPrerender`, `checkClientData`) e acrescentar uma: o número de HTMLs gerados bate com o número de rotas conhecidas.
- [x] Apagar o servidor: `server/index.ts`, `server/static.ts`, `server/vite.ts`, `server/routes.ts`, `server/storage.ts` e o esbuild do servidor no `script/build.ts` (`dist/index.cjs`).
- [x] Tirar as dependências que só o servidor usava: `express`, `compression` e os tipos correspondentes (`nanoid` não era dependência direta). `package-lock.json` e `pnpm-lock.yaml` atualizados.
- [x] Testar no dev (páginas, 404, sitemap, HTML prerenderizado no código-fonte) e no `vite preview` depois do build (os mesmos itens, mais o JSON de dados com hash).

Os redirects antigos em inglês (`/products/x` → `/produtos/x`) **não vão pro domínio novo**: esses endereços só existiram no `replit.app`. Eles ficam no redirect da Fase 5.

Depois da Fase 1, o deploy do Replit (`node ./dist/index.cjs`) não funciona mais: **não publicar no Replit** até a Fase 5.

## Fase 2 — Configuração da Vercel no repo

- [x] Um gerenciador de pacotes só: **pnpm** (`pnpm-lock.yaml`, `packageManager` no `package.json`); `package-lock.json` apagado e no `.gitignore`.
- [x] Conferir no primeiro deploy se a Vercel usa a versão do pnpm do `packageManager` (12.x): usou pnpm 12.4.2, sem Corepack.
- [x] `vercel.json` com `trailingSlash: false` também resolve `/produtos/x/`, que no `vite preview` cai no 404.
- [x] Criar `vercel.json`:
  - `buildCommand: pnpm build`, `outputDirectory: dist/public`
  - `cleanUrls: true` (serve `produtos/x.html` em `/produtos/x`)
  - `trailingSlash: false` (`/produtos/` → `/produtos`, igual hoje)
  - cabeçalho `Cache-Control: public, max-age=31536000, immutable` em `/assets/*` (os HTMLs ficam com o padrão da Vercel, que sempre confere se há versão nova)
  - `installCommand: pnpm install --frozen-lockfile`, `framework: null` e `Content-Type` com `charset=utf-8` nos `llms*.txt`
- [x] Trocar `SITE_URL` para `https://radar.carlosbronze.com` e atualizar `client/index.html` e `robots.txt`. O build falha se algum dos dois ainda citar `replit.app`.
- [x] `og-image.jpg` não mostra o endereço: não precisa regenerar.
- [x] **Não** publicar no Replit depois dessa troca: os canonicals passariam a apontar pro domínio novo antes de ele existir.

## Fase 3 — Projeto na Vercel (preview)

- [x] Importar o repo do GitHub na Vercel.
- [x] Cadastrar `VITE_POSTHOG_KEY` e `VITE_POSTHOG_HOST` (production e preview).
- [ ] Conferir o primeiro deploy (production em `paponaarena-radar.vercel.app`, já que o Git foi conectado direto):
  - [x] home, uma página de cada tipo, 404 com status 404 de verdade
  - [x] `/sitemap.xml`, `/llms.txt`, `/robots.txt`
  - [x] HTML sem JavaScript (ver código-fonte) já traz título, canonical e conteúdo
  - [ ] eventos chegando no PostHog

## Fase 4 — Domínio

- [x] Adicionar `radar.carlosbronze.com` no projeto da Vercel.
- [x] No DNS do carlosbronze.com: `CNAME radar → cname.vercel-dns.com` (usar o valor que a Vercel mostrar).
- [x] Esperar o HTTPS ficar ativo e repetir os testes da Fase 3 no domínio final.
- [x] `CNAME radar → 9e0dd9166fffca34.vercel-dns-017.com` criado no DNS da Vercel. Antes o `radar` funcionava pelo curinga `*`, mas o registro de verificação do Bing (`621f….radar`, CNAME pra `verify.bing.com`) faz o curinga deixar de valer pro `radar`. Não apagar o CNAME do `radar`.

## Fase 5 — Virada (sem redirect do replit.app)

**Decisão (2026-12-05):** não vai ter redirect no Replit, porque não dá mais pra publicar nada lá. Consequências aceitas:
- Os links antigos pro `replit.app` continuam mostrando a versão antiga enquanto o deploy de lá existir; quando ele sair do ar, quebram.
- A "Mudança de endereço" do Search Console exige 301 no domínio antigo, então não dá pra usar. O domínio novo começa a ser indexado do zero.
- Os caminhos antigos em inglês (`/products/x`) não são atendidos no domínio novo (só existiram no `replit.app`).

- [ ] Google Search Console: adicionar `radar.carlosbronze.com` (verificação por DNS cobre o subdomínio) e enviar o `sitemap.xml`.
- [ ] Bing Webmaster Tools: mesmo processo (dá pra importar do Search Console).
- [ ] PostHog: incluir o domínio novo nas URLs autorizadas, se houver filtro por domínio, e conferir se os eventos chegam com `$host = radar.carlosbronze.com`.
- [ ] Atualizar o link do site onde ele estiver divulgado (LinkedIn, descrição do podcast etc.).
- [ ] Desligar o deploy do Replit quando o domínio novo estiver indexado (ou antes, se preferir não deixar a versão antiga no ar).

## Fase 6 — Limpeza

- [x] Remover `.replit`. Levar o que ainda é útil do `replit.md` pro `README.md` e apagar o arquivo.
- [x] Remover os 3 plugins `@replit/vite-plugin-*` do `package.json` e do `vite.config.ts`.
- [x] Remover as sobras de banco e login: `drizzle.config.ts`, `shared/schema.ts` (e o alias `@shared`, se nada mais usar), script `db:push` e dependências (`drizzle-*`, `pg`, `connect-pg-simple`, `passport*`, `express-session`, `memorystore`). Também saíram `ws`, `bufferutil` e `esbuild`, sobras do servidor Express, e o `name` do `package.json` virou `paponaarena-radar`.
- [x] Apagar a pasta `server/` se tiver ficado vazia depois da Fase 1.
- [x] Remover `legacyRedirect` de `script/site/routes.ts` (e o export em `script/site/index.ts`): só servia pro redirect do Replit, que não vai existir.
- [x] Decidir sobre o texto "Este site foi feito com Replit.": trocado por "Feito com Claude Code e hospedado na Vercel" na sidebar, em `/sobre` (app e HTML prerenderizado), na description de `/sobre` e no README. O evento `replit_link_clicked` virou `built_with_link_clicked` (`tool`: `claude-code` ou `vercel`).
- [x] Atualizar o endereço em `README.md`, `PRODUCT.md`, `seo-todo.md`, `geo-todo.md`.
- [x] Renomear o repo no GitHub pra `paponaarena-radar` (`gh repo rename paponaarena-radar`) e atualizar o `origin` local.
- [x] Copiar a memória do Claude Code de `~/.claude/projects/-home-bronze-coding-paponaarena-produtosdasemana-replit/` pra `~/.claude/projects/-home-bronze-coding-paponaarena-radar/`.
- [x] Renomear a pasta pra `~/coding/paponaarena-radar`, com o Claude Code fechado, e abrir de novo a partir da pasta nova.

---

## Decisões em aberto

- Quando desligar o deploy antigo no Replit.
