import { useLayoutEffect } from "react";
import { useLocation } from "wouter";

/**
 * Marca as navegações que vêm do voltar/avançar do navegador (popstate).
 * O listener é registrado no carregamento do módulo, antes do wouter assinar o
 * popstate: assim a marca já está ligada quando o wouter re-renderiza com a nova rota.
 * Se fosse registrado num useEffect, rodaria depois do wouter, a marca ficaria
 * "sobrando" e a próxima navegação normal (clique) deixaria de voltar ao topo.
 * O setTimeout desliga a marca mesmo se o popstate não trocar de rota (ex.: só hash).
 */
let fromHistory = false;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    fromHistory = true;
    setTimeout(() => {
      fromHistory = false;
    });
  });
}

/**
 * Volta ao topo a cada troca de página. O wouter não faz isso sozinho, então a página
 * nova abria na mesma altura em que a anterior estava rolada.
 * Voltar/avançar fica de fora: o navegador restaura a posição anterior sozinho.
 */
export function ScrollToTop() {
  const [location] = useLocation();

  useLayoutEffect(() => {
    if (fromHistory) {
      fromHistory = false;
      return;
    }
    window.scrollTo(0, 0);
  }, [location]);

  return null;
}
