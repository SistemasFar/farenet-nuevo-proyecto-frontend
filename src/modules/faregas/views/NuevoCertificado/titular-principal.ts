import type { TitularState } from './components/NuevoCertificado/TitularesList';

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

/**
 * Completa el documento del dueño principal con el que se registró en facturación.
 *
 * Sólo debe llamarse cuando se sabe que el comprobante es del propio dueño (casilla marcada o mismo nombre). Nunca
 * reemplaza un documento que el dueño ya tiene ni acepta uno inválido. Devuelve la misma lista si no hay nada que completar.
 */
export const completarDocumentoPrincipal = (
  titulares: TitularState[],
  facturacion: { tipoDocumento: unknown; nroDocumento: unknown }
): TitularState[] => {
  const principal = obtenerTitularPrincipal(titulares);
  if (!principal || String(principal.nroDocumento || '').trim()
    || !documentoTitularValido(facturacion.tipoDocumento, facturacion.nroDocumento)) return titulares;
  return titulares.map((titular) => titular._uuid === principal._uuid
    ? {
      ...titular,
      tipoDocumento: String(facturacion.tipoDocumento).trim().toUpperCase(),
      nroDocumento: String(facturacion.nroDocumento).trim(),
      clienteId: null,
    }
    : titular);
};
