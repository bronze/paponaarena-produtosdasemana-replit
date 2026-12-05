import { build as viteBuild } from "vite";
import { rm, readFile, readdir } from "fs/promises";
import path from "path";
import { checkData, checkPrerender } from "./check-data";
import { mentions } from "../client/src/lib/data";
import { knownRoutes, routeFile } from "./site";
import { SITE_URL } from "../client/src/lib/seo";


async function buildAll() {
  const dataErrors = checkData();
  if (dataErrors.length) {
    throw new Error(`dados inválidos:\n- ${dataErrors.join("\n- ")}`);
  }
  const prerenderErrors = checkPrerender();
  if (prerenderErrors.length) {
    throw new Error(`prerender inválido:\n- ${prerenderErrors.slice(0, 20).join("\n- ")}`);
  }

  await rm("dist", { recursive: true, force: true });

  console.log("building site...");
  await viteBuild();

  await checkClientData();
  await checkPages();
}

/**
 * Os dados devem sair num JSON próprio (script/vite-radar-data.ts), fora do JavaScript.
 * Falha se o JSON não foi gerado ou se algum dado vazou para o código do navegador
 * (por exemplo, alguém importou client/src/lib/data ou data-static.ts no cliente).
 */
async function checkClientData() {
  const assetsDir = "dist/public/assets";
  const files = await readdir(assetsDir);
  const json = files.filter((f) => /^radar-data-[0-9a-f]+\.json$/.test(f));
  if (json.length !== 1) {
    throw new Error(`esperado 1 radar-data-*.json em ${assetsDir}, encontrado ${json.length}`);
  }
  const html = await readFile("dist/public/index.html", "utf-8");
  if (!html.includes(`/assets/${json[0]}`)) {
    throw new Error(`index.html não aponta para ${json[0]}`);
  }
  const sentinel = `"${mentions[mentions.length - 1].id}"`;
  for (const file of files.filter((f) => f.endsWith(".js"))) {
    const code = await readFile(path.join(assetsDir, file), "utf-8");
    if (code.includes(sentinel)) {
      throw new Error(`dados vazaram para o JavaScript do site (${file} contém ${sentinel})`);
    }
  }
}

/** Cada rota conhecida virou um HTML em dist/public (gerados pelo plugin script/vite-prerender.ts), e há um 404.html. */
async function checkPages() {
  const outDir = "dist/public";
  const files = new Set(
    (await readdir(outDir, { recursive: true }))
      .filter((f) => f.endsWith(".html"))
      .map((f) => f.split(path.sep).join("/")),
  );
  const routes = knownRoutes();
  const missing = routes.filter((route) => !files.has(routeFile(route)));
  if (missing.length) {
    throw new Error(`${missing.length} página(s) sem HTML em ${outDir}: ${missing.slice(0, 10).join(", ")}`);
  }
  if (!files.has("404.html")) throw new Error(`404.html ausente em ${outDir}`);
  for (const file of ["sitemap.xml", "llms.txt", "llms-full.txt"]) {
    await readFile(path.join(outDir, file)).catch(() => {
      throw new Error(`${file} ausente em ${outDir}`);
    });
  }
  // index.html e robots.txt têm o endereço do site escrito à mão: não podem sobrar links pro endereço antigo
  for (const file of ["index.html", "robots.txt"]) {
    const content = await readFile(path.join(outDir, file), "utf-8");
    if (content.includes("replit.app")) throw new Error(`${file} ainda aponta para replit.app, esperado ${SITE_URL}`);
    if (!content.includes(SITE_URL)) throw new Error(`${file} não cita ${SITE_URL}`);
  }
  console.log(`${routes.length} páginas + 404.html conferidas`);
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
