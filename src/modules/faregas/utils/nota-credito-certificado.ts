export interface NotaCreditoTotal { id: number; numero: string; demo?: boolean }

/** Mismo texto con el que el backend rechaza ver, imprimir o descargar el certificado. */
export const mensajeNotaCreditoTotal = (numeroCertificado: string | null | undefined, nota: Pick<NotaCreditoTotal, 'numero'>) =>
  `Certificado${numeroCertificado ? ` ${numeroCertificado}` : ''} invalidado por nota de crédito ${nota.numero}.`;
