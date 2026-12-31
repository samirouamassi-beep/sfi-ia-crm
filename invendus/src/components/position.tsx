"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { boutonSecondaire } from "./ui";

const REFUS = "Position indisponible. Autorisez la localisation dans votre navigateur.";

function localiser(ok: (lat: number, lng: number) => void, ko: () => void) {
  if (!navigator.geolocation) return ko();
  navigator.geolocation.getCurrentPosition((p) => ok(p.coords.latitude, p.coords.longitude), ko, { timeout: 10_000, enableHighAccuracy: true });
}

/** Trie les offres par distance. Position arrondie à environ 100 m : elle passe dans l'adresse. */
export function AutourDeMoi() {
  const router = useRouter();
  const params = useSearchParams();
  const [message, setMessage] = useState("");
  if (params.has("lat")) return null;
  return (
    <div>
      <button
        type="button" className={`${boutonSecondaire} w-full`}
        onClick={() => {
          setMessage("Localisation…");
          localiser((lat, lng) => {
            const p = new URLSearchParams(params);
            p.set("lat", lat.toFixed(3));
            p.set("lng", lng.toFixed(3));
            setMessage("");
            router.push(`/?${p}`);
          }, () => setMessage(REFUS));
        }}
      >
        Autour de moi
      </button>
      <p aria-live="polite" className="mt-1 text-sm text-slate-600">{message}</p>
    </div>
  );
}

/** Position du commerce, relevée sur place par le commerçant. */
export function ChampPosition({ latitude, longitude }: { latitude?: number | null; longitude?: number | null }) {
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(latitude != null && longitude != null ? { lat: latitude, lng: longitude } : null);
  const [message, setMessage] = useState("");
  return (
    <div className="rounded-lg bg-brume p-3 text-sm">
      <input type="hidden" name="latitude" value={pos?.lat ?? ""} />
      <input type="hidden" name="longitude" value={pos?.lng ?? ""} />
      <p className="mb-2 text-slate-700">{pos ? "Position enregistrée : les clients voient la distance." : "Depuis votre commerce, enregistrez sa position pour apparaître dans « Autour de moi »."}</p>
      <button type="button" className={boutonSecondaire} onClick={() => { setMessage("Localisation…"); localiser((lat, lng) => { setPos({ lat, lng }); setMessage("Position relevée. Pensez à enregistrer."); }, () => setMessage(REFUS)); }}>
        {pos ? "Relever à nouveau" : "Je suis au commerce"}
      </button>
      <p aria-live="polite" className="mt-1 text-slate-600">{message}</p>
    </div>
  );
}
