"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { formatFCFA, formatNumber } from "@/lib/format";
import { formatShortWhen, ORDER_STATUS_LABELS } from "@/lib/shop";
import { useAsync } from "@/lib/useAsync";
import type { MarketplaceDashboard } from "@/lib/types";
import { ErrorBox, Loading } from "@/components/ui";
import { OrderStatusBadge } from "@/components/shop/OrderParts";
import { PaymentBadge } from "@/components/shop/PaymentPanel";

const PERIODS = [
  { days: 7, label: "7 jours" },
  { days: 30, label: "30 jours" },
  { days: 90, label: "90 jours" },
  { days: 365, label: "12 mois" },
];
const COLORS = ["#5b48c8", "#3a9d6a", "#d9822b", "#2b7bbd", "#c0392b", "#8e44ad", "#16a085"];
const STATUS_COLORS: Record<string, string> = {
  pending: "#d9822b",
  confirmed: "#5b48c8",
  shipped: "#2b7bbd",
  delivered: "#3a9d6a",
  cancelled: "#c0392b",
};

/** Tableau de bord du marketplace : ventes en ligne, encaissements, commandes à traiter. */
export default function MarketplaceDashboardPage() {
  const [days, setDays] = useState(30);
  const dash = useAsync(() => api.marketplaceDashboard(days), [days]);
  const d = dash.data;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Tableau de bord marketplace</h1>
          <div className="sub">Ventes en ligne, encaissements Mobile Money / espèces et commandes à traiter</div>
        </div>
        <div className="seg" role="radiogroup" aria-label="Période">
          {PERIODS.map((p) => (
            <button
              key={p.days}
              type="button"
              role="radio"
              aria-checked={days === p.days}
              className={"seg-btn" + (days === p.days ? " active" : "")}
              onClick={() => setDays(p.days)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {dash.error && <ErrorBox message={dash.error} />}
      {dash.loading && !d && <Loading />}
      {d && <Dashboard d={d} />}
    </>
  );
}

function Dashboard({ d }: { d: MarketplaceDashboard }) {
  const router = useRouter();
  const reviews = useAsync(() => api.adminReviewsSummary(), []);
  const rv = reviews.data;
  const k = d.kpis;
  const t = d.todo;
  const period = d.days === 365 ? "12 mois" : `${d.days} jours`;
  const hasSeries = d.series.some((s) => s.orders > 0 || s.collected > 0);
  const totalFulfillment = d.fulfillment.delivery + d.fulfillment.pickup;

  return (
    <>
      {/* À traiter maintenant */}
      <div className="mk-todo">
        <Todo href="/catalogue/commandes?status=pending" n={t.to_confirm} label="à confirmer" tone="warn" />
        <Todo
          href="/catalogue/commandes?status=confirmed&fulfillment=delivery"
          n={t.to_ship}
          label={`à expédier (payées)${t.awaiting_payment ? ` · ${t.awaiting_payment} en attente de paiement` : ""}`}
          tone="accent"
        />
        <Todo href="/catalogue/commandes?status=confirmed&fulfillment=pickup" n={t.to_prepare} label="retraits à préparer" tone="accent" />
        <Todo
          href="/catalogue/commandes?status=ready"
          n={t.awaiting_pickup}
          label={`retraits en attente${t.late_pickups ? ` · ${t.late_pickups} en retard` : ""}`}
          tone={t.late_pickups ? "warn" : undefined}
        />
        <Todo href="/catalogue/commandes?status=shipped" n={t.in_transit} label="en livraison" />
        <Todo href="/catalogue/commandes?status=offered" n={t.offers_waiting} label="offres sans réponse" />
        <Todo href="/catalogue/messages" n={t.unread_messages} label="messages non lus" tone={t.unread_messages ? "warn" : undefined} />
        <Todo href="/catalogue/retours" n={t.returns_open ?? 0} label="retours à traiter" tone={t.returns_open ? "warn" : undefined} />
        <Todo href="/catalogue/comptes-pro" n={t.pro_requests ?? 0} label="demandes de compte pro" tone={t.pro_requests ? "accent" : undefined} />
        <Todo href="#stock" n={t.low_stock} label="pièces en stock bas" tone={t.low_stock ? "danger" : undefined} />
        <Todo
          href="/catalogue/avis"
          n={rv?.unanswered ?? 0}
          label={`avis sans réponse${rv?.average != null ? ` · ★ ${rv.average.toFixed(1).replace(".", ",")}/5 (${rv.count})` : ""}`}
          tone={rv?.unanswered_low ? "danger" : rv?.unanswered ? "warn" : undefined}
        />
      </div>

      <div className="kpi-grid mk-kpis">
        <Kpi label="Ventes TTC" value={formatFCFA(k.sales)} change={k.sales_change} accent />
        <Kpi label="Encaissé" value={formatFCFA(k.collected)} change={k.collected_change} />
        <Kpi label="Commandes" value={formatNumber(k.orders)} change={k.orders_change} sub={k.cancelled ? `${k.cancelled} annulée${k.cancelled > 1 ? "s" : ""}` : undefined} />
        <Kpi label="Panier moyen" value={formatFCFA(k.average_order)} change={k.average_order_change} />
        <Kpi label="Nouveaux clients" value={formatNumber(k.new_clients)} change={k.new_clients_change} sub={`${k.buyers} client${k.buyers > 1 ? "s" : ""} acheteur${k.buyers > 1 ? "s" : ""}`} />
      </div>

      <div className="mk-money">
        <div>
          <span className="muted">Reste à encaisser</span>
          <strong>{formatFCFA(t.to_collect)}</strong>
          <span className="muted">commandes en cours non payées</span>
        </div>
        <div>
          <span className="muted">Dont espèces (retrait et livraison)</span>
          <strong>{formatFCFA(t.cash_at_pickup)}</strong>
          <span className="muted">
            {formatFCFA(t.cash_ready)} sur les commandes prêtes au retrait
          </span>
        </div>
        <div>
          <span className="muted">Paiements Mobile Money en cours</span>
          <strong>{formatNumber(t.payments_pending)}</strong>
        </div>
        <div className={t.unpaid_confirmed ? "mk-alert" : ""}>
          <span className="muted">Confirmées / expédiées non payées</span>
          <strong>{formatNumber(t.unpaid_confirmed)}</strong>
          <span className="muted">hors paiement en espèces</span>
        </div>
      </div>

      <div className="chart-grid">
        <div className="chart-box">
          <div className="card-title">Ventes et encaissements — {period}</div>
          <div className="chart-inner">
            {!hasSeries ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={d.series.map((s) => ({ ...s, label: shortDate(s.date, d.days) }))} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={16} />
                  <YAxis yAxisId="fcfa" tick={{ fontSize: 11 }} tickFormatter={compactFCFA} width={52} />
                  <YAxis yAxisId="n" orientation="right" allowDecimals={false} tick={{ fontSize: 11 }} width={28} />
                  <Tooltip
                    formatter={(v: number, name: string) => (name === "Commandes" ? formatNumber(v) : formatFCFA(v))}
                    labelFormatter={(l) => String(l)}
                  />
                  <Bar yAxisId="fcfa" dataKey="sales" name="Ventes TTC" fill="#5b48c8" radius={[2, 2, 0, 0]} />
                  <Bar yAxisId="fcfa" dataKey="collected" name="Encaissé" fill="#3a9d6a" radius={[2, 2, 0, 0]} />
                  <Line yAxisId="n" dataKey="orders" name="Commandes" stroke="#d9822b" strokeWidth={2} dot={false} type="monotone" />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="chart-box">
          <div className="card-title">Encaissements par mode</div>
          <div className="chart-inner">
            {d.payments_by_method.length === 0 ? (
              <EmptyChart text="Aucun encaissement sur la période" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={d.payments_by_method}
                    dataKey="amount"
                    nameKey="label"
                    innerRadius={50}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {d.payments_by_method.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatFCFA(v)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          {d.payments_by_method.length > 0 && (
            <ul className="mk-legend">
              {d.payments_by_method.map((m, i) => (
                <li key={m.label}>
                  <span className="mk-dot" style={{ background: COLORS[i % COLORS.length] }} />
                  <span>{m.label}</span>
                  <span className="muted">{m.count}×</span>
                  <strong>{formatFCFA(m.amount)}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="chart-grid thirds">
        <Panel title={`Commandes par statut — ${period}`}>
          {d.status_breakdown.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="mk-bars">
              {d.status_breakdown.map((s) => {
                const max = Math.max(...d.status_breakdown.map((x) => x.count));
                return (
                  <div key={s.status} className="mk-bar-row">
                    <span>{ORDER_STATUS_LABELS[s.status]}</span>
                    <span className="mk-bar">
                      <span style={{ width: `${(s.count / max) * 100}%`, background: STATUS_COLORS[s.status] ?? "#9ca3af" }} />
                    </span>
                    <strong>{s.count}</strong>
                  </div>
                );
              })}
            </div>
          )}
          {totalFulfillment > 0 && (
            <div className="mk-split">
              <div>
                Livraison <strong>{Math.round((d.fulfillment.delivery / totalFulfillment) * 100)} %</strong>
              </div>
              <div className="mk-split-bar">
                <span style={{ width: `${(d.fulfillment.delivery / totalFulfillment) * 100}%` }} />
              </div>
              <div>
                Retrait <strong>{Math.round((d.fulfillment.pickup / totalFulfillment) * 100)} %</strong>
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Points de retrait les plus utilisés" action={<Link href="/catalogue/points-retrait">Gérer →</Link>}>
          {d.pickup_usage.length === 0 ? (
            <EmptyChart text="Aucun retrait sur la période" />
          ) : (
            <table>
              <tbody>
                {d.pickup_usage.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td className="num">{p.orders} cmd</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>

      <div className="chart-grid thirds">
        <Panel title="Top pièces vendues">
          <table>
            <thead>
              <tr>
                <th>Pièce</th>
                <th className="num">Qté</th>
                <th className="num">CA HT</th>
              </tr>
            </thead>
            <tbody>
              {d.top_products.length === 0 ? (
                <EmptyRow cols={3} />
              ) : (
                d.top_products.map((p) => (
                  <tr key={p.reference} className={p.item_id ? "clickable" : ""} onClick={() => p.item_id && router.push(`/catalogue/${p.item_id}`)}>
                    <td>
                      <span className="mono" style={{ fontSize: 11.5 }}>{p.reference}</span>
                      <div>{p.designation}</div>
                    </td>
                    <td className="num">{formatNumber(p.quantity)}</td>
                    <td className="num nowrap">{formatFCFA(p.sales_ht)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Panel>

        <Panel title="Meilleurs clients">
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th className="num">Commandes</th>
                <th className="num">Ventes TTC</th>
              </tr>
            </thead>
            <tbody>
              {d.top_clients.length === 0 ? (
                <EmptyRow cols={3} />
              ) : (
                d.top_clients.map((c) => (
                  <tr key={c.client_id}>
                    <td>{c.name}</td>
                    <td className="num">{c.orders}</td>
                    <td className="num nowrap">{formatFCFA(c.sales)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Panel>
      </div>

      <div className="chart-grid thirds">
        <Panel title="Dernières commandes" action={<Link href="/catalogue/commandes">Tout voir →</Link>}>
          <table>
            <tbody>
              {d.recent_orders.length === 0 ? (
                <EmptyRow cols={4} />
              ) : (
                d.recent_orders.map((o) => (
                  <tr key={o.id} className="clickable" onClick={() => router.push(`/catalogue/commandes/${o.id}`)}>
                    <td>
                      <span className="mono" style={{ fontWeight: 600 }}>{o.order_number}</span>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {o.client} · {formatShortWhen(o.created_at)}
                        {o.fulfillment === "pickup" && " · retrait"}
                      </div>
                    </td>
                    <td className="num nowrap">{formatFCFA(o.total_ttc)}</td>
                    <td><OrderStatusBadge status={o.status} fulfillment={o.fulfillment} /></td>
                    <td><PaymentBadge status={o.payment_status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Panel>

        <div id="stock">
          <Panel title={`Stock bas (≤ 3) — pièces en ligne${t.low_stock > d.low_stock_items.length ? ` · ${t.low_stock} au total` : ""}`}>
            <table>
              <tbody>
                {d.low_stock_items.length === 0 ? (
                  <tr>
                    <td className="muted" style={{ textAlign: "center", padding: 20 }}>Aucune pièce en stock bas 👍</td>
                  </tr>
                ) : (
                  d.low_stock_items.map((i) => (
                    <tr key={i.id} className="clickable" onClick={() => router.push(`/catalogue/${i.id}`)}>
                      <td>
                        <span className="mono" style={{ fontSize: 11.5 }}>{i.reference}</span>
                        <div>{i.designation}</div>
                      </td>
                      <td className="num">
                        <span className={"mk-stock" + (i.stock === 0 ? " out" : "")}>
                          {i.stock === 0 ? "Rupture" : `${i.stock} en stock`}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Panel>
        </div>
      </div>

      <DemandPanel />
    </>
  );
}

/** Ce que les clients attendent : « Prévenez-moi » et favoris de l'application. */
function DemandPanel() {
  const router = useRouter();
  const demand = useAsync(() => api.catalogueDemand(), []);
  return (
    <Panel title="Pièces attendues par les clients">
      {demand.error ? (
        <ErrorBox message={demand.error} />
      ) : !demand.data ? (
        <Loading />
      ) : demand.data.length === 0 ? (
        <EmptyChart text="Aucune pièce suivie pour l'instant" />
      ) : (
        <table>
          <thead>
            <tr>
              <th>Pièce</th>
              <th className="num">Stock</th>
              <th className="num">Attendent le stock</th>
              <th className="num">Favoris</th>
            </tr>
          </thead>
          <tbody>
            {demand.data.map((i) => (
              <tr key={i.item_id} className="clickable" onClick={() => router.push(`/catalogue/${i.item_id}`)}>
                <td>
                  <span className="mono" style={{ fontSize: 11.5 }}>{i.reference}</span>
                  <div>{i.designation}</div>
                </td>
                <td className="num">{i.stock_quantity > 0 ? formatNumber(i.stock_quantity) : "Rupture"}</td>
                <td className="num"><strong>{formatNumber(i.waiting)}</strong></td>
                <td className="num">{formatNumber(i.favorites)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function Todo({ href, n, label, tone }: { href: string; n: number; label: string; tone?: "warn" | "accent" | "danger" }) {
  return (
    <Link href={href} className={"mk-todo-item" + (n > 0 && tone ? ` ${tone}` : "") + (n === 0 ? " zero" : "")}>
      <strong>{formatNumber(n)}</strong>
      <span>{label}</span>
    </Link>
  );
}

function Kpi({ label, value, change, sub, accent }: { label: string; value: string; change?: number | null; sub?: string; accent?: boolean }) {
  return (
    <div className="kpi">
      <div className="label">{label}</div>
      <div className={"value" + (accent ? " accent" : "")}>{value}</div>
      {change != null ? (
        <div className={"mk-change " + (change >= 0 ? "up" : "down")}>
          {change >= 0 ? "▲" : "▼"} {Math.abs(change).toLocaleString("fr-FR")} % <span className="muted">vs période préc.</span>
        </div>
      ) : (
        <div className="mk-change muted">{sub ?? "—"}</div>
      )}
      {change != null && sub && <div className="mk-change muted">{sub}</div>}
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="table-wrap mk-panel">
      <div className="card-title mk-panel-head">
        <span>{title}</span>
        {action && <span className="mk-panel-action">{action}</span>}
      </div>
      {children}
    </div>
  );
}

function EmptyRow({ cols }: { cols: number }) {
  return (
    <tr>
      <td colSpan={cols} className="muted" style={{ textAlign: "center", padding: 20 }}>
        Aucune donnée sur la période
      </td>
    </tr>
  );
}

function EmptyChart({ text = "Aucune donnée sur la période" }: { text?: string }) {
  return <div className="mk-empty muted">{text}</div>;
}

function shortDate(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00");
  return days > 90
    ? d.toLocaleDateString("fr-FR", { month: "short", day: "numeric" })
    : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
}

function compactFCFA(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M`;
  if (v >= 1_000) return `${Math.round(v / 1_000)} k`;
  return String(v);
}
