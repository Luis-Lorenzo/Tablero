import { describe, expect, it } from "vitest";
import { comprobarSecretoSesion, SESSION_SECRET_DESARROLLO } from "../src/lib/config.js";

describe("comprobarSecretoSesion", () => {
  it("falla en producción si se usa el secreto de desarrollo", () => {
    expect(() => comprobarSecretoSesion(true, SESSION_SECRET_DESARROLLO)).toThrow(
      /SESSION_SECRET/
    );
  });

  it("deja arrancar en producción con un secreto propio", () => {
    expect(() => comprobarSecretoSesion(true, "un-secreto-largo-y-aleatorio")).not.toThrow();
  });

  it("deja usar el secreto de desarrollo fuera de producción", () => {
    expect(() => comprobarSecretoSesion(false, SESSION_SECRET_DESARROLLO)).not.toThrow();
  });
});
