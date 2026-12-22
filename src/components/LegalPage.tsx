import Link from "next/link";
import { COMPANY } from "@/lib/company";

// Mise en page commune des pages légales publiques (/conditions, /confidentialite) :
// lisibles sans compte, ouvertes depuis le site, l'inscription et l'application mobile.

export type LegalSection = { id: string; title: string; body: React.ReactNode };

export const LEGAL_CONTACT = {
  company: COMPANY.name.trim(),
  brand: "Kickas",
  owner: "DFG Group",
  city: "Abidjan, Côte d'Ivoire",
  phone: "+225 07 98 43 39 27",
  phoneHref: "tel:+2250798433927",
  whatsapp: "https://wa.me/2250798433927",
};

/** Mention à compléter avant publication (n° RCCM, e-mail…) : bien visible tant qu'elle reste. */
export function Todo({ children }: { children: React.ReactNode }) {
  return <mark className="legal-todo">{children}</mark>;
}

export function LegalPage({
  title,
  updated,
  intro,
  sections,
  current,
}: {
  title: string;
  updated: string;
  intro: React.ReactNode;
  sections: LegalSection[];
  current: "conditions" | "confidentialite";
}) {
  return (
    <div className="legal">
      <header className="legal-top">
        <Link href="/boutique" className="legal-brand">
          Kick<span>as</span>
        </Link>
        <nav className="legal-switch" aria-label="Documents légaux">
          <Link href="/conditions" aria-current={current === "conditions" ? "page" : undefined}>
            Conditions de vente
          </Link>
          <Link href="/confidentialite" aria-current={current === "confidentialite" ? "page" : undefined}>
            Confidentialité
          </Link>
        </nav>
      </header>

      <main className="legal-main">
        <h1>{title}</h1>
        <p className="legal-updated">Dernière mise à jour : {updated}</p>
        <div className="legal-intro">{intro}</div>

        <nav className="legal-toc" aria-label="Sommaire">
          <div className="legal-toc-title">Sommaire</div>
          <ol>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>

        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="legal-section">
            <h2>
              {i + 1}. {s.title}
            </h2>
            {s.body}
          </section>
        ))}
      </main>

      <footer className="legal-foot">
        <div>
          {LEGAL_CONTACT.brand}, un produit de {LEGAL_CONTACT.owner} · {LEGAL_CONTACT.company} · {LEGAL_CONTACT.city}
        </div>
        <div>
          <a href={LEGAL_CONTACT.phoneHref}>{LEGAL_CONTACT.phone}</a> ·{" "}
          <a href={LEGAL_CONTACT.whatsapp} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>{" "}
          · <Link href="/conditions">Conditions de vente</Link> ·{" "}
          <Link href="/confidentialite">Confidentialité</Link>
        </div>
      </footer>
    </div>
  );
}
