import type { Metadata } from "next";
import { LEGAL_CONTACT as C, LegalPage, Todo, type LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Politique de confidentialité — Kickas",
  description: "Quelles données Kickas collecte, pourquoi, combien de temps, et comment exercer vos droits.",
};

const sections: LegalSection[] = [
  {
    id: "responsable",
    title: "Qui est responsable de vos données",
    body: (
      <>
        <p>
          Le site et l&apos;application mobile {C.brand} sont édités par <strong>{C.company}</strong>,{" "}
          {C.city} (RCCM <Todo>à compléter</Todo>, compte contribuable <Todo>à compléter</Todo>). {C.company}{" "}
          est responsable du traitement des données décrites ci-dessous.
        </p>
        <p>
          Contact pour toute question sur vos données : <a href={C.phoneHref}>{C.phone}</a> (appel ou WhatsApp),
          la messagerie de votre compte, ou par e-mail à <Todo>adresse e-mail à compléter</Todo>.
        </p>
        <p>
          Ces traitements sont soumis à la loi ivoirienne n° 2013-450 du 19 juin 2013 relative à la protection
          des données à caractère personnel, sous le contrôle de l&apos;ARTCI.
        </p>
      </>
    ),
  },
  {
    id: "donnees",
    title: "Les données que nous collectons",
    body: (
      <>
        <p>Nous ne collectons que ce qui sert à vendre, livrer et suivre vos pièces :</p>
        <ul>
          <li>
            <strong>Compte</strong> : nom ou raison sociale, téléphone, e-mail (facultatif), identifiant, mot de
            passe (enregistré chiffré, jamais lisible par nous), photo de profil si vous en ajoutez une.
          </li>
          <li>
            <strong>Livraison et facturation</strong> : adresses (destinataire, téléphone, commune, repères),
            adresse de facturation.
          </li>
          <li>
            <strong>Garage</strong> : marque, modèle, année, motorisation, immatriculation et numéro de châssis
            (VIN) des véhicules que vous enregistrez, pour vous proposer des pièces compatibles.
          </li>
          <li>
            <strong>Commandes</strong> : pièces achetées, montants, mode de paiement, statut de paiement,
            livraisons, retraits, retours, factures, avis que vous publiez.
          </li>
          <li>
            <strong>Échanges</strong> : messages envoyés au vendeur ou au service client, et les pièces jointes.
          </li>
          <li>
            <strong>Appareil</strong> (application mobile) : un identifiant de notification pour vous prévenir de
            l&apos;avancement de vos commandes, et des données techniques de connexion (date, adresse IP) pour
            la sécurité de votre compte.
          </li>
        </ul>
        <p>
          <strong>Position</strong> : si vous l&apos;autorisez, l&apos;application lit votre position une fois
          pour pré-remplir votre commune de livraison. Le calcul se fait sur votre téléphone : la position
          n&apos;est ni envoyée à nos serveurs ni conservée.
        </p>
        <p>
          <strong>Appareil photo et photos</strong> : utilisés uniquement quand vous choisissez une photo de
          profil ou une pièce jointe. Seule l&apos;image choisie est envoyée.
        </p>
        <p>
          Nous ne collectons pas vos numéros de carte ni vos codes Mobile Money : le paiement se fait sur la
          page sécurisée de notre prestataire de paiement.
        </p>
      </>
    ),
  },
  {
    id: "finalites",
    title: "Pourquoi nous les utilisons",
    body: (
      <ul>
        <li>
          Traiter vos commandes : préparation, paiement, livraison ou retrait, facturation, retours et garantie
          (exécution du contrat de vente).
        </li>
        <li>Vous informer de l&apos;avancement de vos commandes, par notification, SMS, appel ou message.</li>
        <li>Vous proposer les pièces compatibles avec les véhicules de votre garage.</li>
        <li>Répondre à vos demandes au service client.</li>
        <li>
          Tenir notre comptabilité et conserver les factures (obligation légale), prévenir la fraude et
          sécuriser les comptes (intérêt légitime).
        </li>
      </ul>
    ),
  },
  {
    id: "destinataires",
    title: "Avec qui nous les partageons",
    body: (
      <>
        <p>Vos données ne sont jamais vendues. Elles ne sont transmises qu&apos;à ceux qui en ont besoin :</p>
        <ul>
          <li>nos équipes de vente, de magasin et de livraison ;</li>
          <li>
            notre prestataire de paiement (CinetPay) et les opérateurs Mobile Money (Wave, Orange Money), pour
            encaisser vos paiements ;
          </li>
          <li>
            nos sous-traitants techniques : hébergement des serveurs, stockage des images (photos de profil,
            pièces jointes) et envoi des notifications (Firebase Cloud Messaging, Google) ;
          </li>
          <li>les autorités, lorsque la loi nous y oblige.</li>
        </ul>
        <p>
          Certains de ces prestataires hébergent des données hors de Côte d&apos;Ivoire. Ces transferts se font
          dans le cadre prévu par la loi n° 2013-450 et avec des prestataires qui garantissent un niveau de
          sécurité adapté.
        </p>
      </>
    ),
  },
  {
    id: "conservation",
    title: "Combien de temps nous les gardons",
    body: (
      <ul>
        <li>Compte, garage, adresses, photo : tant que votre compte existe ; supprimés quand vous le fermez.</li>
        <li>
          Commandes et factures : <Todo>10 ans</Todo> à compter de la vente (obligation comptable), même après
          la fermeture du compte, détachées de celui-ci.
        </li>
        <li>Messages : tant que le compte existe, puis supprimés avec lui.</li>
        <li>Identifiants de notification : jusqu&apos;à la déconnexion de l&apos;appareil.</li>
      </ul>
    ),
  },
  {
    id: "droits",
    title: "Vos droits",
    body: (
      <>
        <p>
          Vous pouvez à tout moment accéder à vos données, les corriger, vous opposer à leur utilisation ou en
          demander la suppression. La plupart se font directement dans votre espace <em>Compte</em> :
          informations personnelles, garage, adresses, photo.
        </p>
        <p>
          <strong>Supprimer votre compte</strong> : dans l&apos;application, <em>Compte</em> → <em>Supprimer mon
          compte</em>. Votre identifiant, votre photo, votre garage, vos adresses, votre panier et vos
          notifications sont effacés immédiatement. Les commandes et factures sont conservées pour la durée
          légale, sans lien avec un compte. La suppression n&apos;est pas possible tant qu&apos;une commande est
          en cours. Vous pouvez aussi la demander au service client.
        </p>
        <p>
          Nous répondons à vos demandes dans un délai d&apos;un mois. Si vous estimez que vos droits ne sont pas
          respectés, vous pouvez saisir l&apos;ARTCI (Autorité de Régulation des Télécommunications/TIC de Côte
          d&apos;Ivoire).
        </p>
      </>
    ),
  },
  {
    id: "securite",
    title: "Sécurité",
    body: (
      <p>
        Les échanges avec nos serveurs sont chiffrés (HTTPS), les mots de passe sont enregistrés sous forme
        chiffrée et l&apos;accès aux données est limité aux personnes qui en ont besoin. Changer votre mot de
        passe déconnecte vos autres appareils.
      </p>
    ),
  },
  {
    id: "mineurs",
    title: "Mineurs",
    body: <p>Le service s&apos;adresse aux personnes majeures. Nous ne collectons pas sciemment de données de mineurs.</p>,
  },
  {
    id: "cookies",
    title: "Cookies et stockage local",
    body: (
      <p>
        Le site n&apos;utilise ni cookie publicitaire ni outil de mesure d&apos;audience tiers. Il garde
        seulement, dans votre navigateur ou votre téléphone, ce qui sert à vous garder connecté et à retenir vos
        préférences (commune de livraison, panier).
      </p>
    ),
  },
  {
    id: "modifications",
    title: "Modifications",
    body: (
      <p>
        Nous pouvons faire évoluer cette politique. La date de mise à jour figure en haut de la page ; en cas de
        changement important, nous vous prévenons dans l&apos;application.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      current="confidentialite"
      title="Politique de confidentialité"
      updated="11 décembre 2026"
      intro={
        <p>
          Cette page explique quelles données {C.brand} collecte sur le site et dans l&apos;application mobile,
          pourquoi, combien de temps nous les gardons et comment exercer vos droits, y compris la suppression de
          votre compte.
        </p>
      }
      sections={sections}
    />
  );
}
