import { esUuid } from "../lib/archivos.js";

/** ESPERA: la mesa está en la recepción; EN_CURSO: el máster ya la ha empezado. */
export type EstadoMesa = "ESPERA" | "EN_CURSO";

export interface ImagenMesa {
  id: string;
  titulo: string | null;
}

export interface PistaMusicaMesa {
  archivoId: string;
  nombre: string;
}

export interface MusicaAmbienteMesa {
  pistas: PistaMusicaMesa[];
  indiceActual: number;
  reproduciendo: boolean;
  loop: boolean;
  aleatorio: boolean;
  volumenMaster: number;
}

export const MAX_PISTAS_MUSICA_MESA = 30;

export function sanitizarMusicaAmbiente(raw: unknown): MusicaAmbienteMesa | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const pistasRaw = Array.isArray(obj.pistas) ? obj.pistas : [];
  const pistas: PistaMusicaMesa[] = [];
  for (const item of pistasRaw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const pista = item as Record<string, unknown>;
    const archivoId = typeof pista.archivoId === "string" ? pista.archivoId.trim() : "";
    if (!esUuid(archivoId)) continue;
    const rawNombre = typeof pista.nombre === "string" ? pista.nombre.trim() : "";
    const nombre = rawNombre.slice(0, 180) || "Pista";
    pistas.push({ archivoId, nombre });
    if (pistas.length >= MAX_PISTAS_MUSICA_MESA) break;
  }

  const maxIndice = Math.max(0, pistas.length - 1);
  const rawIndice =
    typeof obj.indiceActual === "number" && Number.isFinite(obj.indiceActual)
      ? Math.trunc(obj.indiceActual)
      : 0;
  const indiceActual = pistas.length === 0 ? 0 : Math.max(0, Math.min(maxIndice, rawIndice));

  const reproduciendo = pistas.length > 0 && Boolean(obj.reproduciendo);
  const loop = typeof obj.loop === "boolean" ? obj.loop : true;
  const aleatorio = Boolean(obj.aleatorio);
  const rawVolumen =
    typeof obj.volumenMaster === "number" && Number.isFinite(obj.volumenMaster)
      ? obj.volumenMaster
      : 0.7;
  const volumenMaster = Math.max(0, Math.min(1, rawVolumen));

  return {
    pistas,
    indiceActual,
    reproduciendo,
    loop,
    aleatorio,
    volumenMaster
  };
}

export interface DivisaConfig {
  id: string;
  nombre: string;
  color: string;
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
export const MAX_DIVISAS_MESA = 12;

export function sanitizarDivisasConfig(raw: unknown): DivisaConfig[] {
  if (!Array.isArray(raw)) return [];
  const limpias: DivisaConfig[] = [];
  const vistos = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const rawId = typeof obj.id === "string" ? obj.id.trim() : "";
    const id = rawId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
    if (!id || vistos.has(id)) continue;

    const rawNombre = typeof obj.nombre === "string" ? obj.nombre.trim() : "";
    const nombre = rawNombre.slice(0, 24) || "Divisa";

    const rawColor = typeof obj.color === "string" ? obj.color.trim() : "";
    const color = HEX_COLOR_RE.test(rawColor) ? rawColor : "#e8c56a";

    vistos.add(id);
    limpias.push({ id, nombre, color });
    if (limpias.length >= MAX_DIVISAS_MESA) break;
  }

  return limpias;
}

export function resolverDivisasConfig(mesa: {
  divisaNombre?: string;
  divisasConfig?: DivisaConfig[];
}): DivisaConfig[] {
  if (Array.isArray(mesa.divisasConfig) && mesa.divisasConfig.length > 0) {
    return mesa.divisasConfig.map(d => ({ ...d }));
  }
  return [
    {
      id: "principal",
      nombre: mesa.divisaNombre?.trim() || "Divisa",
      color: "#e8c56a"
    }
  ];
}

export interface PersonajePdfMeta {
  archivoId: string;
  nombre: string;
}

export interface PersonajeNotaTablero {
  id: string;
  titulo: string;
  texto: string;
  icono: string;
  color: string;
}

export interface PersonajeJugadorMesa {
  retratoArchivoId: string | null;
  fichaArchivoId: string | null;
  fichaNombre: string | null;
  pdfs: PersonajePdfMeta[];
  notas: string;
  notasTablero?: PersonajeNotaTablero[];
}

export function personajeVacio(): PersonajeJugadorMesa {
  return {
    retratoArchivoId: null,
    fichaArchivoId: null,
    fichaNombre: null,
    pdfs: [],
    notas: "",
    notasTablero: []
  };
}

export function sanitizarPersonajeNotasTablero(raw: unknown): PersonajeNotaTablero[] {
  if (!Array.isArray(raw)) return [];
  const limpias: PersonajeNotaTablero[] = [];
  const vistos = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id.trim().slice(0, 80) : "";
    if (!id || vistos.has(id)) continue;
    const titulo = typeof obj.titulo === "string" ? obj.titulo.trim().slice(0, 60) : "";
    if (!titulo) continue;
    const texto = typeof obj.texto === "string" ? obj.texto.slice(0, 8000) : "";
    const icono =
      typeof obj.icono === "string" && obj.icono.trim()
        ? obj.icono.trim().slice(0, 16)
        : "📝";
    const colorRaw = typeof obj.color === "string" ? obj.color.trim() : "";
    const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw : "#e8c56a";
    vistos.add(id);
    limpias.push({ id, titulo, texto, icono, color });
    if (limpias.length >= 60) break;
  }
  return limpias;
}

export function sanitizarPersonajePdfs(raw: unknown): PersonajePdfMeta[] {
  if (!Array.isArray(raw)) return [];
  const limpios: PersonajePdfMeta[] = [];
  const vistos = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const archivoId = typeof obj.archivoId === "string" ? obj.archivoId.trim() : "";
    if (!esUuid(archivoId) || vistos.has(archivoId)) continue;
    const nombreRaw = typeof obj.nombre === "string" ? obj.nombre.trim() : "";
    const nombre = nombreRaw.slice(0, 180) || "Documento.pdf";
    vistos.add(archivoId);
    limpios.push({ archivoId, nombre });
    if (limpios.length >= 20) break;
  }
  return limpios;
}

export interface Mesa {
  id: string;
  hostId: string;
  /** Ids de los jugadores (el anfitrión no está en esta lista). */
  players: string[];
  /** Jugadores expulsados: no pueden volver a unirse a esta mesa. */
  expulsados: string[];
  /**
   * Jugador al que el anfitrión ha ofrecido el mando y todavía no ha respondido.
   * `null` cuando no hay ninguna cesión pendiente.
   */
  pendingHostId: string | null;
  /** Si el máster ya ha empezado la partida. */
  estado: EstadoMesa;
  colores: Record<string, string>;
  apodos?: Record<string, string>;
  retratosPorJugador?: Record<string, string | null>;
  /** Imagen fijada por el máster en la pizarra de la sala (Opción B). */
  imagenEscena?: ImagenMesa | null;
  /** Imagen proyectada por el máster a toda la pantalla (Opción A). */
  imagenProyectada?: ImagenMesa | null;
  /** Nombre configurable de la moneda de la mesa (por defecto "Divisa"). */
  divisaNombre?: string;
  /** Configuración de múltiples divisas de la mesa. */
  divisasConfig?: DivisaConfig[];
  /** Estado de la música ambiente de la mesa. */
  musicaAmbiente?: MusicaAmbienteMesa | null;
  /** Contraseña opcional de acceso a la sala (texto plano visible para el máster). */
  contrasena?: string | null;
  createdAt: Date;
}

export interface MesaRepository {
  findById(id: string): Promise<Mesa | undefined>;
  /**
   * Devuelve las mesas de más antigua a más reciente. Con `limite` devuelve
   * solo las N más recientes (y no todas), que es lo único que necesita la
   * cuadrícula de la recepción.
   */
  list(limite?: number): Promise<Mesa[]>;
  save(mesa: Mesa): Promise<void>;
  delete(id: string): Promise<void>;
  getPersonaje?(mesaId: string, userId: string): Promise<PersonajeJugadorMesa>;
  savePersonaje?(
    mesaId: string,
    userId: string,
    patch: Partial<PersonajeJugadorMesa>
  ): Promise<PersonajeJugadorMesa>;
}

export function createMesa(hostId: string): Mesa {
  return {
    id: crypto.randomUUID(),
    hostId,
    players: [],
    expulsados: [],
    pendingHostId: null,
    estado: "ESPERA",
    colores: {},
    apodos: {},
    retratosPorJugador: {},
    imagenEscena: null,
    imagenProyectada: null,
    musicaAmbiente: null,
    contrasena: null,
    createdAt: new Date()
  };
}

export class MemoryMesaRepository implements MesaRepository {
  private mesas = new Map<string, Mesa>();
  private personajes = new Map<string, PersonajeJugadorMesa>();

  private clavePersonaje(mesaId: string, userId: string): string {
    return `${mesaId}:${userId}`;
  }

  async findById(id: string) {
    return this.mesas.get(id);
  }

  async list(limite?: number) {
    const ordenadas = [...this.mesas.values()].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
    );

    if (limite === undefined) return ordenadas;
    if (limite <= 0) return [];
    return ordenadas.slice(-limite);
  }

  async save(mesa: Mesa) {
    this.mesas.set(mesa.id, {
      ...mesa,
      players: [...(mesa.players ?? [])],
      expulsados: [...(mesa.expulsados ?? [])],
      pendingHostId: mesa.pendingHostId ?? null,
      estado: mesa.estado ?? "ESPERA",
      colores: { ...(mesa.colores ?? {}) },
      apodos: { ...(mesa.apodos ?? {}) },
      retratosPorJugador: { ...(mesa.retratosPorJugador ?? {}) },
      imagenEscena: mesa.imagenEscena ?? null,
      imagenProyectada: mesa.imagenProyectada ?? null,
      contrasena: mesa.contrasena ?? null,
      musicaAmbiente: mesa.musicaAmbiente
        ? {
            ...mesa.musicaAmbiente,
            pistas: mesa.musicaAmbiente.pistas.map(p => ({ ...p }))
          }
        : null,
      ...(mesa.divisasConfig
        ? { divisasConfig: mesa.divisasConfig.map(d => ({ ...d })) }
        : {})
    });
  }

  async delete(id: string) {
    this.mesas.delete(id);
    const prefijo = `${id}:`;
    for (const key of this.personajes.keys()) {
      if (key.startsWith(prefijo)) {
        this.personajes.delete(key);
      }
    }
  }

  async getPersonaje(mesaId: string, userId: string): Promise<PersonajeJugadorMesa> {
    const actual = this.personajes.get(this.clavePersonaje(mesaId, userId));
    if (!actual) return personajeVacio();
    return {
      ...actual,
      pdfs: actual.pdfs.map(p => ({ ...p })),
      notasTablero: (actual.notasTablero ?? []).map(n => ({ ...n }))
    };
  }

  async savePersonaje(
    mesaId: string,
    userId: string,
    patch: Partial<PersonajeJugadorMesa>
  ): Promise<PersonajeJugadorMesa> {
    const actual = await this.getPersonaje(mesaId, userId);
    const siguiente: PersonajeJugadorMesa = {
      retratoArchivoId:
        patch.retratoArchivoId !== undefined
          ? patch.retratoArchivoId
          : actual.retratoArchivoId,
      fichaArchivoId:
        patch.fichaArchivoId !== undefined
          ? patch.fichaArchivoId
          : actual.fichaArchivoId,
      fichaNombre:
        patch.fichaNombre !== undefined ? patch.fichaNombre : actual.fichaNombre,
      pdfs:
        patch.pdfs !== undefined ? patch.pdfs.map(p => ({ ...p })) : actual.pdfs,
      notas: patch.notas !== undefined ? patch.notas : actual.notas,
      notasTablero:
        patch.notasTablero !== undefined
          ? sanitizarPersonajeNotasTablero(patch.notasTablero)
          : (actual.notasTablero ?? []).map(n => ({ ...n }))
    };
    this.personajes.set(this.clavePersonaje(mesaId, userId), siguiente);

    const mesa = this.mesas.get(mesaId);
    if (mesa) {
      mesa.retratosPorJugador = {
        ...(mesa.retratosPorJugador ?? {}),
        [userId]: siguiente.retratoArchivoId
      };
    }

    return {
      ...siguiente,
      pdfs: siguiente.pdfs.map(p => ({ ...p })),
      notasTablero: (siguiente.notasTablero ?? []).map(n => ({ ...n }))
    };
  }
}
