/**
 * Page de la boutique où revenir après la connexion ou l'inscription : lien partagé, panier d'un
 * visiteur, pièce sur laquelle il voulait poser une question…
 */
const KEY = "gocab_return_to";
const SHOP_PAGE = /^\/boutique(\/[\w-]+)*(\?[^#]*)?$/;

export function rememberReturn(path = window.location.pathname + window.location.search) {
  if (SHOP_PAGE.test(path)) sessionStorage.setItem(KEY, path);
}

export function takeReturn(): string | null {
  const path = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  return path && SHOP_PAGE.test(path) ? path : null;
}
