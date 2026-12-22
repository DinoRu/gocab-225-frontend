"use client";

import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Loading } from "@/components/ui";
import { Inbox } from "@/components/shop/Inbox";

export default function AdminMessagesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AdminMessages />
    </Suspense>
  );
}

function AdminMessages() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Messages clients</h1>
          <div className="sub">Questions des clients et discussions liées aux commandes boutique</div>
        </div>
      </div>
      <Inbox
        viewer="admin"
        listDeps={[debounced]}
        list={() =>
          api.listConversations({ search: debounced || undefined, limit: 100 })
        }
        load={(id) => api.getConversation(id)}
        reply={(id, body, itemId, replyTo) => api.replyConversation(id, body, itemId, null, replyTo)}
        sendPhoto={(id, file, caption, replyTo) => api.sendAdminPhoto(id, file, caption, null, replyTo)}
        orderHref={(id) => `/catalogue/commandes/${id}`}
        itemHref={(id) => `/catalogue/${id}`}
        toolbar={
          <div className="inbox-filters">
            <input
              className="input"
              type="search"
              placeholder="Rechercher un client, une commande…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      />
    </>
  );
}
