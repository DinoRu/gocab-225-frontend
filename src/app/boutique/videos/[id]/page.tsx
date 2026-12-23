import { redirect } from "next/navigation";
import { VideoFeed } from "@/components/shop/VideoFeed";
import { FEATURES } from "@/lib/features";

/** Lien partagé (WhatsApp…) ou vidéo choisie sur l'accueil : elle passe en premier, le fil suit. */
export default function VideoPage({ params }: { params: { id: string } }) {
  if (!FEATURES.videos) redirect("/boutique"); // masqué : un lien partagé avant ouvre la boutique
  return <VideoFeed firstId={params.id} />;
}
