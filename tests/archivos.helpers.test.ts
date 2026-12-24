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

describe("resolverTipoArchivo mantiene el rechazo de extensiones desconocidas", () => {
  it.each([
    ["application/octet-stream", "virus.exe", "application/octet-stream"],
    ["", "notas.xyz", ""]
  ])("no deduce un tipo permitido para %s con %s", (mime, nombre, esperado) => {
    const resuelto = resolverTipoArchivo(mime, nombre);
    expect(resuelto).toBe(esperado);
    expect(tipoPermitido(resuelto)).toBe(false);
  });
});
