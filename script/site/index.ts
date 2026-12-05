/**
 * Tudo que o site gera a partir dos dados: HTML prerenderizado de cada rota, sitemap e llms.txt.
 * Usado pelo plugin script/vite-prerender.ts (no dev e no build) e pelas checagens do build.
 * O data-static vem primeiro: carrega os dados em data-utils antes de qualquer outro módulo usá-lo.
 */
import "../../client/src/lib/data-static.ts";

export { prerender } from "./prerender.ts";
export { buildSitemap, isKnownRoute, knownRoutes } from "./routes.ts";
export { buildLlmsFullTxt, buildLlmsTxt } from "./llms.ts";

/** Rota usada para gerar o 404.html (qualquer rota desconhecida serve). */
export const NOT_FOUND_ROUTE = "/404";

/** Arquivo em dist/public para cada rota: "/" → index.html, "/produtos/x" → produtos/x.html. */
export function routeFile(route: string): string {
  return route === "/" ? "index.html" : `${decodeURIComponent(route.slice(1))}.html`;
}
