import { describe, expect, it } from "vitest";
import { comprobarSecretoSesion, SESSION_SECRET_DESARROLLO } from "../src/lib/config.js";

describe("comprobarSecretoSesion", () => {
  it("falla en producción si se usa el secreto de desarrollo", () => {
    expect(() => comprobarSecretoSesion(true, SESSION_SECRET_DESARROLLO)).toThrow(
      /SESSION_SECRET/
    );
  });

  it("deja arrancar en producción con un secreto propio de al menos 32 caracteres", () => {
    expect(() => comprobarSecretoSesion(true, "x".repeat(32))).not.toThrow();
  });

  it("falla en producción si el secreto es demasiado corto", () => {
    expect(() => comprobarSecretoSesion(true, "loquesea")).toThrow(/demasiado corto/);
  });

  it("deja usar el secreto de desarrollo fuera de producción", () => {
    expect(() => comprobarSecretoSesion(false, SESSION_SECRET_DESARROLLO)).not.toThrow();
  });
});
