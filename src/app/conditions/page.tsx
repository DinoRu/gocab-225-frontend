import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL_CONTACT as C, LegalPage, Todo, type LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Conditions générales de vente — Kickas",
  description: "Commande, prix, paiement, livraison, retrait, retours et garantie des pièces Kickas.",
};

// Les délais reprennent les réglages du backend (app/core/config.py) :
// ORDER_PAYMENT_TIMEOUT_HOURS=24, PICKUP_REMINDER_DAYS=5, PICKUP_EXPIRY_DAYS=7, RETURN_WINDOW_DAYS=7.
// Les modifier là-bas impose de mettre cette page à jour.

const sections: LegalSection[] = [
  {
    id: "vendeur",
    title: "Le vendeur",
    body: (
      <>
        <p>
          Les pièces proposées sur le site et l&apos;application {C.brand} sont vendues par{" "}
          <strong>{C.company}</strong>, {C.city}, RCCM <Todo>à compléter</Todo>, compte contribuable{" "}
          <Todo>à compléter</Todo>.
        </p>
        <p>
          Service client : <a href={C.phoneHref}>{C.phone}</a> (appel ou WhatsApp), la messagerie de votre
          compte, ou <Todo>adresse e-mail à compléter</Todo>.
        </p>
      </>
    ),
  },
  {
    id: "champ",
    title: "Objet",
    body: (
      <p>
        Ces conditions s&apos;appliquent à toute commande passée sur le site ou dans l&apos;application, par un
        particulier ou un professionnel. Passer commande vaut acceptation de ces conditions dans leur version en
        vigueur ce jour-là. Les clients disposant d&apos;un compte pro peuvent bénéficier de conditions
        particulières (prix par quantité, paiement), qui priment sur celles-ci lorsqu&apos;elles ont été
        convenues par écrit.
      </p>
    ),
  },
  {
    id: "compte",
    title: "Compte client",
    body: (
      <p>
        Un compte est nécessaire pour commander. Vous vous engagez à fournir des informations exactes, en
        particulier votre téléphone, utilisé pour la livraison. Vous êtes responsable de la confidentialité de
        votre mot de passe. Vous pouvez fermer votre compte à tout moment depuis l&apos;application (voir la{" "}
        <Link href="/confidentialite#droits">politique de confidentialité</Link>).
      </p>
    ),
  },
  {
    id: "produits",
    title: "Les pièces",
    body: (
      <>
        <p>
          Chaque fiche indique l&apos;état de la pièce (neuve, d&apos;occasion ou reconditionnée), sa référence,
          ses véhicules compatibles lorsqu&apos;ils sont connus, et sa garantie le cas échéant. Les photos sont
          aussi fidèles que possible mais n&apos;ont pas de valeur contractuelle.
        </p>
        <p>
          <strong>Compatibilité</strong> : lorsqu&apos;une fiche annonce une pièce compatible avec votre
          véhicule, nous en prenons la responsabilité (voir la garantie de compatibilité ci-dessous). Pour une
          pièce sans compatibilité indiquée, ou en cas de doute, écrivez-nous avec votre numéro de châssis (VIN)
          avant de commander.
        </p>
      </>
    ),
  },
  {
    id: "prix",
    title: "Prix",
    body: (
      <p>
        Les prix sont affichés en francs CFA (FCFA), toutes taxes comprises. Les éventuels frais de livraison
        sont indiqués avant la validation de la commande. Le prix facturé est celui affiché au moment de la
        commande, ou celui d&apos;une offre que le vendeur a acceptée.
      </p>
    ),
  },
  {
    id: "commande",
    title: "Commande",
    body: (
      <p>
        Vous choisissez vos pièces, le mode de remise (livraison ou retrait en point de retrait) et le mode de
        paiement, puis vous validez. Vous recevez une confirmation avec un numéro de commande, et êtes informé de
        chaque étape (confirmée, prête, expédiée, livrée). Si une pièce s&apos;avère indisponible après votre
        commande, nous vous prévenons et vous remboursons la somme déjà payée pour cette pièce.
      </p>
    ),
  },
  {
    id: "paiement",
    title: "Paiement",
    body: (
      <>
        <ul>
          <li>
            <strong>Mobile Money</strong> (Wave ou Orange Money), via notre prestataire de
            paiement sécurisé. Une commande Mobile Money non payée dans les <strong>24 heures</strong> est
            annulée automatiquement.
          </li>
          <li>
            <strong>Espèces</strong>, au retrait ou à la livraison, lorsque ce mode est proposé pour la
            commande.
          </li>
        </ul>
        <p>Une facture est disponible dans votre compte pour chaque commande payée.</p>
      </>
    ),
  },
  {
    id: "livraison",
    title: "Livraison et retrait",
    body: (
      <>
        <p>
          <strong>Livraison</strong> : à l&apos;adresse que vous indiquez. Le livreur vous appelle au numéro
          renseigné. Vérifiez la pièce à la réception et signalez immédiatement tout colis abîmé.
        </p>
        <p>
          <strong>Retrait</strong> : vous êtes prévenu quand la commande est prête au point de retrait choisi.
          Un rappel vous est envoyé au bout de <strong>5 jours</strong>. Une commande non payée et non retirée
          après <strong>7 jours</strong> est annulée et les pièces sont remises en vente.
        </p>
        <p>
          Les délais annoncés sont indicatifs. En cas de retard important, vous pouvez annuler la commande et
          être remboursé des sommes payées.
        </p>
      </>
    ),
  },
  {
    id: "retours",
    title: "Retours",
    body: (
      <>
        <p>
          Vous pouvez demander un retour depuis la commande concernée, dans les <strong>7 jours</strong> suivant
          la livraison ou le retrait. La pièce doit être rapportée dans l&apos;état où vous l&apos;avez reçue,
          non montée, dans son emballage si possible.
        </p>
        <ul>
          <li>
            <strong>Erreur de notre part</strong> (pièce différente de celle commandée, abîmée à la réception,
            incompatible alors que la fiche l&apos;annonçait compatible) : reprise sans frais, remboursement
            intégral ou échange, au choix.
          </li>
          <li>
            <strong>Pièce défectueuse</strong> : couverte pendant toute la durée de garantie indiquée sur la
            fiche, même au-delà des 7 jours.
          </li>
          <li>
            <strong>Changement d&apos;avis</strong> : accepté dans les 7 jours pour une pièce non montée et
            intacte. Les frais de retour sont à votre charge <Todo>et des frais de remise en stock peuvent
            s&apos;appliquer — à préciser</Todo>.
          </li>
        </ul>
        <p>
          Les pièces électriques et électroniques montées, et les pièces commandées spécialement pour vous, ne
          sont reprises qu&apos;en cas de défaut ou d&apos;erreur de notre part. <Todo>À valider</Todo>
        </p>
        <p>
          Une fois la pièce reçue et vérifiée, le remboursement est effectué par le moyen de paiement
          d&apos;origine (ou en espèces au point de retrait) dans un délai de <Todo>7 jours</Todo>.
        </p>
      </>
    ),
  },
  {
    id: "garanties",
    title: "Garanties",
    body: (
      <>
        <p>
          <strong>Garantie de compatibilité {C.brand}</strong> : une pièce annoncée compatible avec votre
          véhicule qui ne lui correspond pas est reprise et remboursée intégralement.
        </p>
        <p>
          <strong>Garantie de fonctionnement</strong> : lorsqu&apos;une durée est indiquée sur la fiche, elle
          court à partir de la livraison ou du retrait. Elle ne couvre pas l&apos;usure normale, un montage non
          conforme, un accident ou une utilisation anormale.
        </p>
        <p>
          Ces garanties s&apos;ajoutent aux garanties légales prévues par la loi n° 2016-412 du 15 juin 2016
          relative à la consommation.
        </p>
      </>
    ),
  },
  {
    id: "responsabilite",
    title: "Responsabilité",
    body: (
      <p>
        Le montage des pièces relève de votre responsabilité ou de celle de votre garagiste. Nous recommandons
        de confier les pièces de sécurité (freinage, direction, suspension) à un professionnel. Notre
        responsabilité ne peut excéder le prix de la pièce concernée, sauf faute lourde ou disposition légale
        contraire.
      </p>
    ),
  },
  {
    id: "avis",
    title: "Avis clients",
    body: (
      <p>
        Seuls les clients ayant acheté une pièce peuvent publier un avis sur celle-ci. Nous pouvons retirer un
        avis injurieux, hors sujet ou contenant des données personnelles.
      </p>
    ),
  },
  {
    id: "donnees",
    title: "Données personnelles",
    body: (
      <p>
        Le traitement de vos données est décrit dans notre{" "}
        <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>
    ),
  },
  {
    id: "litiges",
    title: "Droit applicable et litiges",
    body: (
      <p>
        Ces conditions sont soumises au droit ivoirien, notamment la loi n° 2013-546 du 30 juillet 2013 relative
        aux transactions électroniques. En cas de désaccord, contactez d&apos;abord le service client : nous
        cherchons toujours une solution amiable. À défaut, le litige sera porté devant les tribunaux
        compétents d&apos;Abidjan.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      current="conditions"
      title="Conditions générales de vente"
      updated="11 décembre 2026"
      intro={
        <p>
          Comment commander, payer, recevoir et, si besoin, retourner vos pièces sur {C.brand}. En résumé :
          prix TTC en FCFA, paiement Mobile Money ou espèces, retour possible sous 7 jours, et pièce annoncée
          compatible remboursée si elle ne va pas sur votre véhicule.
        </p>
      }
      sections={sections}
    />
  );
}
