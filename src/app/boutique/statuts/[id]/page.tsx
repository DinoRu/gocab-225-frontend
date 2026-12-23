import { redirect } from "next/navigation";
import { SharedStatus } from "@/components/shop/SharedStatus";
import { FEATURES } from "@/lib/features";

/** Lien partagé (WhatsApp…) vers un statut : même adresse que dans l'application. */
export default function SharedStatusPage() {
  if (!FEATURES.statuses) redirect("/boutique"); // masqué : un lien partagé avant ouvre la boutique
  return <SharedStatus />;
}
