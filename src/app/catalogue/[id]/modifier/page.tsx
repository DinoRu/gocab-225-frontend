"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { ErrorBox, Loading, useToast } from "@/components/ui";
import { CatalogueForm } from "@/components/catalogue/CatalogueForm";

export default function EditCatalogueItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const item = useAsync(() => api.getCatalogueItem(id), [id]);

  return (
    <>
      <div className="page-head">
        <div>
          <div style={{ marginBottom: 4 }}>
            <Link href={`/catalogue/${id}`} className="btn-link" style={{ paddingLeft: 0 }}>
              ← Retour à la fiche
            </Link>
          </div>
          <h1>Modifier {item.data ? <span className="mono">{item.data.reference}</span> : "la fiche"}</h1>
          {item.data && <div className="sub">{item.data.designation}</div>}
        </div>
      </div>

      {item.error && <ErrorBox message={item.error} />}
      {item.loading && !item.data && <Loading />}

      {item.data && (
        <CatalogueForm
          key={item.data.id}
          item={item.data}
          onCancel={() => router.push(`/catalogue/${id}`)}
          onSaved={() => {
            toast.push("Fiche enregistrée.", "success");
            router.push(`/catalogue/${id}`);
          }}
        />
      )}
    </>
  );
}
