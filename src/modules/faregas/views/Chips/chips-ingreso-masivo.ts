const ENCABEZADOS_CODIGO = new Set([
  'CODIGO', 'CODIGO CHIP', 'CODIGO DEL CHIP', 'CHIP', 'NUMERO', 'NUMERO CHIP',
  'NUMERO DEL CHIP', 'SERIAL', 'NRO CHIP'
]);

export const MAX_DIGITOS_CHIP = 40;
const MAX_LONGITUD_CHIP = 120;

/** Código leído o escrito, sin recortarlo: uno demasiado largo se rechaza, no se corta en silencio. */
export const limpiarNumeroChip = (valor: string) => valor.toUpperCase().replace(/[^A-Z0-9._/-]/g, '');

export const numeroChipValido = (codigo: string) => codigo.length <= MAX_LONGITUD_CHIP && /^[A-Z0-9._/-]+$/.test(codigo);

export const parseChipScan = (text: string) => {
  const vistos = new Set<string>();
  const validos: string[] = [];
  const duplicados: string[] = [];
  const errores: string[] = [];
  text.split(/[\r\n,;\t]+/).forEach((entrada) => {
    const codigo = entrada.trim().toUpperCase();
    if (!codigo) return;
    if (!numeroChipValido(codigo)) errores.push(codigo);
    else if (vistos.has(codigo)) duplicados.push(codigo);
    else {
      vistos.add(codigo);
      validos.push(codigo);
    }
  });
  return { validos, duplicados, errores };
};

/** Número de una celda de Excel tal como está guardado en el archivo, sin convertirlo. */
export class CeldaNumerica {
  readonly texto: string;
  constructor(texto: string) { this.texto = texto; }
  toString() { return this.texto; }
}

const NOTACION_CIENTIFICA = /^\d+([.,]\d+)?E[+]?\d+$/i;

/** Excel guarda los números con 15 cifras: si una celda numérica tiene más, las últimas ya se perdieron en el archivo. */
const alteradoPorExcel = (celda: unknown) => {
  const texto = String(celda ?? '').trim();
  if (celda instanceof CeldaNumerica) return !/^\d{1,15}$/.test(texto);
  return /[.,+]/.test(texto) && NOTACION_CIENTIFICA.test(texto);
};

/** Un CSV guardado desde Excel deja solo el rastro: más de 15 cifras y todas las sobrantes en cero. */
export const codigosSospechosos = (codigos: string[]) => codigos.filter((codigo) => /^[1-9]\d{14}0{3,}$/.test(codigo));

const textoDeCelda = (celda: unknown) => String(celda ?? '').trim().replace(/^="(.*)"$/, '$1').replace(/^"(.*)"$/, '$1').trim().toUpperCase();

const normalizarEncabezado = (valor: unknown) => String(valor ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .toUpperCase()
  .replace(/[_-]+/g, ' ')
  .replace(/\s+/g, ' ');

/**
 * Extrae los seriales de una hoja. Si encuentra una cabecera conocida usa esa
 * columna; en archivos sencillos sin cabecera usa la primera columna.
 */
export const extraerCodigosDeHoja = (filas: unknown[][], soloTexto = false): string[] => {
  const filasConDatos = filas.filter((fila) => Array.isArray(fila) && fila.some((celda) => String(celda ?? '').trim()));
  if (filasConDatos.length === 0) return [];

  let indiceCabecera = -1;
  let indiceColumna = 0;
  for (let fila = 0; fila < Math.min(filasConDatos.length, 10); fila += 1) {
    const columna = filasConDatos[fila].findIndex((celda) => ENCABEZADOS_CODIGO.has(normalizarEncabezado(celda)));
    if (columna >= 0) {
      indiceCabecera = fila;
      indiceColumna = columna;
      break;
    }
  }

  const celdas = filasConDatos.slice(indiceCabecera >= 0 ? indiceCabecera + 1 : 0).map((fila) => fila[indiceColumna]);
  if (soloTexto && celdas.some(celda => celda instanceof CeldaNumerica || typeof celda === 'number')) {
    throw new Error('Los códigos de Excel deben estar en celdas de tipo Texto. Vuelva a copiar los códigos originales para conservar los ceros iniciales y todas sus cifras.');
  }
  const alterados = celdas.filter(alteradoPorExcel);
  if (alterados.length) {
    throw new Error(`Excel guardó ${alterados.length} código(s) como número y perdió sus últimas cifras (por ejemplo ${
      String(alterados[0])}). No se pueden recuperar desde este archivo: dé formato Texto a la columna, vuelva a pegar los códigos originales y cárguelo de nuevo.`);
  }
  return celdas.map(textoDeCelda).filter(Boolean);
};

export type DatosRangoChips = {
  prefijo: string;
  desde: string | number;
  hasta: string | number;
  digitos: string | number;
};

export const generarCodigosPorRango = ({ prefijo, desde, hasta, digitos }: DatosRangoChips): string[] => {
  const prefijoNormalizado = String(prefijo ?? '').trim().toUpperCase();
  const textoDesde = String(desde ?? '').trim();
  const textoHasta = String(hasta ?? '').trim();
  const longitud = Number(digitos);

  if (!/^[A-Z0-9._/-]*$/.test(prefijoNormalizado)) {
    throw new Error('El prefijo sólo puede contener letras, números, punto, guion o barra.');
  }
  if (!/^\d+$/.test(textoDesde) || !/^\d+$/.test(textoHasta)) {
    throw new Error('Revise el número inicial y final del rango: escriba solo dígitos.');
  }
  if (textoDesde.length > MAX_DIGITOS_CHIP || textoHasta.length > MAX_DIGITOS_CHIP) {
    throw new Error(`Desde y Hasta admiten hasta ${MAX_DIGITOS_CHIP} dígitos.`);
  }
  if (!Number.isSafeInteger(longitud) || longitud < 1 || longitud > MAX_DIGITOS_CHIP) {
    throw new Error(`La cantidad de dígitos debe estar entre 1 y ${MAX_DIGITOS_CHIP}.`);
  }
  // BigInt y texto en todo el recorrido: un Number pierde las cifras finales a partir de 16.
  const inicio = BigInt(textoDesde);
  const fin = BigInt(textoHasta);
  if (fin < inicio) throw new Error('Revise el número inicial y final del rango.');
  if ([textoDesde, textoHasta].some((texto) => texto.length > longitud && texto.startsWith('0') && BigInt(texto) > 0n)) {
    throw new Error(`Escribió más ceros a la izquierda que los ${longitud} dígitos indicados. Aumente "Dígitos del número" para conservarlos.`);
  }
  if (fin - inicio >= 1000n) throw new Error('Cada lote puede contener como máximo 1000 códigos.');

  return Array.from({ length: Number(fin - inicio) + 1 }, (_, indice) => {
    const numero = (inicio + BigInt(indice)).toString().padStart(longitud, '0');
    const codigo = `${prefijoNormalizado}${numero}`;
    if (codigo.length > MAX_LONGITUD_CHIP) throw new Error('Los códigos generados son demasiado largos.');
    return codigo;
  });
};
