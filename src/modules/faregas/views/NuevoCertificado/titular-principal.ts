/** El dueño principal es el de menor `orden`, igual que en el servidor. */
export const obtenerTitularPrincipal = <T extends { orden: number }>(titulares: T[]): T | null =>
  [...titulares].sort((a, b) => a.orden - b.orden)[0] || null;

export const documentoTitularValido = (tipoDocumento: unknown, nroDocumento: unknown): boolean => {
  const tipo = String(tipoDocumento || '').trim().toUpperCase();
  const numero = String(nroDocumento || '').trim();
  return (tipo === 'DNI' && /^\d{8}$/.test(numero)) || (tipo === 'RUC' && /^\d{11}$/.test(numero));
};

const nombreComparable = (valor: unknown) =>
  String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();

export const esMismoNombre = (a: unknown, b: unknown) =>
  Boolean(nombreComparable(a)) && nombreComparable(a) === nombreComparable(b);
