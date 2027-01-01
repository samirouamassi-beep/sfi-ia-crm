import { router } from "expo-router";

/** Retour à l'écran d'origine, ou aux offres si l'écran a été ouvert directement par un lien. */
export const revenir = () => (router.canGoBack() ? router.back() : router.replace("/"));
