import { redirect } from "next/navigation";
import { VideoFeed } from "@/components/shop/VideoFeed";
import { FEATURES } from "@/lib/features";

/** Fil de vidéos : même adresse que dans l'application. */
export default function VideosPage() {
  if (!FEATURES.videos) redirect("/boutique"); // masqué : un lien partagé avant ouvre la boutique
  return <VideoFeed />;
}
