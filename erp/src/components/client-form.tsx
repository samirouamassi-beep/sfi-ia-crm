"use client";

import Link from "next/link";
import { useState } from "react";
import { enregistrerClient } from "@/app/actions/tiers";
import { PAYS_CLIENT, TYPES_CLIENT } from "@/lib/listes";
import { Formulaire } from "./formulaire";
import { boutonSecondaire, Carte, Champ, inputClass } from "./ui";

type Valeurs = Partial<Record<"nom" | "type" | "pays" | "contact" | "email" | "telephone" | "adresse" | "codePostal" | "ville" | "ice" | "identifiantFiscal" | "siren" | "tvaIntra" | "notes", string | null>> & { delaiPaiement?: number | null; actif?: boolean };

export function ClientForm({ id = null, valeurs: v, delaiDefaut }: { id?: string | null; valeurs: Valeurs; delaiDefaut: number }) {
  const [pays, setPays] = useState(v.pays ?? "MA");
  const [type, setType] = useState(v.type ?? "Entreprise");
  const pro = type !== "Particulier";
  const champ = (nom: keyof Valeurs, label: string, props: React.InputHTMLAttributes<HTMLInputElement> & { aide?: string; bloc?: string } = {}) => {
    const { aide, bloc, ...reste } = props;
    return <Champ label={label} aide={aide} className={bloc}><input name={nom} defaultValue={(v[nom] as string | number) ?? ""} className={inputClass} {...reste} /></Champ>;
  };
  return (
    <Carte>
      <Formulaire action={enregistrerClient.bind(null, id)} annexe={<Link href={id ? `/clients/${id}` : "/clients"} className={boutonSecondaire}>Annuler</Link>}>
        <div className="grid gap-4 sm:grid-cols-3">
          {champ("nom", "Nom ou raison sociale", { required: true, bloc: "sm:col-span-2" })}
          <Champ label="Type"><select name="type" value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>{TYPES_CLIENT.map((t) => <option key={t}>{t}</option>)}</select></Champ>
          {champ("adresse", "Adresse", { bloc: "sm:col-span-3" })}
          {champ("codePostal", "Code postal")}
          {champ("ville", "Ville")}
          <Champ label="Pays"><select name="pays" value={pays} onChange={(e) => setPays(e.target.value)} className={inputClass}>{Object.entries(PAYS_CLIENT).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Champ>
          {pro && pays === "MA" && champ("ice", "ICE", { inputMode: "numeric", aide: "15 chiffres, obligatoire pour facturer." })}
          {pro && pays === "MA" && champ("identifiantFiscal", "Identifiant fiscal (IF)")}
          {pro && pays === "FR" && champ("siren", "SIREN", { inputMode: "numeric", aide: "9 chiffres, obligatoire pour facturer." })}
          {pro && pays !== "MA" && champ("tvaIntra", "TVA intracommunautaire")}
          {champ("contact", "Contact")}
          {champ("email", "Email", { type: "email" })}
          {champ("telephone", "Téléphone", { type: "tel" })}
          {champ("delaiPaiement", "Délai de paiement (jours)", { type: "number", min: 0, max: 180, placeholder: String(delaiDefaut) })}
          <Champ label="État"><select name="actif" defaultValue={v.actif === false ? "non" : "oui"} className={inputClass}><option value="oui">Actif</option><option value="non">Archivé</option></select></Champ>
        </div>
        <Champ label="Notes internes"><textarea name="notes" rows={3} defaultValue={v.notes ?? ""} className={inputClass} /></Champ>
      </Formulaire>
    </Carte>
  );
}
