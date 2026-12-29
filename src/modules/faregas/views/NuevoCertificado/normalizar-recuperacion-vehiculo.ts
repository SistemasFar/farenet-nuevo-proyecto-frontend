import { combustibleTieneGnv } from './gnv-conversion';

export interface ResultadoValorRecuperado {
  valor: string;
  valorOriginal: string;
  compatible: boolean;
  advertencia: string | null;
}

/**
 * Normaliza un valor obtenido de una fuente externa contra el conjunto que el
 * formulario permite. Un valor incompatible queda vacío para que el usuario
 * lo complete; nunca se sustituye por otra opción automáticamente.
 */
export const normalizarValorRecuperadoConOpciones = (
  valor: unknown,
  opciones: readonly string[],
  etiqueta: string,
): ResultadoValorRecuperado => {
  const valorOriginal = String(valor ?? '').trim();
  if (!valorOriginal) {
    return { valor: '', valorOriginal, compatible: true, advertencia: null };
  }

  const opcion = opciones.find((item) => item.toUpperCase() === valorOriginal.toUpperCase());
  if (opcion) {
    return { valor: opcion, valorOriginal, compatible: true, advertencia: null };
  }

  return {
    valor: '',
    valorOriginal,
    compatible: false,
    advertencia: `El valor recuperado de ${etiqueta} ("${valorOriginal}") no está permitido para este trámite. Opciones válidas: ${opciones.join(' o ')}. El campo quedó vacío; seleccione el valor correcto manualmente.`,
  };
};

export const esGlpInicial = (tipoCertificado: unknown, modalidad: unknown): boolean => (
  String(tipoCertificado ?? '').trim().toUpperCase() === 'GLP_INICIAL'
  || (
    String(tipoCertificado ?? '').trim().toUpperCase() === 'GLP_ANUAL'
    && String(modalidad ?? '').trim().toUpperCase() === 'INICIAL'
  )
);

/** Conversión inicial del trámite, si la hay: de ella depende qué combustible original es válido. */
export type ConversionInicial = 'GLP' | 'GNV' | null;

export const conversionInicial = (tipoCertificado: unknown, modalidad: unknown): ConversionInicial => {
  if (esGlpInicial(tipoCertificado, modalidad)) return 'GLP';
  return String(tipoCertificado ?? '').trim().toUpperCase() === 'GNV_ANUAL'
    && String(modalidad ?? '').trim().toUpperCase() === 'INICIAL' ? 'GNV' : null;
};

/** El historial de la placa suele traer el combustible ya convertido: no sirve como combustible original de la conversión. */
export const normalizarCombustibleRecuperado = (
  valor: unknown,
  conversion: ConversionInicial,
): ResultadoValorRecuperado => {
  if (conversion === 'GLP') return normalizarValorRecuperadoConOpciones(valor, ['GASOLINA', 'DIESEL'], 'combustible original');
  const valorOriginal = String(valor ?? '').trim();
  if (conversion === 'GNV' && combustibleTieneGnv(valorOriginal)) {
    return {
      valor: '',
      valorOriginal,
      compatible: false,
      advertencia: `El combustible original recuperado ("${valorOriginal}") ya corresponde al resultado de la conversión a GNV. El campo quedó vacío; indique el combustible que usaba el vehículo antes de la conversión.`,
    };
  }
  return { valor: valorOriginal, valorOriginal, compatible: true, advertencia: null };
};

export const ADVERTENCIA_PESO_POSTERIOR = 'El peso neto recuperado es igual antes y después de la conversión. El peso posterior quedó vacío; verifique ambos pesos.';

export const normalizarCategoriaRecuperada = (
  valor: unknown,
  opciones: readonly { key: string; nombre: string }[],
): ResultadoValorRecuperado => {
  const valorOriginal = String(valor ?? '').trim();
  if (!valorOriginal || opciones.length === 0) {
    return { valor: valorOriginal, valorOriginal, compatible: true, advertencia: null };
  }
  const opcion = opciones.find((item) => (
    item.key.trim().toUpperCase() === valorOriginal.toUpperCase()
    || item.nombre.trim().toUpperCase() === valorOriginal.toUpperCase()
  ));
  if (opcion) {
    return { valor: opcion.key, valorOriginal, compatible: true, advertencia: null };
  }
  return {
    valor: '',
    valorOriginal,
    compatible: false,
    advertencia: `La categoría recuperada ("${valorOriginal}") no existe en las opciones locales. El campo quedó vacío; seleccione la categoría correcta manualmente.`,
  };
};
