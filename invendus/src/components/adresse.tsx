import { adresseComplete, lienItineraire } from "@/lib/vues";
import { lienClass } from "./ui";

type C = { nom: string; adresse: string; codePostal: string | null; ville: string; telephone: string; latitude: number | null; longitude: number | null };
export function Adresse({ c }: { c: C }) {
  return (
    <div>
      <p>{adresseComplete(c)}</p>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        <a className={lienClass} target="_blank" rel="noreferrer" href={lienItineraire(c)}>Itinéraire</a>
        <a className={lienClass} href={`tel:${c.telephone}`}>{c.telephone}</a>
      </p>
    </div>
  );
}
