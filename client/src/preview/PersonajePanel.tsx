import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ChangeEvent, FormEvent } from "react";
import { ArrowLeft, FileText, Pencil, Plus, Trash2, Upload, User, X } from "lucide-react";
import { archivosApi } from "../api/archivos.api";
import type {
  PersonajeJugadorMesa,
  PersonajeNotaTablero,
  PublicArchivo
} from "../api/types";
import { describeError } from "../presentation/errorMessages";
import { VisorArchivo } from "../presentation/components/VisorArchivo";
import type { ArchivoParaVisor } from "../presentation/components/VisorArchivo";
import { DocumentoVisorModal } from "./Archivador";
import { RecorteRetratoModal } from "./RecorteRetratoModal";
import { infoFormatoArchivo } from "./calibracion";

export type ActualizacionPersonaje = {
  retratoArchivoId?: string | null;
  fichaArchivoId?: string | null;
  fichaNombre?: string | null;
  pdfs?: { archivoId: string; nombre: string }[];
  notas?: string;
  notasTablero?: PersonajeNotaTablero[];
};

export interface PersonajePanelProps {
  mesaId?: string;
  onVolver: () => void;
  personaje?: PersonajeJugadorMesa | null;
  onActualizarPersonaje?: (
    datos: ActualizacionPersonaje
  ) => Promise<void> | void;
  apodoActual?: string;
  onActualizarApodo?: (apodo: string) => Promise<void> | void;
  colorJugador?: string;
  nombreJugador?: string;
  archivosDisponibles?: PublicArchivo[];
  onArchivosCambio?: (archivos: PublicArchivo[]) => void;
}

const ACEPTADOS =
  ".pdf,image/png,image/jpeg,image/gif,image/webp,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,.txt,.md,.json,.csv,text/markdown,application/json,text/csv";
const ACEPTADOS_IMAGEN = "image/png,image/jpeg,image/gif,image/webp";

const PERSONAJE_VACIO: PersonajeJugadorMesa = {
  retratoArchivoId: null,
  fichaArchivoId: null,
  fichaNombre: null,
  pdfs: [],
  notas: "",
  notasTablero: []
};

const ICONOS_NOTA_PJ = [
  "🏠",
  "⚔️",
  "🛡️",
  "✨",
  "📜",
  "🧪",
  "💰",
  "🗺️",
  "👥",
  "🐾",
  "🔑",
  "📝",
  "👑",
  "🔥",
  "🎒",
  "📖"
] as const;

const COLORES_NOTA_PJ = [
  "#e8c56a",
  "#6fb7ff",
  "#96fbc7",
  "#f4978e",
  "#c792ea",
  "#ffb86c",
  "#80cbc4",
  "#f7ffae"
] as const;

export function inferirVistaPorNombre(nombre: string): string {
  const lower = nombre.toLowerCase();
  if (lower.endsWith(".pdf")) return "pdf";
  if (/\.(png|jpe?g|gif|webp)$/.test(lower)) return "imagen";
  if (lower.endsWith(".docx")) return "docx";
  if (lower.endsWith(".doc")) return "doc";
  return "texto";
}

const SEP_NOTAS_RAPIDAS = "\n<!--pj-nota-2-->\n";

function dividirNotasRapidas(texto: string): [string, string] {
  const idx = texto.indexOf(SEP_NOTAS_RAPIDAS);
  if (idx === -1) return [texto, ""];
  return [texto.slice(0, idx), texto.slice(idx + SEP_NOTAS_RAPIDAS.length)];
}

function unirNotasRapidas(l1: string, l2: string): string {
  if (!l2) return l1;
  return `${l1}${SEP_NOTAS_RAPIDAS}${l2}`;
}

export function PersonajePanel({
  mesaId,
  onVolver,
  personaje,
  onActualizarPersonaje,
  apodoActual = "",
  onActualizarApodo,
  colorJugador,
  nombreJugador,
  archivosDisponibles,
  onArchivosCambio
}: PersonajePanelProps) {
  const [archivos, setArchivos] = useState<PublicArchivo[]>(
    archivosDisponibles ?? []
  );
  const [subiendo, setSubiendo] = useState(false);
  const [guardandoPj, setGuardandoPj] = useState(false);
  const [guardandoApodo, setGuardandoApodo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visor, setVisor] = useState<
    | PublicArchivo
    | { id: string; nombre: string; tipo?: string; vista: string; url?: string }
    | null
  >(null);

  const [pjLocal, setPjLocal] = useState<PersonajeJugadorMesa>(
    personaje ?? PERSONAJE_VACIO
  );
  const [notasLocal, setNotasLocal] = useState(personaje?.notas ?? "");
  const [apodoLocal, setApodoLocal] = useState(apodoActual);
  const [notaModal, setNotaModal] = useState<{
    id: string | null;
    titulo: string;
    texto: string;
    icono: string;
    color: string;
    editandoMeta: boolean;
  } | null>(null);
  const [notaRapida1, notaRapida2] = dividirNotasRapidas(notasLocal);
  const [archivoParaRecortar, setArchivoParaRecortar] = useState<File | null>(
    null
  );
  const [retratoLocalUrl, setRetratoLocalUrl] = useState<string | null>(null);

  const selectorRetrato = useRef<HTMLInputElement>(null);
  const selectorFicha = useRef<HTMLInputElement>(null);
  const selectorPdfExtra = useRef<HTMLInputElement>(null);
  const onArchivosCambioRef = useRef(onArchivosCambio);
  onArchivosCambioRef.current = onArchivosCambio;
  const archivosRef = useRef(archivos);

  useEffect(() => {
    archivosRef.current = archivos;
  }, [archivos]);

  useEffect(() => {
    if (personaje !== undefined) {
      const siguiente = personaje ?? PERSONAJE_VACIO;
      setPjLocal(siguiente);
      setNotasLocal(siguiente.notas ?? "");
    }
  }, [personaje]);

  useEffect(() => {
    setApodoLocal(apodoActual);
  }, [apodoActual]);

  useEffect(() => {
    if (archivosDisponibles !== undefined) {
      setArchivos(archivosDisponibles);
    }
  }, [archivosDisponibles]);

  useEffect(() => {
    if (archivosDisponibles !== undefined) return;
    let activo = true;
    const esPreview =
      new URLSearchParams(window.location.search).get("preview") === "1";

    archivosApi
      .listar(mesaId)
      .then(lista => {
        if (!activo) return;
        setArchivos(lista);
        onArchivosCambioRef.current?.(lista);
      })
      .catch(fallo => {
        if (!activo || esPreview) return;
        setError(describeError(fallo));
      });

    return () => {
      activo = false;
    };
  }, [mesaId, archivosDisponibles]);

  useEffect(() => {
    return () => {
      if (retratoLocalUrl) {
        URL.revokeObjectURL(retratoLocalUrl);
      }
    };
  }, [retratoLocalUrl]);

  const refrescarArchivos = useCallback(async () => {
    const esPreview =
      new URLSearchParams(window.location.search).get("preview") === "1";
    try {
      const lista = await archivosApi.listar(mesaId);
      setArchivos(lista);
      onArchivosCambioRef.current?.(lista);
    } catch (fallo) {
      if (!esPreview) {
        setError(describeError(fallo));
      }
    }
  }, [mesaId]);

  const alGuardarArchivo = useCallback(
    (actualizado: PublicArchivo) => {
      const base = archivosRef.current;
      const existe = base.some(item => item.id === actualizado.id);
      const siguiente = existe
        ? base.map(item => (item.id === actualizado.id ? actualizado : item))
        : [actualizado, ...base];
      archivosRef.current = siguiente;
      setArchivos(siguiente);
      onArchivosCambioRef.current?.(siguiente);
      void refrescarArchivos();
    },
    [refrescarArchivos]
  );

  async function guardarPersonaje(datos: ActualizacionPersonaje): Promise<void> {
    setPjLocal(prev => ({
      ...prev,
      ...datos,
      pdfs: datos.pdfs ?? prev.pdfs,
      notas: datos.notas ?? prev.notas,
      notasTablero: datos.notasTablero ?? prev.notasTablero ?? []
    }));
    if (!onActualizarPersonaje) return;
    setGuardandoPj(true);
    setError(null);
    try {
      await onActualizarPersonaje(datos);
    } catch (fallo) {
      setError(describeError(fallo));
    } finally {
      setGuardandoPj(false);
    }
  }

  async function guardarApodoSiCambio(): Promise<void> {
    if (!onActualizarApodo) return;
    const limpio = apodoLocal.trim().slice(0, 24);
    const anterior = apodoActual.trim().slice(0, 24);
    if (limpio === anterior) return;
    setGuardandoApodo(true);
    setError(null);
    try {
      await onActualizarApodo(limpio);
    } catch (fallo) {
      setError(describeError(fallo));
    } finally {
      setGuardandoApodo(false);
    }
  }

  function alEnviarApodo(evento: FormEvent): void {
    evento.preventDefault();
    void guardarApodoSiCambio();
  }

  function abrirArchivoPj(archivoId: string, nombreFallback?: string | null): void {
    const encontrado = archivos.find(a => a.id === archivoId);
    if (encontrado) {
      setVisor(encontrado);
      return;
    }
    const nombre = nombreFallback ?? "Documento";
    setVisor({
      id: archivoId,
      nombre,
      vista: inferirVistaPorNombre(nombre)
    });
  }

  function alElegirRetrato(evento: ChangeEvent<HTMLInputElement>): void {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    setArchivoParaRecortar(archivo);
  }

  async function alConfirmarRecorteRetrato(
    archivoRecortado: File
  ): Promise<void> {
    setArchivoParaRecortar(null);
    setSubiendo(true);
    setError(null);
    const esPreview =
      new URLSearchParams(window.location.search).get("preview") === "1";

    try {
      const subido = await archivosApi.subir(archivoRecortado, mesaId);
      setRetratoLocalUrl(null);
      await refrescarArchivos();
      await guardarPersonaje({ retratoArchivoId: subido.id });
    } catch (fallo) {
      if (esPreview) {
        const localUrl = URL.createObjectURL(archivoRecortado);
        setRetratoLocalUrl(localUrl);
        await guardarPersonaje({ retratoArchivoId: null });
      } else {
        setError(describeError(fallo));
      }
    } finally {
      setSubiendo(false);
    }
  }

  async function quitarRetrato(): Promise<void> {
    setRetratoLocalUrl(null);
    await guardarPersonaje({ retratoArchivoId: null });
  }

  async function alSubirFichaPrincipal(
    evento: ChangeEvent<HTMLInputElement>
  ): Promise<void> {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;

    setSubiendo(true);
    setError(null);
    try {
      const subido = await archivosApi.subir(archivo, mesaId);
      await refrescarArchivos();
      await guardarPersonaje({
        fichaArchivoId: subido.id,
        fichaNombre: subido.nombre
      });
    } catch (fallo) {
      setError(describeError(fallo));
    } finally {
      setSubiendo(false);
    }
  }

  async function alSeleccionarFicha(archivoId: string): Promise<void> {
    if (!archivoId) {
      await guardarPersonaje({ fichaArchivoId: null, fichaNombre: null });
      return;
    }
    const elegido = archivos.find(a => a.id === archivoId);
    await guardarPersonaje({
      fichaArchivoId: archivoId,
      fichaNombre: elegido?.nombre ?? "Ficha de personaje"
    });
  }

  async function alAgregarPdfExtra(archivoId: string): Promise<void> {
    if (!archivoId) return;
    if (pjLocal.pdfs.some(p => p.archivoId === archivoId)) return;
    const elegido = archivos.find(a => a.id === archivoId);
    const siguientes = [
      ...pjLocal.pdfs,
      { archivoId, nombre: elegido?.nombre ?? "Documento.pdf" }
    ];
    await guardarPersonaje({ pdfs: siguientes });
  }

  async function alSubirPdfExtra(
    evento: ChangeEvent<HTMLInputElement>
  ): Promise<void> {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;

    setSubiendo(true);
    setError(null);
    try {
      const subido = await archivosApi.subir(archivo, mesaId);
      await refrescarArchivos();
      const siguientes = [
        ...pjLocal.pdfs,
        { archivoId: subido.id, nombre: subido.nombre }
      ];
      await guardarPersonaje({ pdfs: siguientes });
    } catch (fallo) {
      setError(describeError(fallo));
    } finally {
      setSubiendo(false);
    }
  }

  async function quitarPdfExtra(archivoId: string): Promise<void> {
    const siguientes = pjLocal.pdfs.filter(p => p.archivoId !== archivoId);
    await guardarPersonaje({ pdfs: siguientes });
  }

  async function guardarNotasSiCambiaron(): Promise<void> {
    if (notasLocal === pjLocal.notas) return;
    await guardarPersonaje({ notas: notasLocal });
  }

  const archivoFicha = pjLocal.fichaArchivoId
    ? archivos.find(a => a.id === pjLocal.fichaArchivoId)
    : undefined;
  const vistaFicha =
    archivoFicha?.vista ?? inferirVistaPorNombre(pjLocal.fichaNombre ?? "");
  const formatoFicha = infoFormatoArchivo(vistaFicha);
  const fichaParaVisor: ArchivoParaVisor | null = pjLocal.fichaArchivoId
    ? archivoFicha ?? {
        id: pjLocal.fichaArchivoId,
        nombre: pjLocal.fichaNombre ?? "Ficha de personaje",
        vista: vistaFicha
      }
    : null;
  const pdfsDisponibles = archivos.filter(
    a =>
      a.vista !== "imagen" &&
      !pjLocal.pdfs.some(p => p.archivoId === a.id)
  );
  const retratoSrc =
    retratoLocalUrl ??
    (pjLocal.retratoArchivoId
      ? archivosApi.url(pjLocal.retratoArchivoId)
      : null);
  const apodoModificado =
    apodoLocal.trim().slice(0, 24) !== apodoActual.trim().slice(0, 24);

  return (
    <div className="archivador-page">
      <div className="archivador-fondo" aria-hidden="true" />

      <header className="archivador-barra">
        <button type="button" className="archivador-btn" onClick={onVolver}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Volver</span>
        </button>

        <h1
          className="archivador-titulo pj-titulo"
          style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}
        >
          {colorJugador && (
            <span
              className="pj-titulo-dot"
              style={{ background: colorJugador }}
              aria-hidden="true"
            />
          )}
          <span>Personaje (PJ)</span>
        </h1>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {(guardandoPj || guardandoApodo) && (
            <span className="archivador-pj-estado">Guardando…</span>
          )}
        </div>
      </header>

      <div className="archivador-contenido pj-contenido">
        {error && <p className="archivador-error">{error}</p>}

        <div className="pj-split-layout">
          <section
            className="archivador-seccion archivador-pj-seccion pj-col-izq"
            aria-label="Personaje (PJ)"
          >
          <div className="archivador-seccion-cabecera">
            <h2>{nombreJugador ? `Personaje de ${nombreJugador}` : "Ficha privada de personaje"}</h2>
          </div>

          <form
            onSubmit={alEnviarApodo}
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-end",
              gap: "8px",
              marginBottom: "14px"
            }}
          >
            <label
              className="archivador-pj-etiqueta"
              style={{ flex: "1 1 220px", margin: 0 }}
            >
              Nombre del personaje (Apodo)
              <input
                type="text"
                className="archivador-pj-select"
                maxLength={24}
                value={apodoLocal}
                placeholder="Nombre de personaje (opcional)…"
                onChange={evento => setApodoLocal(evento.target.value)}
                onBlur={() => void guardarApodoSiCambio()}
                disabled={!onActualizarApodo || guardandoApodo}
                style={{ width: "100%", marginTop: "6px" }}
              />
            </label>
            {onActualizarApodo && (
              <button
                type="submit"
                className="archivador-pj-notas-btn"
                disabled={guardandoApodo || !apodoModificado}
              >
                {guardandoApodo ? "Guardando…" : "Guardar nombre"}
              </button>
            )}
          </form>

          <input
            ref={selectorRetrato}
            type="file"
            accept={ACEPTADOS_IMAGEN}
            className="archivador-input"
            onChange={alElegirRetrato}
          />
          <input
            ref={selectorFicha}
            type="file"
            accept={ACEPTADOS}
            className="archivador-input"
            onChange={alSubirFichaPrincipal}
          />
          <input
            ref={selectorPdfExtra}
            type="file"
            accept=".pdf,application/pdf"
            className="archivador-input"
            onChange={alSubirPdfExtra}
          />

          <div className="archivador-pj-cuerpo">
            <div className="archivador-pj-retrato-bloque">
              <div className="archivador-pj-retrato-marco">
                {retratoSrc ? (
                  <img
                    src={retratoSrc}
                    alt="Retrato del personaje"
                    className="archivador-pj-retrato-img"
                  />
                ) : (
                  <div className="archivador-pj-retrato-vacio">
                    <User size={28} aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="archivador-pj-retrato-acciones">
                <button
                  type="button"
                  className="archivador-pj-retrato-btn"
                  onClick={() => selectorRetrato.current?.click()}
                  disabled={subiendo}
                >
                  <Upload size={12} aria-hidden="true" />
                  <span>{retratoSrc ? "Cambiar retrato" : "Subir retrato"}</span>
                </button>
                {retratoSrc && (
                  <button
                    type="button"
                    className="archivador-pj-retrato-quitar"
                    onClick={() => void quitarRetrato()}
                    title="Quitar retrato"
                    aria-label="Quitar retrato"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="archivador-pj-ficha-bloque">
              <span className="archivador-pj-etiqueta">
                Ficha principal (privada)
              </span>

              {pjLocal.fichaArchivoId ? (
                <div className="archivador-pj-ficha-fila">
                  <button
                    type="button"
                    className="archivador-pj-ficha-card"
                    onClick={() =>
                      abrirArchivoPj(
                        pjLocal.fichaArchivoId!,
                        pjLocal.fichaNombre
                      )
                    }
                    title="Abrir ficha de personaje"
                  >
                    {formatoFicha.clase === "audio" ? (
                      <img
                        src="/vinilo-audio.png"
                        alt="Audio"
                        className="ficha-doc-vinilo mini"
                        draggable={false}
                      />
                    ) : (
                      <span
                        className={`ficha-doc-hoja mini ${formatoFicha.clase}`}
                        style={{ "--doc-color": formatoFicha.color } as CSSProperties}
                      >
                        {formatoFicha.codigo}
                      </span>
                    )}
                    <span className="archivador-pj-ficha-info">
                      <span className="archivador-pj-ficha-nombre">
                        {pjLocal.fichaNombre ??
                          archivoFicha?.nombre ??
                          "Ficha de personaje"}
                      </span>
                      <span className="archivador-pj-ficha-sub">
                        Vista previa activa a la derecha (clic para modal)
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="archivador-pj-ficha-quitar"
                    onClick={() => void alSeleccionarFicha("")}
                    title="Quitar ficha principal"
                    aria-label="Quitar ficha principal"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div className="archivador-pj-ficha-selector">
                  <select
                    className="archivador-pj-select"
                    value=""
                    aria-label="Seleccionar ficha principal de mis archivos"
                    onChange={evento =>
                      void alSeleccionarFicha(evento.target.value)
                    }
                  >
                    <option value="">Elegir de mis archivos…</option>
                    {archivos.map(archivo => (
                      <option key={archivo.id} value={archivo.id}>
                        {archivo.nombre}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="archivador-pj-subir-btn"
                    onClick={() => selectorFicha.current?.click()}
                    disabled={subiendo}
                  >
                    <Plus size={12} aria-hidden="true" />
                    <span>Subir ficha</span>
                  </button>
                </div>
              )}

              <div className="archivador-pj-pdfs-bloque">
                <span className="archivador-pj-etiqueta">
                  PDFs adicionales (privados)
                </span>
                <div className="archivador-pj-pdfs-fila">
                  {pjLocal.pdfs.map(pdf => (
                    <div key={pdf.archivoId} className="archivador-pj-pdf-item">
                      <button
                        type="button"
                        className="archivador-pj-pdf-chip"
                        onClick={() =>
                          abrirArchivoPj(pdf.archivoId, pdf.nombre)
                        }
                        title={`Abrir ${pdf.nombre}`}
                      >
                        <FileText size={13} aria-hidden="true" />
                        <span>{pdf.nombre}</span>
                      </button>
                      <button
                        type="button"
                        className="archivador-pj-pdf-quitar"
                        onClick={() => void quitarPdfExtra(pdf.archivoId)}
                        title={`Desvincular ${pdf.nombre}`}
                        aria-label={`Desvincular ${pdf.nombre}`}
                      >
                        <X size={11} aria-hidden="true" />
                      </button>
                    </div>
                  ))}

                  <select
                    className="archivador-pj-pdf-agregar"
                    value=""
                    aria-label="Adjuntar PDF adicional"
                    onChange={evento =>
                      void alAgregarPdfExtra(evento.target.value)
                    }
                  >
                    <option value="">+ PDF de archivos…</option>
                    {pdfsDisponibles.map(archivo => (
                      <option key={archivo.id} value={archivo.id}>
                        {archivo.nombre}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="archivador-pj-pdf-subir"
                    onClick={() => selectorPdfExtra.current?.click()}
                    disabled={subiendo}
                    title="Subir nuevo PDF"
                    aria-label="Subir nuevo PDF"
                  >
                    <Plus size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="archivador-pj-notas-bloque">
            <span className="archivador-pj-etiqueta">
              Notas rápidas
            </span>
            <div className="pj-notas-rapidas-lista">
              <textarea
                className="archivador-pj-notas pj-nota-rapida-cuadro"
                rows={4}
                value={notaRapida1}
                placeholder="Rasgos, objetivos, estado…"
                aria-label="Nota rápida 1"
                onChange={evento =>
                  setNotasLocal(unirNotasRapidas(evento.target.value, notaRapida2))
                }
                onBlur={() => void guardarNotasSiCambiaron()}
              />
              <textarea
                className="archivador-pj-notas pj-nota-rapida-cuadro"
                rows={4}
                value={notaRapida2}
                placeholder="Recordatorios, pistas rápidas…"
                aria-label="Nota rápida 2"
                onChange={evento =>
                  setNotasLocal(unirNotasRapidas(notaRapida1, evento.target.value))
                }
                onBlur={() => void guardarNotasSiCambiaron()}
              />
            </div>
            {notasLocal !== pjLocal.notas && (
              <button
                type="button"
                className="archivador-pj-notas-btn"
                onClick={() => void guardarNotasSiCambiaron()}
                disabled={guardandoPj}
              >
                Guardar notas
              </button>
            )}
          </div>

          <div className="pj-tablero-notas-bloque">
            <span className="archivador-pj-etiqueta">
              Tablero de notas
            </span>
            <div className="pj-tablero-notas-grid">
              {(pjLocal.notasTablero ?? []).map(nota => (
                <button
                  key={nota.id}
                  type="button"
                  className="pj-nota-cuadro"
                  style={
                    {
                      "--pj-nota-color": nota.color
                    } as CSSProperties
                  }
                  onClick={() =>
                    setNotaModal({
                      id: nota.id,
                      titulo: nota.titulo,
                      texto: nota.texto,
                      icono: nota.icono,
                      color: nota.color,
                      editandoMeta: false
                    })
                  }
                  title={`Abrir nota: ${nota.titulo}`}
                >
                  <span className="pj-nota-cuadro-icono" aria-hidden="true">
                    {nota.icono}
                  </span>
                  <span className="pj-nota-cuadro-titulo">{nota.titulo}</span>
                </button>
              ))}

              <button
                type="button"
                className="pj-nota-cuadro pj-nota-cuadro-nueva"
                onClick={() =>
                  setNotaModal({
                    id: null,
                    titulo: "",
                    texto: "",
                    icono: ICONOS_NOTA_PJ[0],
                    color: COLORES_NOTA_PJ[0],
                    editandoMeta: true
                  })
                }
                title="Crear nueva nota privada"
              >
                <Plus size={22} aria-hidden="true" />
                <span className="pj-nota-cuadro-titulo">Nueva nota</span>
              </button>
            </div>
          </div>
          </section>

          <div className="pj-col-der">
            <div className="pj-visor-contenedor">
              {fichaParaVisor ? (
                <VisorArchivo
                  embebido
                  archivo={fichaParaVisor}
                  onCerrar={() => {}}
                  onGuardado={alGuardarArchivo}
                />
              ) : (
                <div className="pj-visor-vacio">
                  <FileText size={42} aria-hidden="true" />
                  <p>
                    Selecciona o sube tu ficha principal (PDF o Word) para verla
                    aquí en grande
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {notaModal && (
        <div
          className="pj-nota-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={notaModal.id ? "Editar nota privada" : "Nueva nota privada"}
          onClick={evento => {
            if (evento.target === evento.currentTarget) setNotaModal(null);
          }}
        >
          <div
            className="pj-nota-modal"
            style={{ "--pj-nota-color": notaModal.color } as CSSProperties}
          >
            <div className="pj-nota-modal-cabecera">
              <h3>
                <span aria-hidden="true">{notaModal.icono}</span>{" "}
                {notaModal.id
                  ? notaModal.titulo || "Nota privada"
                  : "Nueva nota privada"}
              </h3>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                {notaModal.id && (
                  <button
                    type="button"
                    className={`pj-nota-lapiz-btn${notaModal.editandoMeta ? " activo" : ""}`}
                    onClick={() =>
                      setNotaModal(prev =>
                        prev ? { ...prev, editandoMeta: !prev.editandoMeta } : null
                      )
                    }
                    title="Cambiar título, icono o color"
                    aria-label="Cambiar título, icono o color"
                  >
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  className="archivador-pj-ficha-quitar"
                  onClick={() => setNotaModal(null)}
                  aria-label="Cerrar"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            </div>

            {notaModal.editandoMeta && (
              <>
                <label className="archivador-pj-etiqueta">
                  Título
                  <input
                    type="text"
                    className="archivador-pj-select"
                    maxLength={60}
                    value={notaModal.titulo}
                    placeholder="Ej. Casa, Armas, Pistas, Contactos…"
                    onChange={e =>
                      setNotaModal(prev => (prev ? { ...prev, titulo: e.target.value } : null))
                    }
                    autoFocus={!notaModal.id}
                    style={{ width: "100%", marginTop: "6px" }}
                  />
                </label>

                <div className="pj-nota-selector-grupo">
                  <span className="archivador-pj-etiqueta">Icono</span>
                  <div className="pj-nota-iconos-grid">
                    {ICONOS_NOTA_PJ.map(ic => (
                      <button
                        key={ic}
                        type="button"
                        className={`pj-nota-icono-btn${notaModal.icono === ic ? " activo" : ""}`}
                        onClick={() =>
                          setNotaModal(prev => (prev ? { ...prev, icono: ic } : null))
                        }
                        aria-label={`Elegir icono ${ic}`}
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pj-nota-selector-grupo">
                  <span className="archivador-pj-etiqueta">Color</span>
                  <div className="pj-nota-colores-fila">
                    {COLORES_NOTA_PJ.map(col => (
                      <button
                        key={col}
                        type="button"
                        className={`pj-nota-color-btn${notaModal.color === col ? " activo" : ""}`}
                        style={{ background: col }}
                        onClick={() =>
                          setNotaModal(prev => (prev ? { ...prev, color: col } : null))
                        }
                        aria-label={`Elegir color ${col}`}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            <label className="archivador-pj-etiqueta">
              {notaModal.editandoMeta ? "Contenido" : ""}
              <textarea
                className="archivador-pj-notas"
                rows={notaModal.editandoMeta ? 5 : 9}
                value={notaModal.texto}
                placeholder="Escribe aquí tus notas privadas…"
                onChange={e =>
                  setNotaModal(prev => (prev ? { ...prev, texto: e.target.value } : null))
                }
                autoFocus={Boolean(notaModal.id && !notaModal.editandoMeta)}
                style={{ width: "100%", marginTop: notaModal.editandoMeta ? "6px" : "0" }}
              />
            </label>

            <div className="pj-nota-modal-acciones">
              {notaModal.id && (
                <button
                  type="button"
                  className="pj-nota-btn-borrar"
                  disabled={guardandoPj}
                  onClick={() => {
                    const idBorrar = notaModal.id;
                    const siguientes = (pjLocal.notasTablero ?? []).filter(
                      n => n.id !== idBorrar
                    );
                    setNotaModal(null);
                    void guardarPersonaje({ notasTablero: siguientes });
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Eliminar</span>
                </button>
              )}
              <div style={{ marginLeft: "auto", display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  className="archivador-pj-notas-btn"
                  onClick={() => setNotaModal(null)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="archivador-pj-subir-btn"
                  disabled={guardandoPj || !notaModal.titulo.trim()}
                  onClick={() => {
                    const tituloLimpio = notaModal.titulo.trim();
                    if (!tituloLimpio) return;
                    const listaActual = pjLocal.notasTablero ?? [];
                    const nuevaNota: PersonajeNotaTablero = {
                      id:
                        notaModal.id ??
                        (typeof crypto !== "undefined" && "randomUUID" in crypto
                          ? crypto.randomUUID()
                          : `pj-nota-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
                      titulo: tituloLimpio,
                      texto: notaModal.texto,
                      icono: notaModal.icono,
                      color: notaModal.color
                    };
                    const siguientes = notaModal.id
                      ? listaActual.map(n => (n.id === notaModal.id ? nuevaNota : n))
                      : [...listaActual, nuevaNota];
                    setNotaModal(null);
                    void guardarPersonaje({ notasTablero: siguientes });
                  }}
                >
                  Guardar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {visor && (
        <DocumentoVisorModal
          archivo={visor}
          onCerrar={() => setVisor(null)}
        />
      )}
      {archivoParaRecortar && (
        <RecorteRetratoModal
          archivo={archivoParaRecortar}
          onCancelar={() => setArchivoParaRecortar(null)}
          onConfirmar={archivoRecortado =>
            void alConfirmarRecorteRetrato(archivoRecortado)
          }
        />
      )}
    </div>
  );
}
