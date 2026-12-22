import { appleAppSiteAssociation, WELL_KNOWN_HEADERS } from "@/lib/appLinks";

export const dynamic = "force-dynamic";

/** iOS Universal Links (servi en JSON, sans extension ni redirection, comme l'exige Apple). */
export function GET() {
  return new Response(JSON.stringify(appleAppSiteAssociation(), null, 2), { headers: WELL_KNOWN_HEADERS });
}
