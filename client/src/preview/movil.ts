import { useEffect, useState } from "react";

export const MEDIA_QUERY_MOVIL =
  "(max-width: 768px), (max-width: 960px) and (max-height: 540px)";

export function esDispositivoMovil(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(MEDIA_QUERY_MOVIL).matches;
}

export function useEsDispositivoMovil(): boolean {
  const [esMovil, setEsMovil] = useState<boolean>(esDispositivoMovil);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia(MEDIA_QUERY_MOVIL);
    const alCambiar = (evento: MediaQueryListEvent) => {
      setEsMovil(evento.matches);
    };
    setEsMovil(mq.matches);
    mq.addEventListener("change", alCambiar);
    return () => mq.removeEventListener("change", alCambiar);
  }, []);

  return esMovil;
}
