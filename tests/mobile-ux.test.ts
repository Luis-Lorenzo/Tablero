import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MEDIA_QUERY_MOVIL } from "../client/src/preview/movil";

function coincideMediaQueryMovil(width: number, height: number): boolean {
  const esVerticalEstrecho = width <= 768;
  const esHorizontalMovil = width <= 960 && height <= 540;
  return esVerticalEstrecho || esHorizontalMovil;
}

describe("MEDIA_QUERY_MOVIL y aislamiento de escritorio", () => {
  it("mantiene exactamente la media query canónica para vertical y horizontal", () => {
    expect(MEDIA_QUERY_MOVIL).toBe(
      "(max-width: 768px), (max-width: 960px) and (max-height: 540px)"
    );
  });

  it("clasifica correctamente teléfonos en vertical y horizontal como móvil", () => {
    expect(coincideMediaQueryMovil(360, 800)).toBe(true);
    expect(coincideMediaQueryMovil(390, 844)).toBe(true);
    expect(coincideMediaQueryMovil(412, 915)).toBe(true);
    expect(coincideMediaQueryMovil(768, 1024)).toBe(true);
    expect(coincideMediaQueryMovil(667, 375)).toBe(true);
    expect(coincideMediaQueryMovil(844, 390)).toBe(true);
    expect(coincideMediaQueryMovil(915, 340)).toBe(true);
    expect(coincideMediaQueryMovil(932, 430)).toBe(true);
  });

  it("mantiene intactas las resoluciones de ordenador y ventanas normales", () => {
    expect(coincideMediaQueryMovil(900, 600)).toBe(false);
    expect(coincideMediaQueryMovil(1024, 768)).toBe(false);
    expect(coincideMediaQueryMovil(1280, 720)).toBe(false);
    expect(coincideMediaQueryMovil(1366, 768)).toBe(false);
    expect(coincideMediaQueryMovil(1440, 900)).toBe(false);
    expect(coincideMediaQueryMovil(1920, 1080)).toBe(false);
  });

  it("solo oculta auxiliares móviles fuera de @media en mobile-responsive.css", () => {
    const css = readFileSync(
      resolve(process.cwd(), "client/src/styles/mobile-responsive.css"),
      "utf-8"
    );
    const antesPrimerMedia = css.slice(0, css.indexOf("@media"));
    const sinComentarios = antesPrimerMedia.replace(/\/\*[\s\S]*?\*\//g, "").trim();

    expect(sinComentarios).toContain(".hud-mapa-barra-movil");
    expect(sinComentarios).toContain(".chat-no-leidos-badge");
    expect(sinComentarios).toContain(".divisa-selector-movil");
    expect(sinComentarios).toContain("display: none");
    expect(sinComentarios).not.toContain(".sala-dock");
    expect(sinComentarios).not.toContain(".sala-chat");
    expect(sinComentarios).not.toContain(".sala-barra");
  });
});
