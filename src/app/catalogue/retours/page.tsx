"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import type { OrderReturn } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Pagination } from "@/components/ui";
import { ReturnAdminActions, ReturnCard } from "@/components/shop/Returns";

const LIMIT = 20;
type Filter = "open" | "requested" | "approved" | "received" | "resolved" | "rejected";
const TABS: [Filter, string][] = [
  ["open", "En cours"],
  ["requested", "À examiner"],
  ["approved", "Acceptés"],
  ["received", "Reçus"],
  ["resolved", "Clôturés"],
  ["rejected", "Refusés"],
];

/** Retours clients : garantie de compatibilité, pièces défectueuses, erreurs de préparation. */
export default function ReturnsAdminPage() {
  const [filter, setFilter] = useState<Filter>("open");
  const [page, setPage] = useState(1);
  const list = useAsync(
    () =>
      api.adminReturns({
        status: filter === "open" ? undefined : filter,
        open_only: filter === "open" || undefined,
        page,
        limit: LIMIT,
      }),
    [filter, page],
  );
  const [patched, setPatched] = useState<Record<string, OrderReturn>>({});
  const counts = list.data?.counts;
  const items = (list.data?.items ?? []).map((r) => patched[r.id] ?? r);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Retours</h1>
          <div className="sub">
            Demandes de retour des clients. La garantie de compatibilité couvre toute pièce annoncée compatible qui ne
            correspond pas au véhicule du client.
          </div>
        </div>
      </div>

      <div className="cr-filters">
        {TABS.map(([v, label]) => {
          const n =
            counts && (v === "open" ? counts.requested + counts.approved + counts.received : counts[v]);
          return (
            <button
              key={v}
              className={"cr-filter" + (filter === v ? " active" : "")}
              onClick={() => {
                setFilter(v);
                setPage(1);
              }}
            >
              {label}
              {n ? ` (${n})` : ""}
            </button>
          );
        })}
      </div>

      {list.error && <ErrorBox message={list.error} />}
      {list.loading && !list.data ? (
        <Loading />
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState message="Aucun retour" hint="Les clients demandent un retour depuis la page de leur commande livrée." />
        </div>
      ) : (
        <div>
          {items.map((r) => (
            <ReturnCard
              key={r.id}
              r={r}
              admin
              actions={
                <ReturnAdminActions
                  r={r}
                  onChanged={(x) => {
                    setPatched({ ...patched, [x.id]: x });
                    list.reload();
                  }}
                />
              }
            />
          ))}
        </div>
      )}
      {list.data && list.data.total > LIMIT && (
        <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} limit={LIMIT} onPage={setPage} />
      )}
    </>
  );
}
