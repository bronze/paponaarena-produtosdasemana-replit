import type { Connect, Plugin, ResolvedConfig } from "vite";
import fs from "fs/promises";
import path from "path";

type Site = typeof import("./site/index");

/** Entrada do gerador do site, carregada pelo Vite no dev (recarrega quando dados ou prerender mudam). */
const SITE_ENTRY = path.resolve(import.meta.dirname, "site/index.ts");

/** Arquivos de texto gerados a partir dos dados, servidos no dev e gravados no build. */
const TEXT_FILES: Record<string, { type: string; build: (site: Site) => string }> = {
  "/sitemap.xml": { type: "application/xml; charset=utf-8", build: (site) => site.buildSitemap() },
  "/llms.txt": { type: "text/plain; charset=utf-8", build: (site) => site.buildLlmsTxt() },
  "/llms-full.txt": { type: "text/plain; charset=utf-8", build: (site) => site.buildLlmsFullTxt() },
};

/** Pedido de página (navegação do navegador), e não de um arquivo (/src/main.tsx, /favicon.png, /@vite/client). */
function isPageRequest(req: Connect.IncomingMessage, pathname: string): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (!req.headers.accept?.includes("text/html")) return false;
  if (pathname.startsWith("/@") || pathname.startsWith("/__")) return false;
  return !path.posix.basename(pathname).includes(".");
}

/**
 * Prerender do site, sem servidor próprio:
 *
 * - Dev: cada página sai com head e conteúdo prerenderizados (o mesmo HTML que vai pro ar),
 *   com status 404 de verdade nas rotas desconhecidas; /sitemap.xml e /llms*.txt são gerados na hora.
 * - Build: grava em dist/public um HTML por rota (/produtos/x → produtos/x.html), o 404.html,
 *   o sitemap.xml e os llms*.txt. Qualquer hospedagem estática serve o resultado.
 * - Preview: rotas desconhecidas recebem o 404.html com status 404, como na Vercel.
 */
export function prerenderSite(): Plugin {
  let config: ResolvedConfig;

  return {
    name: "prerender-site",
    configResolved(resolved) {
      config = resolved;
    },

    configureServer(server) {
      const load = () => server.ssrLoadModule(SITE_ENTRY) as Promise<Site>;

      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? "/";
        const pathname = url.split("?")[0];
        try {
          const text = TEXT_FILES[pathname];
          if (text && (req.method === "GET" || req.method === "HEAD")) {
            const site = await load();
            res.setHeader("Content-Type", text.type);
            res.end(text.build(site));
            return;
          }
          if (!isPageRequest(req, pathname)) return next();

          const site = await load();
          // lido a cada pedido: mudanças no index.html valem sem reiniciar
          const template = await fs.readFile(path.join(config.root, "index.html"), "utf-8");
          const html = site.prerender(await server.transformIndexHtml(url, template), pathname);
          res.statusCode = site.isKnownRoute(pathname) ? 200 : 404;
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(html);
        } catch (err) {
          server.ssrFixStacktrace(err as Error);
          next(err);
        }
      });
    },

    async writeBundle() {
      if (config.command !== "build") return;
      const site: Site = await import("./site/index.ts");
      const outDir = path.resolve(config.root, config.build.outDir);
      const template = await fs.readFile(path.join(outDir, "index.html"), "utf-8");

      const write = async (file: string, content: string) => {
        const target = path.join(outDir, file);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, content);
      };

      const routes = site.knownRoutes();
      for (const route of routes) {
        await write(site.routeFile(route), site.prerender(template, route));
      }
      await write("404.html", site.prerender(template, site.NOT_FOUND_ROUTE));
      for (const [file, text] of Object.entries(TEXT_FILES)) {
        await write(file.slice(1), text.build(site));
      }

      config.logger.info(`prerender: ${routes.length} páginas + 404.html, sitemap.xml e llms*.txt`);
    },

    configurePreviewServer(server) {
      const notFound = path.resolve(config.root, config.build.outDir, "404.html");
      // depois dos arquivos estáticos: só chega aqui o que não existe em dist/public
      return () => {
        server.middlewares.use(async (req, res, next) => {
          const pathname = (req.url ?? "/").split("?")[0];
          if (!isPageRequest(req, pathname)) return next();
          res.statusCode = 404;
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(await fs.readFile(notFound));
        });
      };
    },
  };
}
