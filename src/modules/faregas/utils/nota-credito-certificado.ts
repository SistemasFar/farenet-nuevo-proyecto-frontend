export interface NotaCreditoTotal { id: number; numero: string; demo?: boolean }

/** Mismo texto con el que el backend rechaza ver, imprimir o descargar el certificado. */
export const mensajeNotaCreditoTotal = (numeroCertificado: string | null | undefined, nota: Pick<NotaCreditoTotal, 'numero' | 'demo'>) =>
  `El certificado${numeroCertificado ? ` ${numeroCertificado}` : ''} tiene una nota de crédito autorizada N.º ${nota.numero}${nota.demo ? ' (DEMO)' : ''}.`;
