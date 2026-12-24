const CLAVE_SILENCIO = "pocketrol.sonido.silenciado";
const CLAVE_MUSICA_SILENCIO = "pocketrol.musica.silenciada";
const CLAVE_MUSICA_VOLUMEN = "pocketrol.musica.volumen";
let ultimoAvisoMs = 0;

function notificarCambioMusicaLocal(): void {
  try {
    window.dispatchEvent(new CustomEvent("pocketrol:musica-local"));
  } catch {
    // Ignorar en entornos sin window/CustomEvent.
  }
}

export function estaSonidoSilenciado(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_SILENCIO) === "1";
  } catch {
    return false;
  }
}

export function establecerSonidoSilenciado(silenciado: boolean): void {
  try {
    if (silenciado) {
      window.localStorage.setItem(CLAVE_SILENCIO, "1");
    } else {
      window.localStorage.removeItem(CLAVE_SILENCIO);
    }
  } catch {
    // Ignorar errores de almacenamiento en modo privado.
  }
}

export function estaMusicaSilenciada(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_MUSICA_SILENCIO) === "1";
  } catch {
    return false;
  }
}

export function establecerMusicaSilenciada(silenciado: boolean): void {
  try {
    if (silenciado) {
      window.localStorage.setItem(CLAVE_MUSICA_SILENCIO, "1");
    } else {
      window.localStorage.removeItem(CLAVE_MUSICA_SILENCIO);
    }
  } catch {
    // Ignorar errores de almacenamiento en modo privado.
  }
  notificarCambioMusicaLocal();
}

export function obtenerVolumenMusica(): number {
  try {
    const bruto = window.localStorage.getItem(CLAVE_MUSICA_VOLUMEN);
    if (bruto === null) return 1;
    const numero = Number(bruto);
    if (!Number.isFinite(numero)) return 1;
    return Math.max(0, Math.min(1, numero));
  } catch {
    return 1;
  }
}

export function guardarVolumenMusica(volumen: number): void {
  const limpio = Number.isFinite(volumen) ? Math.max(0, Math.min(1, volumen)) : 1;
  try {
    window.localStorage.setItem(CLAVE_MUSICA_VOLUMEN, String(limpio));
  } catch {
    // Ignorar errores de almacenamiento en modo privado.
  }
  notificarCambioMusicaLocal();
}

/**
 * Aplica una curva perceptiva (exponencial) al deslizador lineal 0..1 de la
 * música de ambiente para que el rango bajo (1%–25%) sea realmente suave.
 */
export function calcularVolumenMusicaReal(nivel: number): number {
  const limpio = Number.isFinite(nivel) ? Math.max(0, Math.min(1, nivel)) : 0;
  if (limpio <= 0) return 0;
  return Math.min(1, Math.pow(limpio, 2.6));
}

/**
 * Sintetiza un breve tono leve de notificación con Web Audio API, sin depender
 * de archivos de audio externos.
 */
export function reproducirSonidoNotificacion(): void {
  if (estaSonidoSilenciado()) return;

  const ahoraMs = Date.now();
  if (ahoraMs - ultimoAvisoMs < 400) return;
  ultimoAvisoMs = ahoraMs;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const ahora = ctx.currentTime;

    const tocarNota = (frecuencia: number, inicio: number, duracion: number) => {
      const osc = ctx.createOscillator();
      const ganancia = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(frecuencia, inicio);

      ganancia.gain.setValueAtTime(0.001, inicio);
      ganancia.gain.exponentialRampToValueAtTime(0.06, inicio + 0.02);
      ganancia.gain.exponentialRampToValueAtTime(0.001, inicio + duracion);

      osc.connect(ganancia);
      ganancia.connect(ctx.destination);

      osc.start(inicio);
      osc.stop(inicio + duracion + 0.02);
    };

    tocarNota(587.33, ahora, 0.12); // Re5
    tocarNota(880, ahora + 0.09, 0.18); // La5

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 450);
  } catch {
    // Si el navegador bloquea el audio antes de la interacción, no interrumpimos la UI.
  }
}

/**
 * Reproduce un ping muy suave y breve para señalar un punto en pizarra o mapa.
 */
export function reproducirSonidoPing(): void {
  if (estaSonidoSilenciado()) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const ahora = ctx.currentTime;
    const osc = ctx.createOscillator();
    const ganancia = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(987.77, ahora);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ahora + 0.09);

    ganancia.gain.setValueAtTime(0.0008, ahora);
    ganancia.gain.exponentialRampToValueAtTime(0.032, ahora + 0.018);
    ganancia.gain.exponentialRampToValueAtTime(0.0008, ahora + 0.22);

    osc.connect(ganancia);
    ganancia.connect(ctx.destination);

    osc.start(ahora);
    osc.stop(ahora + 0.24);

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 320);
  } catch {
    // Ignorar si el navegador bloquea audio.
  }
}

const SONIDOS_GANAR_DINERO = [
  "/sonidos/dinero/ganar/ganar-1.mp3",
  "/sonidos/dinero/ganar/ganar-2.mp3",
  "/sonidos/dinero/ganar/ganar-3.mp3",
  "/sonidos/dinero/ganar/ganar-4.mp3",
  "/sonidos/dinero/ganar/ganar-5.mp3",
  "/sonidos/dinero/ganar/ganar-6.mp3"
] as const;

const SONIDOS_PERDER_DINERO = [
  "/sonidos/dinero/perder/perder-1.mp3",
  "/sonidos/dinero/perder/perder-2.mp3",
  "/sonidos/dinero/perder/perder-3.mp3",
  "/sonidos/dinero/perder/perder-4.mp3",
  "/sonidos/dinero/perder/perder-5.mp3"
] as const;

let ultimoIndiceGanar = -1;
let ultimoIndicePerder = -1;

function elegirAleatorioSinRepetir(
  lista: readonly string[],
  ultimo: number
): { ruta: string; indice: number } {
  const total = lista.length;
  let indice = Math.floor(Math.random() * total);
  if (total > 1 && indice === ultimo) {
    indice = (indice + 1 + Math.floor(Math.random() * (total - 1))) % total;
  }
  return { ruta: lista[indice], indice };
}

/**
 * Reproduce un sonido aleatorio al cambiar la divisa:
 * - `delta >= 0`: uno aleatorio de `sonidos/dinero/ganar/`.
 * - `delta < 0`: uno aleatorio de `sonidos/dinero/perder/`.
 */
export function reproducirSonidoMonedas(delta: number = 1): void {
  if (estaSonidoSilenciado()) return;

  try {
    if (typeof Audio === "undefined") return;

    let ruta: string;
    if (delta >= 0) {
      const eleccion = elegirAleatorioSinRepetir(SONIDOS_GANAR_DINERO, ultimoIndiceGanar);
      ultimoIndiceGanar = eleccion.indice;
      ruta = eleccion.ruta;
    } else {
      const eleccion = elegirAleatorioSinRepetir(SONIDOS_PERDER_DINERO, ultimoIndicePerder);
      ultimoIndicePerder = eleccion.indice;
      ruta = eleccion.ruta;
    }

    const audio = new Audio(ruta);
    audio.volume = 0.45;
    void audio.play().catch(() => undefined);
  } catch {
    // Silencioso si el navegador bloquea el audio.
  }
}

/**
 * Reproduce un sonido breve de "expirado / consumido" al gastar un objeto.
 */
export function reproducirSonidoConsumir(): void {
  if (estaSonidoSilenciado()) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const ahora = ctx.currentTime;

    const osc = ctx.createOscillator();
    const ganancia = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, ahora); // Do5
    osc.frequency.exponentialRampToValueAtTime(329.63, ahora + 0.14); // Mi4
    osc.frequency.exponentialRampToValueAtTime(196, ahora + 0.34); // Sol3

    ganancia.gain.setValueAtTime(0.001, ahora);
    ganancia.gain.exponentialRampToValueAtTime(0.06, ahora + 0.025);
    ganancia.gain.exponentialRampToValueAtTime(0.0008, ahora + 0.36);

    osc.connect(ganancia);
    ganancia.connect(ctx.destination);
    osc.start(ahora);
    osc.stop(ahora + 0.38);

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 450);
  } catch {
    // Silencioso si el navegador bloquea el audio.
  }
}
