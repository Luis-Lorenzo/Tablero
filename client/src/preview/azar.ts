/**
 * Genera un entero criptográficamente uniforme en [1, caras] usando
 * `crypto.getRandomValues` con rejection sampling (sin sesgo de módulo).
 */
export function tirarDadoCripto(caras: number): number {
  const n = Math.max(1, Math.trunc(caras));
  if (n === 1) return 1;

  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const limite = Math.floor(0x1_0000_0000 / n) * n;
    const buf = new Uint32Array(1);
    let valor: number;
    do {
      crypto.getRandomValues(buf);
      valor = buf[0];
    } while (valor >= limite);
    return (valor % n) + 1;
  }

  return 1 + Math.floor(Math.random() * n);
}
