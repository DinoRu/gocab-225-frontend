"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { ErrorBox, Loading } from "@/components/ui";
import { StatusViewer } from "@/components/shop/StatusViewer";

/** Lien partagé (WhatsApp…) vers un statut : même adresse que dans l'application. */
export default function SharedStatusPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const list = useAsync(() => api.shopStatuses(), []);

  if (list.error) return <ErrorBox message={list.error} />;
  if (!list.data) return <Loading />;
  if (!list.data.some((s) => s.id === id)) {
    return (
      <div className="card stv-gone">
        Ce statut n&apos;est plus disponible.
        <div>
          <Link href="/boutique" className="btn btn-primary">
            Voir la boutique
          </Link>
        </div>
      </div>
    );
  }
  return <StatusViewer statuses={list.data} startId={id} onClose={() => router.replace("/boutique")} />;
}
