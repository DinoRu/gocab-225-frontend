import { VideoFeed } from "@/components/shop/VideoFeed";

/** Lien partagé (WhatsApp…) ou vidéo choisie sur l'accueil : elle passe en premier, le fil suit. */
export default function VideoPage({ params }: { params: { id: string } }) {
  return <VideoFeed firstId={params.id} />;
}
