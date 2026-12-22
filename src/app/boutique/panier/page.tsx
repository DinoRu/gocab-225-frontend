"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, apiAssetUrl, ApiError } from "@/lib/api";
import { PAYMENT_BRANDS } from "@/components/shop/PaymentLogos";
import { formatFCFA } from "@/lib/format";
import { ConfirmDialog, EmptyState, ErrorBox, Loading, useToast } from "@/components/ui";
import { PhotoPlaceholder } from "@/components/catalogue/shared";
import { useCart } from "@/components/shop/CartContext";
import { LoginLink } from "@/components/shop/LoginLink";
import { useAuth } from "@/lib/auth";
import { QtyStepper } from "@/components/shop/QtyStepper";
import { ConditionBadge } from "@/components/shop/PartCondition";
import { AddressDialog } from "@/components/account/Dialogs";
import type { ClientAddress, FulfillmentChoice } from "@/lib/types";
import { choiceError, FulfillmentPicker, usePickupPoints } from "@/components/shop/FulfillmentPicker";

export default function CartPage() {
  const router = useRouter();
  const toast = useToast();
  const { isClient, isGuest } = useAuth();
  const { cart, enabled, setQuantity, remove, refresh, clear } = useCart();
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [addresses, setAddresses] = useState<ClientAddress[] | null>(null);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [addingAddress, setAddingAddress] = useState(false);
  const points = usePickupPoints();
  const [choice, setChoice] = useState<FulfillmentChoice>({ fulfillment: "delivery", payment_method: "mobile_money" });

  useEffect(() => {
    if (!isClient) return;
    api
      .myAddresses()
      .then((l) => {
        setAddresses(l);
        setAddressId((cur) => cur ?? (l.find((a) => a.is_default) ?? l[0])?.id ?? null);
      })
      .catch(() => setAddresses([]));
  }, [isClient]);

  if (!enabled) {
    return (
      <div className="card">
        <EmptyState message="Le panier est réservé aux comptes client." />
      </div>
    );
  }
  if (!cart) return <Loading />;

  async function changeQty(itemId: string, q: number) {
    setBusyItem(itemId);
    await setQuantity(itemId, q);
    setBusyItem(null);
  }

  async function checkout() {
    setError(null);
    setCheckingOut(true);
    try {
      const order = await api.checkout(notes.trim() || null, { ...choice, address_id: addressId });
      await refresh();
      if (choice.payment_method === "mobile_money") {
        // Paiement immédiat : redirection vers la page de paiement Mobile Money.
        try {
          const pay = await api.payOrder(order.id);
          toast.push(`Commande ${order.order_number} enregistrée : paiement en cours…`, "success");
          window.location.href = pay.payment_url;
          return;
        } catch (e) {
          toast.push(
            `Commande ${order.order_number} enregistrée, mais le paiement n'a pas pu démarrer : ${
              e instanceof ApiError ? e.detail : "réessayez depuis la commande"
            }`,
            "error",
          );
        }
      } else {
        toast.push(
          `Commande ${order.order_number} enregistrée : à payer en espèces ${
            order.fulfillment === "pickup" ? "au retrait" : "au livreur"
          }.`,
          "success",
        );
      }
      router.push(`/boutique/commandes/${order.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Validation impossible.");
      await refresh(); // le stock a pu changer entre-temps
      setCheckingOut(false);
    }
  }

  async function clearAll() {
    await clear();
    setClearing(false);
  }

  if (cart.lines.length === 0) {
    return (
      <>
        <div className="page-head">
          <h1>Panier</h1>
        </div>
        <div className="card">
          <EmptyState message="Votre panier est vide" hint="Parcourez le catalogue pour ajouter des pièces." />
          <div style={{ textAlign: "center", paddingBottom: 24 }}>
            <Link href="/boutique" className="btn btn-primary">
              Voir le catalogue
            </Link>
          </div>
        </div>
      </>
    );
  }

  const hasVat = Number(cart.vat) > 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Panier</h1>
          <div className="sub">
            {cart.item_count} article{cart.item_count > 1 ? "s" : ""}
          </div>
        </div>
        <button className="btn btn-sm" onClick={() => setClearing(true)}>
          Vider le panier
        </button>
      </div>

      {error && <ErrorBox message={error} />}

      <div className="cart-layout">
        <div className="cart-lines">
          {cart.lines.map((l) => (
            <div key={l.item_id} className={"card cart-line" + (l.available ? "" : " has-issue")}>
              <Link href={`/boutique/produits/${l.item_id}`} className="cat-thumb-box cart-thumb">
                {l.thumbnail_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={apiAssetUrl(l.thumbnail_url)} alt="" />
                ) : (
                  <PhotoPlaceholder size={22} />
                )}
              </Link>
              <div className="cart-info">
                <div className="cat-card-ref mono">
                  {l.reference} <ConditionBadge condition={l.condition} grade={l.condition_grade} hideNew size="sm" />
                </div>
                <Link href={`/boutique/produits/${l.item_id}`} className="cart-title">
                  {l.designation}
                </Link>
                <div className="muted" style={{ fontSize: 12 }}>
                  {l.list_unit_price && (
                    <>
                      <span className="pro-chip sm">PRO</span> <s>{formatFCFA(l.list_unit_price)}</s>{" "}
                    </>
                  )}
                  {l.unit_price != null ? `${formatFCFA(l.unit_price)} HT / unité` : "Prix sur demande"}
                  {l.delivery_days != null && l.delivery_days > 0 && ` · délai ${l.delivery_days} j`}
                </div>
                {l.next_tier && l.next_tier.min_qty <= l.stock_quantity && (
                  <button
                    type="button"
                    className="cart-tier-hint"
                    disabled={busyItem === l.item_id}
                    onClick={() => changeQty(l.item_id, l.next_tier!.min_qty)}
                  >
                    Passez à {l.next_tier.min_qty} pièces : {formatFCFA(l.next_tier.price_ttc)} TTC l&apos;unité →
                  </button>
                )}
                {l.issue && <div className="cart-issue">{l.issue}</div>}
                {!l.issue && (l.backorder_quantity ?? 0) > 0 && (
                  <div className="cart-preorder">
                    {(l.backorder_quantity ?? 0) >= l.quantity
                      ? "Pré-commande : commandée chez le fournisseur pour vous"
                      : `${l.stock_quantity} en stock, ${l.backorder_quantity} en pré-commande`}
                  </div>
                )}
              </div>
              <QtyStepper
                value={l.quantity}
                min={1}
                max={Math.max(l.quantity, l.stock_quantity + 20)}
                disabled={busyItem === l.item_id}
                onChange={(q) => changeQty(l.item_id, q)}
              />
              <div className="cart-total">{l.line_total != null ? formatFCFA(l.line_total) : "—"}</div>
              <button
                className="cat-row-remove"
                aria-label="Retirer du panier"
                disabled={busyItem === l.item_id}
                onClick={async () => {
                  setBusyItem(l.item_id);
                  await remove(l.item_id);
                  setBusyItem(null);
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <aside className="card card-pad cart-summary">
          <div className="cat-section-title">Récapitulatif</div>
          <div className="sale-totals-row">
            <span>Total HT</span>
            <span>{formatFCFA(cart.total_ht)}</span>
          </div>
          {hasVat && (
            <div className="sale-totals-row">
              <span>TVA</span>
              <span>{formatFCFA(cart.vat)}</span>
            </div>
          )}
          {cart.is_pro && Number(cart.pro_savings_ttc ?? 0) > 0 && (
            <div className="sale-totals-row cart-pro-saving">
              <span>
                <span className="pro-chip sm">PRO</span> Économie prix pro
              </span>
              <span>−{formatFCFA(cart.pro_savings_ttc!)}</span>
            </div>
          )}
          <div className="sale-totals-row cart-grand">
            <span>Total TTC</span>
            <span>{formatFCFA(cart.total_ttc)}</span>
          </div>
          {cart.estimated_delivery_days != null && (
            <div className="muted" style={{ fontSize: 12.5, margin: "8px 0" }}>
              {cart.estimated_delivery_days === 0
                ? "Disponible immédiatement"
                : `Livraison estimée sous ${cart.estimated_delivery_days} jour${cart.estimated_delivery_days > 1 ? "s" : ""}`}
            </div>
          )}
          {isGuest ? (
            <div className="cart-guest">
              <p>
                Connectez-vous pour choisir la livraison ou le retrait, puis payer. Votre panier vous suit.
              </p>
              <LoginLink className="btn btn-primary">Se connecter pour commander</LoginLink>
              <LoginLink signup className="btn">Créer un compte</LoginLink>
            </div>
          ) : (
            <>
            <FulfillmentPicker
              value={choice}
              onChange={setChoice}
              points={points}
              addressSlot={
                <div className="cart-addr">
                  <div className="cart-addr-head">
                    <span className="cat-field-label" style={{ margin: 0 }}>Adresse de livraison</span>
                    <button type="button" className="btn-link" style={{ padding: 0 }} onClick={() => setAddingAddress(true)}>
                      + Nouvelle adresse
                    </button>
                  </div>
                  {!addresses ? (
                    <div className="muted" style={{ fontSize: 12.5 }}>Chargement…</div>
                  ) : addresses.length === 0 ? (
                    <div className="cart-addr-empty">
                      Aucune adresse enregistrée : le vendeur vous contactera pour la livraison.{" "}
                      <button type="button" className="btn-link" style={{ padding: 0 }} onClick={() => setAddingAddress(true)}>
                        Ajouter une adresse
                      </button>
                    </div>
                  ) : (
                    <div className="cart-addr-list">
                      {addresses.map((a) => (
                        <label key={a.id} className={"cart-addr-opt" + (addressId === a.id ? " active" : "")}>
                          <input
                            type="radio"
                            name="address"
                            checked={addressId === a.id}
                            onChange={() => setAddressId(a.id)}
                          />
                          <span>
                            <span>
                              <strong>{a.label}</strong> · {a.recipient}
                            </span>
                            <span className="muted">
                              {a.area}, {a.city} · {a.phone}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              }
            />
            <div className="field" style={{ margin: "12px 0" }}>
              <label>Message pour le vendeur</label>
              <textarea
                className="input"
                rows={3}
                maxLength={2000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Facultatif : créneau de livraison ou de retrait, précisions…"
              />
            </div>
            <button
              className="btn btn-primary"
              style={{ width: "100%", justifyContent: "center" }}
              disabled={!cart.can_checkout || checkingOut || !!choiceError(choice, points ?? [])}
              onClick={checkout}
            >
              {checkingOut
                ? "Validation…"
                : choice.payment_method === "mobile_money"
                  ? `Commander et payer ${formatFCFA(cart.total_ttc)}${choice.payment_operator ? ` avec ${PAYMENT_BRANDS[choice.payment_operator].name}` : ""}`
                  : "Valider la commande"}
            </button>
            {choiceError(choice, points ?? []) && (
              <div className="muted" style={{ fontSize: 12, marginTop: 6, textAlign: "center" }}>
                {choiceError(choice, points ?? [])}
              </div>
            )}
            </>
          )}
          {!cart.can_checkout && (
            <div className="cart-issue" style={{ marginTop: 8 }}>
              Corrigez les lignes signalées pour pouvoir commander.
            </div>
          )}
        </aside>
      </div>

      {addingAddress && (
        <AddressDialog
          onClose={() => setAddingAddress(false)}
          onSaved={(l) => {
            setAddingAddress(false);
            setAddresses(l);
            // Sélectionne la nouvelle adresse (la plus récente).
            const newest = [...l].sort((x, y) => y.created_at.localeCompare(x.created_at))[0];
            if (newest) setAddressId(newest.id);
          }}
        />
      )}
      {clearing && (
        <ConfirmDialog
          title="Vider le panier"
          message="Retirer tous les articles du panier ?"
          confirmLabel="Vider"
          onConfirm={clearAll}
          onCancel={() => setClearing(false)}
        />
      )}
    </>
  );
}
