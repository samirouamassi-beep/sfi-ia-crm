import * as Location from "expo-location";

export async function lirePosition(): Promise<{ lat: number; lng: number }> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error("Localisation refusée. Vous pouvez l'autoriser dans les réglages du téléphone.");
  try {
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: coords.latitude, lng: coords.longitude };
  } catch {
    throw new Error("Position indisponible. Vérifiez que la localisation est activée.");
  }
}
