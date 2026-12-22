"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui";
import { CatalogueForm } from "@/components/catalogue/CatalogueForm";

export default function NewCatalogueItemPage() {
  const router = useRouter();
  const toast = useToast();

  return (
    <>
      <div className="page-head">
        <div>
          <div style={{ marginBottom: 4 }}>
            <Link href="/catalogue" className="btn-link" style={{ paddingLeft: 0 }}>
              ← Fiches pièces
            </Link>
          </div>
          <h1>Nouvelle fiche</h1>
          <div className="sub">Les photos s&apos;ajoutent depuis la fiche, une fois créée.</div>
        </div>
      </div>

      <CatalogueForm
        item={null}
        onCancel={() => router.push("/catalogue")}
        onSaved={(saved) => {
          toast.push(`Fiche ${saved.reference} créée. Ajoutez-lui des photos.`, "success");
          router.replace(`/catalogue/${saved.id}`);
        }}
      />
    </>
  );
}
