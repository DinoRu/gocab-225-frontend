"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export const MESSAGES_READ_EVENT = "gocab:messages-read";
const POLL_MS = 30000;

/** Nombre de messages non lus (client : réponses du vendeur ; admin : messages des clients).
 *  Rafraîchi toutes les 30 s (onglet visible) et après la lecture d'un fil. */
export function useUnreadMessages(): number {
  const { user, isAdmin, isClient } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user || !(isAdmin || isClient)) {
      setCount(0);
      return;
    }
    let alive = true;
    const fetchIt = () =>
      (isClient ? api.myUnreadMessages() : api.adminUnreadMessages())
        .then((r) => alive && setCount(r.unread))
        .catch(() => {});
    fetchIt();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") fetchIt();
    }, POLL_MS);
    window.addEventListener(MESSAGES_READ_EVENT, fetchIt);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener(MESSAGES_READ_EVENT, fetchIt);
    };
  }, [user, isAdmin, isClient]);

  return count;
}

export function notifyMessagesRead() {
  window.dispatchEvent(new Event(MESSAGES_READ_EVENT));
}
