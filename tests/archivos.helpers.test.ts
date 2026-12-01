import { describe, expect, it } from "vitest";
import { resolverTipoArchivo, tipoPermitido } from "../src/lib/archivos.js";

const MIMES_GENERICOS = ["application/octet-stream", ""];

const AUDIOS = [
  { nombre: "pista.mp3", tipo: "audio/mpeg" },
  { nombre: "voz.ogg", tipo: "audio/ogg" },
  { nombre: "sonido.wav", tipo: "audio/wav" }
];

describe("resolverTipoArchivo con audios y MIME genérico", () => {
  for (const mime of MIMES_GENERICOS) {
    for (const audio of AUDIOS) {
      it(`deduce ${audio.tipo} desde ${audio.nombre} con MIME ${JSON.stringify(mime)}`, () => {
        const resuelto = resolverTipoArchivo(mime, audio.nombre);
        expect(resuelto).toBe(audio.tipo);
        expect(tipoPermitido(resuelto)).toBe(true);
      });
    }
  }

  it.each([
    ["application/octet-stream", "  PISTA.MP3  ", "audio/mpeg"],
    ["", " Voz.Ogg ", "audio/ogg"],
    ["application/octet-stream", "SONIDO.WAV\t", "audio/wav"]
  ])(
    "ignora mayúsculas y espacios finales al deducir desde %s y %s",
    (mime, nombre, esperado) => {
      const resuelto = resolverTipoArchivo(mime, nombre);
      expect(resuelto).toBe(esperado);
      expect(tipoPermitido(resuelto)).toBe(true);
    }
  );
});

describe("resolverTipoArchivo conserva los MIME explícitos admitidos", () => {
  it.each([
    ["audio/mpeg", "pista.ogg", "audio/mpeg"],
    ["audio/ogg", "pista.mp3", "audio/ogg"],
    ["audio/wav", "pista.ogg", "audio/wav"],
    ["application/pdf", "pista.mp3", "application/pdf"]
  ])("conserva %s aunque el nombre sea %s", (mime, nombre, esperado) => {
    expect(resolverTipoArchivo(mime, nombre)).toBe(esperado);
    expect(tipoPermitido(resolverTipoArchivo(mime, nombre))).toBe(true);
  });
});

describe("resolverTipoArchivo no sustituye MIME explícitos no admitidos", () => {
  it.each([
    ["application/x-msdownload", "pista.mp3"],
    ["video/mp4", "voz.ogg"],
    ["application/zip", "sonido.wav"]
  ])("mantiene %s aunque la extensión sea de audio (%s)", (mime, nombre) => {
    const resuelto = resolverTipoArchivo(mime, nombre);
    expect(resuelto).toBe(mime);
    expect(tipoPermitido(resuelto)).toBe(false);
  });
});

describe("resolverTipoArchivo mantiene el rechazo de extensiones desconocidas", () => {
  it.each([
    ["application/octet-stream", "virus.exe", "application/octet-stream"],
    ["application/octet-stream", "VIRUS.EXE", "application/octet-stream"],
    ["", "notas.xyz", ""],
    ["application/octet-stream", "pista.mp3.exe", "application/octet-stream"]
  ])("no deduce un tipo permitido para %s con %s", (mime, nombre, esperado) => {
    const resuelto = resolverTipoArchivo(mime, nombre);
    expect(resuelto).toBe(esperado);
    expect(tipoPermitido(resuelto)).toBe(false);
  });
});

describe("resolverTipoArchivo sigue resolviendo los PDF existentes", () => {
  it.each([
    ["application/octet-stream", "reglas.pdf", "application/pdf"],
    ["", "REGLAS.PDF ", "application/pdf"],
    ["application/pdf", "reglas.pdf", "application/pdf"]
  ])("resuelve %s con %s", (mime, nombre, esperado) => {
    const resuelto = resolverTipoArchivo(mime, nombre);
    expect(resuelto).toBe(esperado);
    expect(tipoPermitido(resuelto)).toBe(true);
  });
});
