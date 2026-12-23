import { annulerInvitation, changerRole, inviter, retirerMembre } from "@/app/actions/compte";
import { BoutonAction, Formulaire } from "@/components/formulaire";
import { boutonSecondaire, Carte, Champ, EnTete, inputClass } from "@/components/ui";
import { exiger } from "@/lib/contexte";
import { DESCRIPTION_ROLES, ROLES } from "@/lib/droits";

export const metadata = { title: "Équipe" };

export default async function Page() {
  const ctx = await exiger("parametres");
  const [membres, invitations] = await Promise.all([
    ctx.base.adhesion.findMany({ include: { utilisateur: { select: { nom: true, email: true } } }, orderBy: { createdAt: "asc" } }),
    ctx.base.invitation.findMany({ where: { accepteeLe: null, expireLe: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
  ]);
  const choix = (defaut: string) => <select name="role" aria-label="Rôle" defaultValue={defaut} className={inputClass}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>;
  return (
    <>
      <EnTete titre="Équipe" sousTitre={`Personnes ayant accès à ${ctx.societe.nom}`} />
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Carte titre="Membres" className="lg:col-span-2">
          <ul className="divide-y divide-slate-100">
            {membres.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><p className="text-sm font-medium">{a.utilisateur.nom}{a.utilisateurId === ctx.utilisateurId && " (vous)"}</p><p className="text-xs text-slate-500">{a.utilisateur.email}</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  <Formulaire key={a.role} action={changerRole.bind(null, a.id)} bouton="Changer" boutonClass={boutonSecondaire} className="flex flex-wrap items-center gap-2">{choix(a.role)}</Formulaire>
                  <BoutonAction action={retirerMembre.bind(null, a.id, undefined)} className="text-sm text-red-700 hover:underline" confirmation={`Retirer l'accès de ${a.utilisateur.nom} ?`}>Retirer</BoutonAction>
                </div>
              </li>
            ))}
          </ul>
          {invitations.length > 0 && <>
            <h3 className="mt-5 text-sm font-semibold">Invitations en attente</h3>
            <ul className="divide-y divide-slate-100">
              {invitations.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span>{i.email}, {i.role}</span><BoutonAction action={annulerInvitation.bind(null, i.id, undefined)} className="text-sm text-red-700 hover:underline">Annuler</BoutonAction></li>
              ))}
            </ul>
          </>}
        </Carte>
        <div className="space-y-4">
          <Carte titre="Inviter une personne">
            <Formulaire action={inviter} bouton="Créer le lien d'invitation">
              <Champ label="Email"><input name="email" type="email" required className={inputClass} /></Champ>
              <Champ label="Rôle">{choix("Commercial")}</Champ>
            </Formulaire>
          </Carte>
          <Carte titre="Rôles"><dl className="space-y-2 text-sm">{ROLES.map((r) => <div key={r}><dt className="font-medium">{r}</dt><dd className="text-slate-600">{DESCRIPTION_ROLES[r]}</dd></div>)}</dl></Carte>
        </div>
      </div>
    </>
  );
}
