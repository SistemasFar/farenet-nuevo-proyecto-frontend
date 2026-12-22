import type { MaestrosPagoResponse } from '@/types/maestros';
import { faregasFetchWithStatus } from './faregas-http-client';

export const faregasPagosApi = {
  obtenerMaestros: async (): Promise<MaestrosPagoResponse> => {
    const respuesta: MaestrosPagoResponse = await faregasFetchWithStatus('/pagos/maestros');
    if (!respuesta?.data?.tarjetas) return respuesta;
    const tarjetas = respuesta.data.tarjetas.filter(({ key, nombre }) => {
      const codigo = String(key).trim().toUpperCase();
      const etiqueta = nombre.trim().toUpperCase().replace(/[\s_-]+/g, ' ');
      return !['5', '6', 'CUPONIDAD', 'PAGO_WEB', 'PAGO WEB'].includes(codigo)
        && !etiqueta.includes('CUPONIDAD') && !/\bPAGO WEB\b/.test(etiqueta);
    });
    return { ...respuesta, data: { ...respuesta.data, tarjetas } };
  },
};
