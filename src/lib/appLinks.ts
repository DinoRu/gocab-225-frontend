/**
 * Liens profonds de l'application mobile (Android App Links, iOS Universal Links).
 *
 * Un lien https://<site>/boutique/... ouvert sur un téléphone où l'application Kickas est
 * installée s'ouvre directement dans l'application, à l'écran correspondant. Le site doit pour
 * cela publier deux fichiers que Android et iOS vont lire :
 *   /.well-known/assetlinks.json               (Android)
 *   /.well-known/apple-app-site-association    (iOS)
 *
 * Les identifiants viennent des variables d'environnement du serveur (lues à chaque requête,
 * sans rebuild). Non renseignées : fichiers servis avec des listes vides (aucune application liée).
 */

const list = (v: string | undefined) =>
  (v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/** Écrans de la boutique que l'application sait ouvrir (mêmes chemins que `data.route` des notifications). */
export const APP_LINK_PATHS = [
  "/boutique",
  "/boutique/produits/*",
  "/boutique/statuts/*",
  "/boutique/videos",
  "/boutique/videos/*",
  "/boutique/commandes",
  "/boutique/commandes/*",
  "/boutique/messages",
  "/boutique/panier",
  "/boutique/points-retrait",
  "/boutique/compte",
  "/boutique/compte/*",
];

/**
 * Restent sur le site : retour de paiement (le navigateur qui a lancé le paiement doit le récupérer)
 * et tout l'espace d'administration (chemins hors /boutique).
 */
export const APP_LINK_EXCLUDED = ["/boutique/paiement/*"];

export function androidAssetLinks() {
  const pkg = process.env.ANDROID_PACKAGE_NAME?.trim();
  const fingerprints = list(process.env.ANDROID_SHA256_CERT_FINGERPRINTS).map((f) => f.toUpperCase());
  if (!pkg || fingerprints.length === 0) return [];
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: pkg, sha256_cert_fingerprints: fingerprints },
    },
  ];
}

export function appleAppSiteAssociation() {
  // Identifiants « TEAMID.bundle.id », ex. ABCDE12345.ci.kickas.app
  const appIDs = list(process.env.IOS_APP_IDS);
  const components = [
    ...APP_LINK_EXCLUDED.map((p) => ({ "/": p, exclude: true, comment: "Reste sur le site" })),
    ...APP_LINK_PATHS.map((p) => ({ "/": p })),
  ];
  return {
    applinks: { details: appIDs.length ? [{ appIDs, components }] : [] },
    // Partage des mots de passe enregistrés entre le site et l'application (trousseau iCloud).
    webcredentials: { apps: appIDs },
  };
}

/** En-têtes communs : JSON, cache court (Apple passe par son CDN, Android vérifie à l'installation). */
export const WELL_KNOWN_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "public, max-age=3600",
};
