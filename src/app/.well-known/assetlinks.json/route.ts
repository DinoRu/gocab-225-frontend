import { androidAssetLinks, WELL_KNOWN_HEADERS } from "@/lib/appLinks";

// Lu à chaque requête : les identifiants se changent dans l'environnement, sans rebuild.
export const dynamic = "force-dynamic";

/** Android App Links : déclare l'application autorisée à ouvrir les liens de ce site. */
export function GET() {
  return new Response(JSON.stringify(androidAssetLinks(), null, 2), { headers: WELL_KNOWN_HEADERS });
}
