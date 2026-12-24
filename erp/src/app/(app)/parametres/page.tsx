import Link from "next/link";
import { enregistrerSociete, testerEmail } from "@/app/actions/compte";
import { BoutonAction, Formulaire } from "@/components/formulaire";
import { boutonSecondaire, Carte, Champ, EnTete, inputClass } from "@/components/ui";
import { exiger } from "@/lib/contexte";
import { emailConfigure } from "@/lib/email";
import { PAYS_SOCIETE, type Pays } from "@/lib/listes";

export const metadata = { title: "Société" };

export default async function Page({ searchParams }: PageProps<"/parametres">) {
  const { societe: s } = await exiger("parametres");
  const bienvenue = (await searchParams).bienvenue === "1";
  const ma = s.pays === "MA";
  const champ = (nom: keyof typeof s, label: string, aide?: string, props: React.InputHTMLAttributes<HTMLInputElement> & { bloc?: string } = {}) => {
    const { bloc, ...reste } = props;
    return <Champ label={label} aide={aide} className={bloc}><input name={nom} defaultValue={s[nom]?.toString() ?? ""} className={inputClass} {...reste} /></Champ>;
  };
  return (
    <>
      <EnTete titre="Société" sousTitre={`${PAYS_SOCIETE[s.pays as Pays].nom}, montants en ${s.devise}`} actions={<Link href="/societes/nouvelle" className={boutonSecondaire}>Ajouter une société</Link>} />
      {bienvenue && <p className="mb-4 rounded-md bg-teal-50 px-4 py-3 text-sm text-teal-900">Société créée. Complétez son adresse et ses identifiants : ils sont obligatoires pour valider une facture.</p>}
      <Formulaire key={s.id} action={enregistrerSociete}>
        <Carte titre="Identité">
          <div className="grid gap-4 sm:grid-cols-3">
            {champ("nom", "Raison sociale", undefined, { required: true })}
            {champ("formeJuridique", "Forme juridique", undefined, { placeholder: ma ? "SARL, SARL AU, SA…" : "SARL, SAS, EI…" })}
            {champ("capital", "Capital social", undefined, { placeholder: ma ? "100 000 DH" : "10 000 €" })}
            {champ("adresse", "Adresse", undefined, { bloc: "sm:col-span-3" })}
            {champ("codePostal", "Code postal")}{champ("ville", "Ville")}{champ("telephone", "Téléphone")}
            {champ("email", "Email", undefined, { type: "email" })}{champ("siteWeb", "Site web")}
          </div>
        </Carte>
        <Carte titre="Identifiants légaux">
          <div className="grid gap-4 sm:grid-cols-3">
            {ma ? <>{champ("ice", "ICE", "15 chiffres")}{champ("identifiantFiscal", "Identifiant fiscal (IF)")}{champ("registreCommerce", "Registre de commerce (RC)", undefined, { placeholder: "Rabat 12345" })}{champ("taxeProfessionnelle", "Taxe professionnelle (TP)")}{champ("cnss", "CNSS")}</>
              : <>{champ("siret", "SIRET", "14 chiffres")}{champ("tvaIntra", "TVA intracommunautaire")}{champ("registreCommerce", "RCS", undefined, { placeholder: "Paris B 123 456 789" })}</>}
          </div>
        </Carte>
        <Carte titre="Facturation">
          <div className="grid gap-4 sm:grid-cols-3">
            <Champ label="Régime de TVA"><select name="regimeTva" defaultValue={s.regimeTva} className={inputClass}><option value="Normal">Assujettie à la TVA</option><option value="Franchise">Non redevable (franchise ou exonérée)</option></select></Champ>
            {champ("mentionExoneration", "Mention si non redevable", "Imprimée sur les factures.", { bloc: "sm:col-span-2" })}
            {champ("delaiPaiement", "Délai de paiement par défaut (jours)", undefined, { type: "number", min: 0, max: 180, required: true })}
            {champ("tauxPenalites", "Pénalités de retard (% par an)", ma ? undefined : "Vide : taux BCE + 10 points.")}
            {!ma && <label className="flex items-center gap-2 self-center text-sm"><input type="checkbox" name="tvaSurDebits" defaultChecked={s.tvaSurDebits} /> Option TVA d&apos;après les débits</label>}
            {champ("banque", "Banque")}{champ("iban", ma ? "RIB" : "IBAN")}{champ("bic", "BIC / SWIFT")}
            {champ("piedDePage", "Texte de pied de page", undefined, { bloc: "sm:col-span-3" })}
          </div>
        </Carte>
      </Formulaire>
      <Carte titre="Envoi d'emails" className="mt-6">
        {emailConfigure() ? (
          <>
            <p className="mb-3 text-sm text-slate-600">L&apos;envoi est configuré. Les réponses des clients arrivent à l&apos;email de la société ou, à défaut, au vôtre.</p>
            <BoutonAction action={testerEmail} className={boutonSecondaire}>M&apos;envoyer un email de test</BoutonAction>
          </>
        ) : <p className="text-sm text-slate-600">L&apos;envoi n&apos;est pas encore configuré sur ce site : les invitations se transmettent par lien et les relances depuis votre messagerie.</p>}
      </Carte>
    </>
  );
}
