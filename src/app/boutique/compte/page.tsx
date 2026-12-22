"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, apiAssetUrl } from "@/lib/api";
import { formatDate, formatFCFA } from "@/lib/format";
import { vehicleLabel, vehicleShopHref, vehicleShopLabel } from "@/lib/account";
import type { ClientAddress, ShopOrder } from "@/lib/types";
import { Loading } from "@/components/ui";
import { OrderStatusBadge } from "@/components/shop/OrderParts";
import { useProfile } from "@/components/account/ProfileContext";
import { useMyVehicles } from "@/components/account/useMyVehicles";
import { AccIcon } from "@/components/account/AccIcon";

export default function AccountDashboard() {
  const { profile } = useProfile();
  const { vehicles } = useMyVehicles();
  const [orders, setOrders] = useState<ShopOrder[] | null>(null);
  const [addresses, setAddresses] = useState<ClientAddress[] | null>(null);

  useEffect(() => {
    api.myOrders({ limit: 4 }).then((p) => setOrders(p.items)).catch(() => setOrders([]));
    api.myAddresses().then(setAddresses).catch(() => setAddresses([]));
  }, []);

  if (!profile) return <Loading />;
  const s = profile.stats;
  const first = (profile.full_name || profile.client.contact_name || profile.client.name).split(" ")[0];
  const mainVehicle = vehicles?.find((v) => v.is_default) ?? vehicles?.[0];
  const mainAddress = addresses?.find((a) => a.is_default) ?? addresses?.[0];

  // Profil complété : ce qui aide le vendeur à bien servir le client.
  const steps = [
    { done: !!profile.client.phone, label: "Téléphone", href: "/boutique/compte/informations" },
    { done: !!profile.client.email, label: "E-mail", href: "/boutique/compte/informations" },
    { done: s.vehicles > 0, label: "Un véhicule dans votre garage", href: "/boutique/compte/garage" },
    { done: s.addresses > 0, label: "Une adresse de livraison", href: "/boutique/compte/adresses" },
  ];
  const pct = Math.round((steps.filter((x) => x.done).length / steps.length) * 100);
  const inProgress = orders?.find((o) => ["pending", "confirmed", "shipped", "ready"].includes(o.status));

  return (
    <>
      <div className="accx-hello">
        <h1>Bonjour {first} 👋</h1>
        <p>Votre espace pour suivre vos commandes, gérer vos véhicules et vos adresses.</p>
      </div>

      {inProgress ? (
        <OrderTracker order={inProgress} />
      ) : (
        <div className="accx-cta card">
          <div>
            <strong>
              {mainVehicle && !mainVehicle.is_custom
                ? `Entretien de votre ${vehicleLabel(mainVehicle)}`
                : "Trouvez la bonne pièce"}
            </strong>
            <span>
              {mainVehicle && !mainVehicle.is_custom
                ? "Filtres, freinage, huiles : voyez uniquement les pièces compatibles avec votre véhicule."
                : "Choisissez votre véhicule ou cherchez une référence d'origine."}
            </span>
          </div>
          <Link href={mainVehicle ? vehicleShopHref(mainVehicle) : "/boutique"} className="accx-btn-orange">
            {mainVehicle ? vehicleShopLabel(mainVehicle) : "Parcourir le catalogue"} →
          </Link>
        </div>
      )}

      <div className="acc-cols">
        <section className="card acc-card acc-wide">
          <div className="acc-card-head">
            <h2>Commandes récentes</h2>
            <Link href="/boutique/commandes" className="btn-link">Tout voir</Link>
          </div>
          {!orders ? (
            <Loading />
          ) : orders.length === 0 ? (
            <div className="acc-empty">
              Vous n&apos;avez pas encore passé de commande.{" "}
              <Link href="/boutique" className="btn-link" style={{ padding: 0 }}>Découvrir le catalogue</Link>
            </div>
          ) : (
            <ul className="acc-orders">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/boutique/commandes/${o.id}`} className="acc-order">
                    <span className="acc-order-main">
                      <span className="mono acc-order-num">{o.order_number}</span>
                      <span className="muted">
                        {formatDate(o.order_date)} · {o.lines.reduce((n, l) => n + l.quantity, 0)} article(s)
                      </span>
                    </span>
                    <OrderStatusBadge status={o.status} fulfillment={o.fulfillment} />
                    <span className="acc-order-total">{formatFCFA(o.total_ttc)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card acc-card">
          <div className="acc-card-head">
            <h2>Profil complété</h2>
            <span className="acc-pct">{pct} %</span>
          </div>
          <div className="acc-progress"><span style={{ width: `${pct}%` }} /></div>
          <ul className="acc-steps">
            {steps.map((st) => (
              <li key={st.label} className={st.done ? "done" : ""}>
                <span className="acc-step-dot">{st.done ? "✓" : ""}</span>
                {st.done ? st.label : <Link href={st.href}>{st.label}</Link>}
              </li>
            ))}
          </ul>
        </section>

        <section className="card acc-card accx-veh-card">
          <div className="acc-card-head">
            <h2>Mon véhicule</h2>
            <Link href="/boutique/compte/garage" className="btn-link">Gérer</Link>
          </div>
          {!vehicles ? (
            <Loading />
          ) : mainVehicle ? (
            <div className="acc-veh-mini">
              {mainVehicle.photos[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="acc-veh-thumb" src={apiAssetUrl(mainVehicle.photos[0].thumbnail_url)} alt="" />
              ) : (
                <span className="acc-veh-icon"><AccIcon name="car" /></span>
              )}
              <div>
                <div className="acc-veh-name">{vehicleLabel(mainVehicle)}</div>
                <div className="muted" style={{ fontSize: 12.5 }}>
                  {[mainVehicle.nickname, mainVehicle.engine, mainVehicle.plate].filter(Boolean).join(" · ") || "Véhicule principal"}
                </div>
                <Link href={vehicleShopHref(mainVehicle)} className="btn-link" style={{ padding: 0, fontSize: 13 }}>
                  {vehicleShopLabel(mainVehicle)} →
                </Link>
              </div>
            </div>
          ) : (
            <div className="acc-empty">
              Enregistrez votre véhicule pour trouver plus vite les pièces compatibles.{" "}
              <Link href="/boutique/compte/garage" className="btn-link" style={{ padding: 0 }}>Ajouter</Link>
            </div>
          )}
        </section>

        <section className="card acc-card">
          <div className="acc-card-head">
            <h2>Livraison</h2>
            <Link href="/boutique/compte/adresses" className="btn-link">Gérer</Link>
          </div>
          {!addresses ? (
            <Loading />
          ) : mainAddress ? (
            <div className="acc-addr-mini">
              <div className="acc-addr-label">{mainAddress.label}</div>
              <div>{mainAddress.recipient} · {mainAddress.phone}</div>
              <div className="muted">
                {mainAddress.area}, {mainAddress.city}
                {mainAddress.details && <> — {mainAddress.details}</>}
              </div>
            </div>
          ) : (
            <div className="acc-empty">
              Aucune adresse enregistrée.{" "}
              <Link href="/boutique/compte/adresses" className="btn-link" style={{ padding: 0 }}>Ajouter une adresse</Link>
            </div>
          )}
        </section>

        {profile.pro?.status !== "approved" && (
          <section className="card acc-card accx-pro-card">
            <span className="pro-chip">PRO</span>
            <div className="accx-pro-text">
              <h2>Garage, flotte VTC ou taxi ?</h2>
              <p>
                Avec un compte pro, le prix unitaire baisse selon les quantités commandées, appliqué automatiquement au
                panier.
              </p>
            </div>
            <Link href="/boutique/compte/pro" className="accx-btn-orange">
              {profile.pro?.status === "pending" ? "Suivre ma demande" : "Demander un compte pro"} →
            </Link>
          </section>
        )}
      </div>
    </>
  );
}

// Étapes de suivi d'une commande (livraison ou retrait).
function OrderTracker({ order }: { order: ShopOrder }) {
  const pickup = order.fulfillment === "pickup";
  const steps = [
    { key: "pending", label: "Reçue" },
    { key: "confirmed", label: "Confirmée" },
    { key: pickup ? "ready" : "shipped", label: pickup ? "Prête au retrait" : "Expédiée" },
    { key: "delivered", label: pickup ? "Retirée" : "Livrée" },
  ];
  const order_ = ["pending", "confirmed", pickup ? "ready" : "shipped", "delivered"];
  const current = Math.max(0, order_.indexOf(order.status));
  const count = order.lines.reduce((n, l) => n + l.quantity, 0);
  return (
    <Link href={`/boutique/commandes/${order.id}`} className="card accx-track">
      <div className="accx-track-head">
        <div>
          <span className="accx-track-kicker">Commande en cours</span>
          <strong className="mono">{order.order_number}</strong>
          <span className="muted">
            {" "}· {count} article{count > 1 ? "s" : ""} · {formatFCFA(order.total_ttc)}
          </span>
        </div>
        <span className="accx-track-link">Suivre ma commande →</span>
      </div>
      <ol className="accx-steps">
        {steps.map((st, i) => (
          <li key={st.key} className={i < current ? "done" : i === current ? "current" : ""}>
            <span className="accx-step-dot">{i < current ? "✓" : i + 1}</span>
            <span className="accx-step-label">{st.label}</span>
          </li>
        ))}
      </ol>
    </Link>
  );
}
