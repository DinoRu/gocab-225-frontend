"use client";

/** Panneau de marque des pages de connexion / inscription (masqué sur mobile). */
export function AuthBrandPanel({
  title = "Gestion des pièces détachées",
  desc = "Commandes, inventaire, approvisionnement et suivi des paiements fournisseurs.",
}: {
  title?: string;
  desc?: string;
}) {
  return (
  <aside className="login-brand-panel">
    {/* Motif technique en filigrane */}
    <div className="login-brand-pattern" aria-hidden="true">
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 400 600"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        stroke="#fff"
        strokeWidth="1.5"
      >
        <circle cx="70" cy="110" r="34" />
        <circle cx="70" cy="110" r="15" />
        <g strokeWidth="2">
          <line x1="70" y1="68" x2="70" y2="80" />
          <line x1="70" y1="140" x2="70" y2="152" />
          <line x1="28" y1="110" x2="40" y2="110" />
          <line x1="100" y1="110" x2="112" y2="110" />
          <line x1="40" y1="80" x2="49" y2="89" />
          <line x1="91" y1="131" x2="100" y2="140" />
          <line x1="100" y1="80" x2="91" y2="89" />
          <line x1="49" y1="131" x2="40" y2="140" />
        </g>
        <circle cx="330" cy="470" r="48" />
        <circle cx="330" cy="470" r="22" />
        <g strokeWidth="2">
          <line x1="330" y1="410" x2="330" y2="425" />
          <line x1="330" y1="515" x2="330" y2="530" />
          <line x1="270" y1="470" x2="285" y2="470" />
          <line x1="375" y1="470" x2="390" y2="470" />
          <line x1="288" y1="428" x2="299" y2="439" />
          <line x1="361" y1="501" x2="372" y2="512" />
          <line x1="372" y1="428" x2="361" y2="439" />
          <line x1="299" y1="501" x2="288" y2="512" />
        </g>
        <polygon
          points="310,180 328,190 328,212 310,222 292,212 292,190"
          strokeWidth="2"
        />
        <circle cx="310" cy="201" r="9" />
        <polygon
          points="120,380 132,387 132,401 120,408 108,401 108,387"
          strokeWidth="2"
        />
        <line
          x1="150"
          y1="260"
          x2="260"
          y2="260"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line
          x1="60"
          y1="320"
          x2="210"
          y2="320"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
      </svg>
    </div>

    <div className="login-brand-logo">
      Kick<span>as</span>
    </div>
    <div className="login-brand-pitch">
      <div className="login-brand-title">{title}</div>
      <div className="login-brand-desc">{desc}</div>
    </div>
    <div className="login-brand-footer">Un produit de DFG Group · Abidjan, Côte d'Ivoire</div>
  </aside>
  );
}
