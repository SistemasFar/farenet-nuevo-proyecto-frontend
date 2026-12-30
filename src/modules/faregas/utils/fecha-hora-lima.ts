/** Fecha y hora de Lima para mostrar o exportar. */
export const fechaHoraLima = (valor: string) => new Date(valor).toLocaleString('es-PE', { timeZone: 'America/Lima' });
