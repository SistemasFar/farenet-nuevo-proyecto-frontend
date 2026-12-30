import type { ReporteFinancieroResponse } from '../services/faregas-dashboard.api';
import { exportarExcelVariasHojas, type ExcelCellValue, type ExcelColumn, type ExcelSheetDefinition } from './exportar-excel';
import { nombreUsuario } from './nombres-usuario';
import { fechaExcel, fechaLima } from './fecha-fiscal-dia';

type Row = Record<string, any>;
const numero = (value: unknown) => Number(value || 0);
const moneda = (value: unknown) => Number(numero(value).toFixed(2));
const estado = (value: unknown) => String(value || '').trim().toUpperCase();
const esVerdadero = (value: unknown) => value === true || value === 't' || value === 1 || value === '1';
const textoUnico = (values: unknown[], separator = ', ') => [...new Set(values
  .map((value) => String(value ?? '').trim()).filter(Boolean))].join(separator);

const columnas = (...entries: Array<[string, string, number?, ExcelColumn['format']?]>): ExcelColumn[] =>
  entries.map(([key, header, width, format]) => ({ key, header, width, format }));

/** Conserva ceros iniciales y elimina únicamente etiquetas documentarias. */
export function limpiarDocumentoCliente(tipo: unknown, valor: unknown): string {
  const numeroDocumento = String(valor ?? '').trim();
  if (numeroDocumento) return numeroDocumento.replace(/^\s*(?:DNI|RUC|CE|C\.E\.|PASAPORTE)\s*[:.-]?\s*/i, '').trim();
  return String(tipo ?? '').trim().replace(/^\s*(?:DNI|RUC|CE|C\.E\.|PASAPORTE)\s*[:.-]?\s*/i, '').trim();
}

export { fechaExcel };

export function horaEmisionCertificado(
  linea: Row,
  doc?: Row
): string {
  const estadoCert = estado(linea.certificado_estado || doc?.certificado_estado);
  if (!linea.certificado_id && !linea.numero_certificado) return '';
  if (estadoCert !== 'EMITIDO' && estadoCert !== 'ANULADO') return 'NO EMITIDO';

  // FASE 3: única fuente confiable = fecha_hora_emision (timestamptz).
  const rawHora = (linea as any).fecha_hora_emision ?? (linea as any).hora_emision_certificado ?? (doc as any)?.fecha_hora_emision ?? (doc as any)?.hora_emision_certificado;
  if (rawHora) return formatearHoraLima(rawHora);
  return 'SIN REGISTRO';
}

export function horaEmisionComprobante(doc: Row): string {
  const estadoComp = estado(doc.estado);
  if (estadoComp === 'BORRADOR') return 'NO EMITIDO';
  const rawHora = (doc as any).fecha_hora_emision_comprobante ?? (doc as any).hora_emision_comprobante;
  if (rawHora) return formatearHoraLima(rawHora);
  return 'SIN REGISTRO';
}

/** Hora del primer intento EMITIR de la nota; nunca reutiliza la hora del comprobante original. */
export function horaEmisionNotaCredito(doc: Row): string {
  const rawHora = (doc as any).fecha_hora_emision_nota_credito;
  if (rawHora) return formatearHoraLima(rawHora);
  return 'SIN REGISTRO';
}

/** Formatea un timestamptz a HH:mm:ss en America/Lima (solo si es timestamp real, nunca DATE). */
export function formatearHoraLima(raw: unknown): string {
  const texto = String(raw || '').trim();
  if (!texto) return 'SIN REGISTRO';
  // PostgreSQL devuelve timestamptz como ISO con offset o naive con segundos.
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(texto)) {
    if (!/Z$|[+-]\d{2}:?\d{2}$/.test(texto)) {
      // Naive: ya está en hora de negocio (sin conversión adicional).
      const m = texto.match(/(\d{2}):(\d{2})(?::(\d{2}))?/);
      if (m) return `${m[1]}:${m[2]}:${m[3] || '00'}`;
    }
    const fechaHora = new Date(texto);
    if (!Number.isNaN(fechaHora.getTime())) {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      }).formatToParts(fechaHora);
      const part = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value || '';
      return `${part('hour')}:${part('minute')}:${part('second')}`;
    }
  }
  // DATE (fecha_hora_emision nunca es DATE; defensa): no inventar.
  return 'SIN REGISTRO';
}

/** Clasificación de pagos compartida (Datos + Consolidado). Sin inventar. */
export function formatearDesglosePagos(
  pagos: Row[],
  esCortesia: boolean
): { importePagadoTexto: string | number; importePagadoNumerico: number } {
  if (esCortesia) {
    return { importePagadoTexto: 'S/ 0.00', importePagadoNumerico: 0 };
  }
  const confirmados = pagos.filter(pagoConfirmado);
  if (!confirmados.length) {
    return { importePagadoTexto: 'S/ 0.00', importePagadoNumerico: 0 };
  }
  const totalNumerico = moneda(confirmados.reduce((sum, p) => sum + numero(p.importe), 0));
  if (confirmados.length === 1) {
    return {
      importePagadoTexto: moneda(confirmados[0].importe),
      importePagadoNumerico: totalNumerico
    };
  }
  const desgloseTexto = confirmados
    .map((p) => `S/ ${moneda(p.importe).toFixed(2)}`)
    .join(' + ');
  return {
    importePagadoTexto: desgloseTexto,
    importePagadoNumerico: totalNumerico
  };
}

export function clasificarMediosPago(
  pagos: Row[],
  importeNeto: number,
  importePagado: number,
  creditoInfo?: { esCredito?: boolean; cuotasCount?: number; esCortesia?: boolean }
): { tipoPago: string; formaPago: string } {
  if (creditoInfo?.esCortesia) {
    return { tipoPago: 'CORTESÍA', formaPago: 'CORTESÍA' };
  }
  if (creditoInfo?.esCredito) {
    const cuotas = Number(creditoInfo.cuotasCount || 0);
    const forma = cuotas > 1 ? `${cuotas} CUOTAS` : '1 CUOTA';
    return { tipoPago: 'CRÉDITO', formaPago: forma };
  }
  const confirmados = pagos.filter(pagoConfirmado);
  if (!confirmados.length) {
    if (importeNeto <= 0 && importePagado <= 0) return { tipoPago: 'NO APLICA', formaPago: 'NO APLICA' };
    if (importeNeto > 0) return { tipoPago: 'SIN PAGO', formaPago: 'SIN PAGO' };
    return { tipoPago: 'SIN IDENTIFICAR', formaPago: 'SIN IDENTIFICAR' };
  }
  const tipos = [...new Set(confirmados.map((p) => {
    const t = estado(p.tipocontado_key || p.medio_pago);
    if (t.includes('EFECTIVO')) return 'EFECTIVO';
    if (t.includes('BANCO') || t.includes('TRANSFER') || t.includes('DEPOS')) return 'BANCO';
    if (t.includes('TARJETA')) return 'TARJETA';
    return 'SIN IDENTIFICAR';
  }))];
  const formas = [...new Set(confirmados.map((p) => {
    const f = estado(p.tipo_tarjeta || p.tarjeta_key || p.modalidad_tarjeta);
    const t = estado(p.tipocontado_key || p.medio_pago);
    if (t.includes('EFECTIVO')) return 'EFECTIVO';
    if (f) return f.replaceAll('_', ' ');
    if (t.includes('BANCO')) return 'BANCO';
    return 'SIN IDENTIFICAR';
  }))];
  return { tipoPago: tipos.join(' + ') || 'SIN IDENTIFICAR', formaPago: formas.join(' + ') || 'SIN IDENTIFICAR' };
}

const codigoComprobante = (doc: Row) => doc.nro_comprobante
  || [doc.serie, doc.numero == null ? '' : String(doc.numero).padStart(8, '0')].filter(Boolean).join('-');
const tipoComprobante = (doc: Row) => {
  const raw = estado(doc.tipo_comprobante);
  if (raw === '1' || raw === 'FACTURA') return 'Factura';
  if (raw === '2' || raw === 'BOLETA') return 'Boleta';
  return raw ? String(doc.tipo_comprobante) : '';
};
const pagoConfirmado = (pago: Row) => ['CAN', 'CONFIRMADO', 'PAGADO'].includes(estado(pago.estado));
const cantidadLinea = (linea: Row) => numero(linea.cantidad) || 1;
const descripcionLinea = (linea: Row) => {
  const cantidad = cantidadLinea(linea);
  const codigo = String(linea.codigo_producto || linea.codigo_sku_snapshot || '').trim();
  const producto = String(linea.producto || linea.descripcion_snapshot || linea.categoria || 'Ítem comercial').trim();
  const precio = moneda(linea.precio_unitario);
  return `${cantidad} × ${producto}${codigo ? ` [${codigo}]` : ''} — S/ ${precio.toFixed(2)}`;
};
const esDuplicado = (lineas: Row[]) => lineas.some((linea) => Boolean(linea.duplicado_id)
  || estado(linea.tipo_item).includes('DUPLICADO')
  || estado(linea.codigo_producto || linea.codigo_sku_snapshot).includes('DUPLICADO')
  || estado(linea.producto).includes('DUPLICADO'));
const tipoOperacion = (lineas: Row[], ventaDirecta: boolean) => {
  if (esDuplicado(lineas)) return 'DUPLICADO DE CERTIFICADO';
  const tieneCertificado = lineas.some((linea) => Boolean(linea.certificado_id || linea.numero_certificado));
  const tieneProducto = lineas.some((linea) => estado(linea.tipo_item) === 'PRODUCTO'
    || (!linea.certificado_id && !linea.numero_certificado && !linea.duplicado_id));
  if (tieneCertificado && tieneProducto) return 'CERTIFICADO + PRODUCTOS';
  if (tieneCertificado) return 'CERTIFICADO';
  if (ventaDirecta || tieneProducto) return 'VENTA DE PRODUCTOS';
  return 'OPERACIÓN COMERCIAL';
};
const etiquetaDescuento = (descuentos: Row[]) => textoUnico(descuentos.map((item) => {
  const tipo = estado(item.tipo_descuento);
  const nombre = String(item.nombre_descuento || '').trim();
  if (tipo.includes('CORTES')) return nombre || 'CORTESÍA';
  return nombre || String(item.codigo || '').trim();
}));
const documentoFiscalInvalido = (doc: Row) => esVerdadero(doc.baja_aceptada)
  || esVerdadero(doc.nota_anulacion_total_aceptada)
  || (estado(doc.estado) === 'ANULADO' && esVerdadero(doc.aceptada_sunat));
const estadoFiscal = (doc: Row) => {
  if (documentoFiscalInvalido(doc)) return 'Anulado fiscalmente';
  if (estado(doc.estado) === 'ACEPTADO' && esVerdadero(doc.aceptada_sunat)) return 'Aceptado SUNAT';
  if (estado(doc.estado) === 'PENDIENTE_SUNAT') return 'Pendiente SUNAT';
  if (estado(doc.estado) === 'RECHAZADO') return 'Rechazado';
  if (estado(doc.estado) === 'ERROR') return 'Error técnico';
  return String(doc.estado || 'Pendiente de confirmación');
};

/**
 * Una fila por venta con comprobante emitido. Las ventas anuladas o con nota de crédito total sólo se incluyen con
 * `incluirRevertidas`, para las hojas que las informan; nunca forman parte de los ingresos vigentes.
 */
export function construirFilasReporteFinancieroBase(
  data: ReporteFinancieroResponse,
  { incluirRevertidas = false } = {}
): Array<Record<string, ExcelCellValue>> {
  const operaciones = (data.operaciones || []).map((row) => ({ ...row, key: `OP-${row.id}`, idOperacion: `OP-${row.id}` }));
  const directasPorId = new Map<string, Row>();
  (data.ventasDirectas || []).forEach((row) => {
    const key = String(row.id);
    const actual = directasPorId.get(key) || { ...row, detalles: [] };
    if (row.detalle_id) actual.detalles.push(row);
    directasPorId.set(key, actual);
  });
  const directas: Row[] = [...directasPorId.values()].map((row) => ({
    ...row, key: `VD-${row.id}`, idOperacion: `VD-${row.id}`,
    nombre_cliente_snapshot: row.cliente_nombre,
    tipo_documento_cliente_snapshot: row.cliente_tipo_documento,
    documento_cliente_snapshot: row.cliente_nro_documento
  }));
  const ventas: Row[] = [...operaciones, ...directas];

  const lineasPorVenta = new Map<string, Row[]>();
  (data.lineas || []).forEach((linea) => {
    const key = `OP-${linea.operacion_id}`;
    lineasPorVenta.set(key, [...(lineasPorVenta.get(key) || []), linea]);
  });
  directas.forEach((venta) => lineasPorVenta.set(venta.key, (venta.detalles || []).map((detalle: Row) => ({
    ...detalle, producto: detalle.producto, importe_total: detalle.importe_detalle,
    certificado_estado: null, numero_chip: detalle.numero_chip, tipo_item: 'PRODUCTO'
  }))));

  const docsPorVenta = new Map<string, Row[]>();
  (data.comprobantes || []).forEach((doc) => {
    const key = doc.operacion_id ? `OP-${doc.operacion_id}` : doc.venta_id ? `VD-${doc.venta_id}` : '';
    if (key) docsPorVenta.set(key, [...(docsPorVenta.get(key) || []), doc]);
  });
  const ordenesPorVenta = new Map<string, Row[]>();
  (data.ordenes || []).forEach((orden) => {
    const key = orden.operacion_id ? `OP-${orden.operacion_id}` : orden.venta_id ? `VD-${orden.venta_id}` : '';
    if (key) ordenesPorVenta.set(key, [...(ordenesPorVenta.get(key) || []), orden]);
  });
  const pagosPorOrden = new Map<string, Row[]>();
  (data.pagos || []).forEach((pago) => pagosPorOrden.set(String(pago.orden_pago_id), [...(pagosPorOrden.get(String(pago.orden_pago_id)) || []), pago]));

  const descuentosPorVenta = new Map<string, Row[]>();
  const operacionPorCertificado = new Map<string, string>();
  (data.lineas || []).forEach((linea) => linea.certificado_id && operacionPorCertificado.set(String(linea.certificado_id), `OP-${linea.operacion_id}`));
  const ordenPorId = new Map((data.ordenes || []).map((orden) => [String(orden.id), orden]));
  const docPorId = new Map((data.comprobantes || []).map((doc) => [String(doc.id), doc]));
  (data.descuentos || []).filter((item) => estado(item.estado) === 'APLICADO').forEach((item) => {
    const orden = item.orden_pago_id ? ordenPorId.get(String(item.orden_pago_id)) : undefined;
    const doc = item.facturacion_id
      ? docPorId.get(String(item.facturacion_id))
      : undefined;
    const key = orden?.operacion_id ? `OP-${orden.operacion_id}` : orden?.venta_id ? `VD-${orden.venta_id}`
      : doc?.operacion_id ? `OP-${doc.operacion_id}` : doc?.venta_id ? `VD-${doc.venta_id}`
        : operacionPorCertificado.get(String(item.certificado_id)) || '';
    if (key) descuentosPorVenta.set(key, [...(descuentosPorVenta.get(key) || []), item]);
  });

  const filas: Array<Record<string, ExcelCellValue>> = [];
  for (const venta of ventas) {
    if (['ANULADO', 'ANULADA', 'CANCELADO', 'BORRADOR'].includes(estado(venta.estado))) continue;
    const todasLasLineas = lineasPorVenta.get(venta.key) || [];
    const docsOriginales = docsPorVenta.get(venta.key) || [];
    const docsNoRevertidos = docsOriginales.filter((doc) => !documentoFiscalInvalido(doc));
    const docsVigentes = docsNoRevertidos.length || !incluirRevertidas ? docsNoRevertidos : docsOriginales;
    // Sin comprobante emitido sigue siendo un borrador para los reportes, aunque ya tenga un cobro confirmado.
    if (!docsVigentes.length) continue;

    const ordenes = ordenesPorVenta.get(venta.key) || [];
    const pagos = ordenes.flatMap((orden) => pagosPorOrden.get(String(orden.id)) || []).filter(pagoConfirmado);

    const esDup = esDuplicado(todasLasLineas);
    const lineasVigentes = todasLasLineas.filter((linea) => {
      const est = estado(linea.certificado_estado);
      return est !== 'BORRADOR' && (incluirRevertidas || est !== 'ANULADO');
    });
    if (todasLasLineas.length && !lineasVigentes.length) continue;

    const idsCertificados = new Set(lineasVigentes.map((linea) => String(linea.certificado_id || '')).filter(Boolean));
    const descuentos = (descuentosPorVenta.get(venta.key) || []).filter((item) =>
      !item.certificado_id || !idsCertificados.size || idsCertificados.has(String(item.certificado_id))
    );
    const descuento = moneda(descuentos.reduce((sum, item) => sum + numero(item.importe_descuento), 0));
    const totalBase = lineasVigentes.length
      ? moneda(lineasVigentes.reduce((sum, linea) => sum + numero(linea.importe_total), 0))
      : moneda(venta.importe_total);
    const importeBruto = moneda(totalBase + descuento);
    const notaCreditoParcial = moneda(docsVigentes.reduce((sum, doc) => sum + numero(doc.nota_credito_parcial_total), 0));
    const importeNeto = moneda(Math.max(0, totalBase - notaCreditoParcial));
    const docCredito = docsVigentes.find((doc) => estado(doc.condicion_pago) === 'CREDITO')
      || docsOriginales.find((doc) => estado(doc.condicion_pago) === 'CREDITO');
    const ordenCredito = ordenes.find((ord) => estado(ord.formapago_key).includes('CREDITO'));
    const esCredito = Boolean(docCredito || ordenCredito);
    const cuotasCount = docCredito ? Number(docCredito.cuotas_count || docCredito.max_cuota || 0) : 0;
    const esCortesiaVenta = Boolean(
      descuentos.some((d) => ['CORTESIA_FAREGAS', 'DESCUENTO_TALLER', 'D_CONVENIO_A88137BB742F4157'].includes(String(d.codigo || '').trim().toUpperCase())
        || Number((d as any).descuento_id || (d as any).descuentoId) === 17
        || String(d.nombre_descuento || '').trim().toUpperCase() === 'DESCUENTO CERTIFICADO TALLER'
        || Boolean(d.autorizaGratuidad))
      || docsVigentes.some((doc) => Boolean(
        (doc as any).es_cortesia
        || String((doc as any).tipo_pago || '').toUpperCase() === 'CORTESÍA'
        || String((doc as any).forma_pago || '').toUpperCase() === 'CORTESÍA'
        || (Number(doc.importe_total || 0) === 0 && JSON.stringify(doc.campos_dinamicos || '').includes('1002'))
      ))
    );
    let descuentoCalculado = descuento;
    let brutoCalculado = importeBruto;
    if (esCortesiaVenta) {
      if (descuentoCalculado === 0 && totalBase > 0) {
        descuentoCalculado = totalBase;
        brutoCalculado = totalBase;
      } else if (totalBase === 0 && descuentoCalculado > 0) {
        brutoCalculado = descuentoCalculado;
      } else if (totalBase === 0 && descuentoCalculado === 0) {
        const precioRef = lineasVigentes.reduce((sum, l) => sum + numero(l.precio_unitario || l.valor_unitario || l.valor_referencial_unitario), 0);
        if (precioRef > 0) {
          brutoCalculado = moneda(precioRef);
          descuentoCalculado = moneda(precioRef);
        }
      }
    }
    const { importePagadoTexto, importePagadoNumerico } = formatearDesglosePagos(pagos, esCortesiaVenta);
    const { tipoPago: tipoPagoCons, formaPago: formaPagoCons } = clasificarMediosPago(
      pagos,
      esCortesiaVenta ? 0 : importeNeto,
      importePagadoNumerico,
      { esCredito, cuotasCount, esCortesia: esCortesiaVenta }
    );
    const tiposPago = esCortesiaVenta ? 'CORTESÍA' : tipoPagoCons;
    const formasPago = esCortesiaVenta ? 'CORTESÍA' : formaPagoCons;
    const saldoPendiente = esCortesiaVenta ? 0 : moneda(Math.max(0, (esCortesiaVenta ? 0 : importeNeto) - importePagadoNumerico));
    const docCliente = docsVigentes.map((doc) => limpiarDocumentoCliente(doc.tipo_documento_cliente, doc.nro_documento)).find(Boolean);
    const productosAdicionales = lineasVigentes.filter((linea) => estado(linea.tipo_item) === 'PRODUCTO'
      || (!linea.certificado_id && !linea.numero_certificado && !linea.duplicado_id));
    const horasCertificados = textoUnico(
      lineasVigentes
        .filter((linea) => linea.certificado_id || linea.numero_certificado)
        .map((linea) => horaEmisionCertificado(linea, docsVigentes[0])),
      ' | '
    ) || '';

    const docsParaHora = docsVigentes.length > 0 ? docsVigentes : docsOriginales;
    const horasComprobantes = docsParaHora.length > 0
      ? (textoUnico(docsParaHora.map(horaEmisionComprobante), ' | ') || 'SIN REGISTRO')
      : '';

    const tienePendienteAnulacion = docsVigentes.some((doc) => {
      const est = String((doc as any).estado_solicitud_anulacion || '').toUpperCase();
      return Boolean((doc as any).documento_anulacion) && est !== 'RECHAZADO'
        && !(esVerdadero((doc as any).aceptada_anulacion_sunat) && (doc as any).fecha_anulacion_confirmacion);
    });
    const anulacionConfirmadaF = docsVigentes.some((doc) => esVerdadero((doc as any).aceptada_anulacion_sunat) && (doc as any).fecha_anulacion_confirmacion);
    const ncTotalAceptada = docsVigentes.some((doc) => esVerdadero((doc as any).nota_anulacion_total_aceptada) || documentoFiscalInvalido(doc));
    const ncTotalPendiente = docsVigentes.some((doc) => {
      const est = String((doc as any).estado_nota_credito || '').toUpperCase();
      const tipoAf = String((doc as any).tipo_afectacion_nota_credito || '').toUpperCase();
      return (est === 'PENDIENTE' || est === 'PENDIENTE_SUNAT') && (!tipoAf || tipoAf.includes('TOTAL'));
    });
    const certificadoAnulado = lineasVigentes.some((linea) => estado(linea.certificado_estado) === 'ANULADO');

    let motivoExclusion = '';
    let importeConsiderado = esCortesiaVenta ? 0 : moneda(importeNeto);

    if (esCortesiaVenta) {
      motivoExclusion = 'CORTESÍA';
      importeConsiderado = 0;
    } else if (anulacionConfirmadaF) {
      motivoExclusion = 'ANULACIÓN ACEPTADA';
      importeConsiderado = 0;
    } else if (tienePendienteAnulacion) {
      motivoExclusion = 'ANULACIÓN PENDIENTE';
      importeConsiderado = 0;
    } else if (ncTotalAceptada) {
      motivoExclusion = 'NC TOTAL ACEPTADA';
      importeConsiderado = 0;
    } else if (ncTotalPendiente) {
      motivoExclusion = 'NC TOTAL PENDIENTE';
      importeConsiderado = 0;
    } else if (certificadoAnulado) {
      motivoExclusion = 'CERTIFICADO ANULADO';
      importeConsiderado = 0;
    } else if (notaCreditoParcial > 0) {
      importeConsiderado = moneda(importeNeto);
      if (importeConsiderado === 0) {
        motivoExclusion = 'NC TOTAL ACEPTADA';
      }
    }

    const anulacionNcRegistrada = ((): string => {
      const haySolicitudActiva = docsVigentes.some((doc) => Boolean((doc as any).documento_anulacion)
        && String((doc as any).estado_solicitud_anulacion || '').toUpperCase() !== 'RECHAZADO');
      const hayNcVigente = docsVigentes.some((doc) => Number((doc as any).cantidad_notas_credito || 0) > 0
        || Boolean((doc as any).notas_credito)
        || ['PENDIENTE', 'ACEPTADO', 'ACEPTADA', 'CONFIRMADO'].includes(String((doc as any).estado_nota_credito || '').toUpperCase()));
      return haySolicitudActiva || hayNcVigente ? 'Sí' : 'No';
    })();

    const tipoCertificadoCalculado = ((): string => {
      const raw = textoUnico(lineasVigentes.map((linea) => linea.duplicado_tipo_nombre || linea.tipo_certificado_clave));
      if (raw && raw !== 'COMPLEMENTARIO') return raw;
      if (esDup) return 'COMPLEMENTARIO DUPLICADO';
      const esVentaProducto = venta.key.startsWith('VD-')
        || (lineasVigentes.length > 0 && lineasVigentes.every((l) => estado(l.tipo_item) === 'PRODUCTO' || (!l.certificado_id && !l.numero_certificado && !l.duplicado_id)));
      if (esVentaProducto) return 'COMPLEMENTARIO VENTA DE PRODUCTO';
      return raw || 'CERTIFICADO';
    })();

    filas.push({
      fecha: fechaExcel(docsVigentes.find((doc) => doc.fecha_documento)?.fecha_documento || venta.fecha_creacion),
      horaEmisionCertificadoC: horasCertificados,
      horaEmisionComprobanteC: horasComprobantes,
      sede: venta.planta_nombre || venta.planta_key || '', operacion: venta.idOperacion, placa: venta.placa || '',
      cliente: textoUnico(docsVigentes.map((doc) => doc.nombre_razon_social)) || venta.nombre_cliente_snapshot || '',
      documento: docCliente || limpiarDocumentoCliente(venta.tipo_documento_cliente_snapshot, venta.documento_cliente_snapshot),
      tipoOperacion: tipoOperacion(lineasVigentes, venta.key.startsWith('VD-')),
      servicio: textoUnico(lineasVigentes.map((linea) => linea.producto || linea.tipo_certificado_clave || linea.categoria)) || 'Operación comercial',
      descripcionEmitido: textoUnico(lineasVigentes.map(descripcionLinea), '; '),
      tipoCertificado: tipoCertificadoCalculado,
      certificado: textoUnico(lineasVigentes.map((linea) => linea.numero_certificado)),
      chip: textoUnico(lineasVigentes.map((linea) => linea.numero_chip)),
      productoAdicional: textoUnico(productosAdicionales.map((linea) => linea.producto || linea.descripcion_snapshot || linea.codigo_producto)),
      cantidad: moneda(lineasVigentes.reduce((sum, linea) => sum + cantidadLinea(linea), 0)),
      tipoComprobante: textoUnico(docsVigentes.map(tipoComprobante)) || 'Sin comprobante',
      comprobante: textoUnico(docsVigentes.map(codigoComprobante).filter(Boolean)) || 'Sin comprobante',
      usuarioEmisorComprobante: textoUnico(docsVigentes.map((doc) => nombreUsuario((doc.usuario_emisor || (doc as any).usuario_emisor_creacion || (doc as any).usuario_creacion || (doc as any).usuariocreacion_username) ?? (doc as any).usuario_emisor_comprobante, '')).filter(Boolean)) || 'SIN REGISTRO',
      usuarioEmisorCertificado: textoUnico(lineasVigentes.map((linea) => nombreUsuario((linea as any).usuario_creacion_certificado || (linea as any).usuario_creacion || (linea as any).cert_usuario, '')).filter(Boolean)) || 'SIN REGISTRO',
      tieneSolicitudAnulacion: docsVigentes.some((doc) => Boolean((doc as any).documento_anulacion)) ? 'SÍ' : 'NO',
      anulado: anulacionNcRegistrada,
      estadoSolicitudAnulacion: (() => {
        const docs = docsVigentes.filter((doc) => (doc as any).documento_anulacion);
        if (!docs.length) return 'SIN SOLICITUD';
        if (docs.some((doc) => esVerdadero((doc as any).aceptada_anulacion_sunat) && (doc as any).fecha_anulacion_confirmacion)) return 'ACEPTADA';
        const est = String(docs[0]?.estado_solicitud_anulacion || '').toUpperCase();
        if (est === 'RECHAZADO') return 'RECHAZADA';
        if (est === 'PENDIENTE' || (docE => docE.estado === 'PENDIENTE_SUNAT')(docs[0])) return 'PENDIENTE';
        return est || 'PENDIENTE';
      })(),
      documentoAnulacion: textoUnico(docsVigentes.map((doc) => (doc as any).documento_anulacion).filter(Boolean)),
      fechaSolicitudAnulacion: (() => { const v = docsVigentes.map((d) => (d as any).fecha_anulacion_solicitud).find(Boolean); return v ? fechaLima(v) : ''; })(),
      estadoAnulacionFiscal: (() => {
        if (docsVigentes.some((doc) => esVerdadero((doc as any).aceptada_anulacion_sunat) && (doc as any).fecha_anulacion_confirmacion)) return 'ANULADO';
        if (docsVigentes.some((doc) => String((doc as any).estado_solicitud_anulacion || '').toUpperCase() === 'RECHAZADO')) return 'RECHAZADA';
        if (docsVigentes.some((doc) => (doc as any).documento_anulacion)) return 'PENDIENTE';
        return 'SIN SOLICITUD';
      })(),
      fechaConfirmacionAnulacion: (() => { const v = docsVigentes.map((d) => (d as any).fecha_anulacion_confirmacion).find(Boolean); return v ? fechaLima(v) : ''; })(),
      fechaAnulacionEfectiva: instanteAnulacion(docsVigentes),
      motivoAnulacion: textoUnico(docsVigentes.map((doc) => (doc as any).motivo_anulacion).filter(Boolean)),
      autorizadorAnulacion: textoUnico(docsVigentes.map((doc) => nombreUsuario((doc as any).usuario_autorizador_anulacion, '')).filter(Boolean)) || 'SIN REGISTRO',
      tieneNotaCredito: textoUnico(docsVigentes.map((doc) => (doc as any).notas_credito).filter(Boolean)) ? 'SÍ' : (docsVigentes.some((doc) => Number((doc as any).cantidad_notas_credito || 0) > 0) ? 'SÍ' : 'NO'),
      numeroNotaCredito: textoUnico(docsVigentes.map((doc) => (doc as any).notas_credito).filter(Boolean)),
      motivoNotaCredito: textoUnico(docsVigentes.map((doc) => (doc as any).motivo_nota_credito).filter(Boolean)),
      estadoNotaCredito: textoUnico(docsVigentes.map((doc) => (doc as any).estado_nota_credito).filter(Boolean)),
      fechaEmisionNotaCredito: textoUnico(docsVigentes.map((doc) => (doc as any).fecha_emision_nota_credito ? fechaLima((doc as any).fecha_emision_nota_credito) : '').filter(Boolean)),
      horaEmisionNotaCreditoC: (() => {
        const doc = docsVigentes.find((item) => Boolean((item as any).fecha_hora_emision_nota_credito));
        return doc ? horaEmisionNotaCredito(doc) : 'SIN REGISTRO';
      })(),
      autorizadorNotaCredito: textoUnico(docsVigentes.map((doc) => nombreUsuario((doc as any).usuario_autorizador_nota_credito, '')).filter(Boolean)) || 'SIN REGISTRO',
      importeNotaCredito: (() => { const v = docsVigentes.reduce((s, d) => s + Number((d as any).importe_nota_credito || 0), 0); return v ? moneda(v) : ''; })(),
      tipoAfectacionNotaCredito: (() => {
        const det = docsVigentes.map((d) => String((d as any).tipo_afectacion_nota_credito || '')).filter(Boolean).join(',');
        if (!det) return '';
        if (/TOTAL/i.test(det)) return 'TOTAL';
        if (/PARCIAL/i.test(det)) return 'PARCIAL';
        if (/CORRECCION|CORRECCIÓN/i.test(det)) return 'CORRECCIÓN';
        return det;
      })(),
      tipoPago: tiposPago, formaPago: formasPago, cortesiaDescuento: esCortesiaVenta ? 'CORTESÍA' : etiquetaDescuento(descuentos),
      detraccionSujeto: (() => { const d = docsVigentes.find((x) => (x as any).sujeto_detraccion != null || (x as any).sujetoDetraccion != null); return d ? (((d as any).sujeto_detraccion ?? (d as any).sujetoDetraccion) ? 'SÍ' : 'NO') : (docsVigentes.length ? 'PENDIENTE DE CLASIFICACIÓN' : 'NO'); })(),
      detraccionCodigo: (() => { const d = docsVigentes.find((x) => (x as any).sujeto_detraccion || (x as any).sujetoDetraccion) || docsVigentes[0]; return d ? ((d as any).detraccion_codigo || (d as any).detraccionCodigo || '') : ''; })(),
      detraccionDescripcion: (() => { const d = docsVigentes.find((x) => (x as any).sujeto_detraccion || (x as any).sujetoDetraccion) || docsVigentes[0]; return d ? ((d as any).detraccion_descripcion || (d as any).detraccionDescripcion || '') : ''; })(),
      detraccionPorcentaje: (() => { const d = docsVigentes.find((x) => (x as any).sujeto_detraccion || (x as any).sujetoDetraccion); const p = d ? ((d as any).detraccion_porcentaje ?? (d as any).detraccionPorcentaje) : null; return p == null ? '' : Number(p); })(),
      detraccionBase: (() => { const d = docsVigentes.find((x) => (x as any).sujeto_detraccion || (x as any).sujetoDetraccion); const b = d ? ((d as any).detraccion_base ?? (d as any).detraccionBase) : null; return b == null ? '' : moneda(Number(b)); })(),
      detraccionMonto: (() => { const d = docsVigentes.find((x) => (x as any).sujeto_detraccion || (x as any).sujetoDetraccion); const m = d ? ((d as any).detraccion_monto ?? (d as any).detraccionMonto) : null; return m == null ? '' : moneda(Number(m)); })(),
      detraccionNeto: (() => { const d = docsVigentes.find((x) => (x as any).sujeto_detraccion || (x as any).sujetoDetraccion); const n = d ? ((d as any).detraccion_neto ?? (d as any).detraccionNeto) : null; return n == null ? '' : moneda(Number(n)); })(),
      detraccionEstadoDeposito: (() => { const d = docsVigentes.find((x) => (x as any).sujeto_detraccion || (x as any).sujetoDetraccion); return d ? ((d as any).detraccion_estado_deposito || (d as any).detraccionEstadoDeposito || 'PENDIENTE') : 'NO_APLICA'; })(),
      detraccionConstanciaNro: (() => { const d = docsVigentes.find((x) => (x as any).sujeto_detraccion || (x as any).sujetoDetraccion); return d ? ((d as any).detraccion_constancia_nro || (d as any).detraccionConstanciaNro || '') : ''; })(),
      detraccionConstanciaFecha: (() => { const d = docsVigentes.find((x) => (x as any).sujeto_detraccion || (x as any).sujetoDetraccion); const f = d ? ((d as any).detraccion_constancia_fecha || (d as any).detraccionConstanciaFecha) : null; return f ? fechaLima(f) : ''; })(),
      importeBruto: brutoCalculado,
      descuento: descuentoCalculado,
      importeNeto: esCortesiaVenta ? 0 : importeNeto,
      importeConsiderado: esCortesiaVenta ? 0 : importeConsiderado,
      motivoExclusion: esCortesiaVenta ? 'CORTESÍA' : motivoExclusion,
      importePagado: importePagadoTexto,
      importePagadoNumerico,
      saldoPendiente,
      estadoCertificado: textoUnico(lineasVigentes.map((linea) => linea.certificado_estado)) || '-',
      estadoComprobante: textoUnico(docsVigentes.map(estadoFiscal)) || 'Sin comprobante'
    });
  }

  filas.sort((a, b) => numero(a.fecha) - numero(b.fecha) || String(a.operacion).localeCompare(String(b.operacion)));
  return filas;
}

/**
 * REGLAS DE CONSOLIDADO_DATOS:
 * 1. Cortesías: DEBEN APARECER con neto S/ 0.00, pagado S/ 0.00, saldo S/ 0.00, importeConsiderado = 0 (no inflan ingresos).
 * 2. Exclusiones obligatorias:
 *    - Anulaciones activas o pendientes y bajas fiscales.
 *    - Certificados anulados.
 *    - Notas de crédito registradas (pendientes, aceptadas, rechazadas o con error).
 *    - Borradores.
 *    - Una solicitud administrativa rechazada sin nota emitida no excluye la venta.
 */
export function esVentaComercialVigente(row: Record<string, ExcelCellValue>): boolean {
  const esCortesia = String(row.cortesiaDescuento || '').toUpperCase().includes('CORTES')
    || String(row.tipoPago || '').toUpperCase().includes('CORTES')
    || String(row.formaPago || '').toUpperCase().includes('CORTES')
    || row.motivoExclusion === 'CORTESÍA';

  // 1. Certificado anulado
  const certAnulado = String(row.estadoCertificado || '').toUpperCase().includes('ANULADO')
    || row.motivoExclusion === 'CERTIFICADO ANULADO';
  if (certAnulado) return false;

  // 2. Solicitud de anulación o baja fiscal activa (salvo si está explícitamente RECHAZADA)
  if (row.tieneSolicitudAnulacion === 'SÍ' || Boolean(row.documentoAnulacion)) {
    const estSol = String(row.estadoSolicitudAnulacion || '').toUpperCase();
    const estFisc = String(row.estadoAnulacionFiscal || '').toUpperCase();
    const esRechazada = estSol === 'RECHAZADA' || estSol === 'RECHAZADO' || estFisc === 'RECHAZADA' || estFisc === 'RECHAZADO';
    if (!esRechazada) return false;
  }

  // 3. Toda nota de crédito ya registrada sale del consolidado comercial.
  // El estado fiscal se conserva en la hoja "Notas de credito", incluido RECHAZADO.
  const tieneNC = row.tieneNotaCredito === 'SÍ'
    || Boolean(row.numeroNotaCredito)
    || Number(row.importeNotaCredito || 0) > 0
    || Boolean(row.tipoAfectacionNotaCredito)
    || Boolean(row.motivoExclusion && String(row.motivoExclusion).toUpperCase().includes('NC'));
  if (tieneNC) return false;

  // 4. Motivo de exclusión activo (que no sea RECHAZADA ni CORTESÍA)
  if (row.motivoExclusion && !['RECHAZADA', 'RECHAZADO', 'CORTESÍA', 'CORTESIA'].includes(String(row.motivoExclusion).toUpperCase())) {
    return false;
  }

  // 5. Las cortesías son válidas con importe neto 0. El resto requiere importeNeto > 0.
  if (esCortesia) return true;
  if (Number(row.importeNeto || 0) <= 0) return false;

  return true;
}

export function construirFilasConsolidadoVigente(filasBase: Array<Record<string, ExcelCellValue>>): Array<Record<string, ExcelCellValue>> {
  const vigentes: Array<Record<string, ExcelCellValue>> = filasBase.filter(esVentaComercialVigente).map((r): Record<string, ExcelCellValue> => {
    const esCortesia = String(r.cortesiaDescuento || '').toUpperCase().includes('CORTES')
      || String(r.tipoPago || '').toUpperCase().includes('CORTES')
      || String(r.formaPago || '').toUpperCase().includes('CORTES')
      || r.motivoExclusion === 'CORTESÍA';
    return {
      ...r,
      importeConsiderado: esCortesia ? 0 : r.importeNeto,
      motivoExclusion: esCortesia ? 'CORTESÍA' : ''
    };
  });

  const totales = vigentes.reduce<{ bruto: number; descuento: number; neto: number; pagado: number; saldo: number; detraccionBase: number; detraccionMonto: number; detraccionNeto: number }>((acc, row) => ({
    bruto: acc.bruto + numero(row.importeBruto),
    descuento: acc.descuento + numero(row.descuento),
    neto: acc.neto + numero(row.importeNeto),
    pagado: acc.pagado + numero((row as any).importePagadoNumerico ?? row.importePagado),
    saldo: acc.saldo + numero(row.saldoPendiente),
    detraccionBase: acc.detraccionBase + numero(row.detraccionBase),
    detraccionMonto: acc.detraccionMonto + numero(row.detraccionMonto),
    detraccionNeto: acc.detraccionNeto + numero(row.detraccionNeto)
  }), { bruto: 0, descuento: 0, neto: 0, pagado: 0, saldo: 0, detraccionBase: 0, detraccionMonto: 0, detraccionNeto: 0 });

  const filaTotalVentas: Record<string, ExcelCellValue> = {
    fecha: '', horaEmisionCertificadoC: '', horaEmisionComprobanteC: '',
    sede: 'TOTAL VENTAS VIGENTES', operacion: '', placa: '', cliente: '',
    documento: '', tipoOperacion: '', servicio: '', descripcionEmitido: '',
    tipoCertificado: '', certificado: '', chip: '', productoAdicional: '',
    cantidad: '', tipoComprobante: '', comprobante: '',
    usuarioEmisorComprobante: '', usuarioEmisorCertificado: '',
    tieneSolicitudAnulacion: '', anulado: '', estadoSolicitudAnulacion: '',
    documentoAnulacion: '', fechaSolicitudAnulacion: '', estadoAnulacionFiscal: '',
    fechaConfirmacionAnulacion: '', motivoAnulacion: '', tieneNotaCredito: '',
    numeroNotaCredito: '', motivoNotaCredito: '', estadoNotaCredito: '',
    fechaEmisionNotaCredito: '', importeNotaCredito: '', tipoAfectacionNotaCredito: '',
    tipoPago: '', formaPago: '', cortesiaDescuento: '',
    importeBruto: moneda(totales.bruto),
    descuento: moneda(totales.descuento),
    importeNeto: moneda(totales.neto),
    importeConsiderado: moneda(totales.neto),
    motivoExclusion: '',
    importePagado: moneda(totales.pagado),
    importePagadoNumerico: moneda(totales.pagado),
    saldoPendiente: moneda(totales.saldo),
    detraccionSujeto: '', detraccionCodigo: '', detraccionDescripcion: '', detraccionPorcentaje: '',
    detraccionBase: totales.detraccionBase ? moneda(totales.detraccionBase) : '',
    detraccionMonto: totales.detraccionMonto ? moneda(totales.detraccionMonto) : '',
    detraccionNeto: totales.detraccionNeto ? moneda(totales.detraccionNeto) : '',
    detraccionEstadoDeposito: '', detraccionConstanciaNro: '', detraccionConstanciaFecha: '',
    estadoCertificado: '', estadoComprobante: ''
  };

  const filaTotalPagado: Record<string, ExcelCellValue> = {
    fecha: '', horaEmisionCertificadoC: '', horaEmisionComprobanteC: '',
    sede: 'TOTAL PAGADO', operacion: '', placa: '', cliente: '',
    documento: '', tipoOperacion: '', servicio: '', descripcionEmitido: '',
    tipoCertificado: '', certificado: '', chip: '', productoAdicional: '',
    cantidad: '', tipoComprobante: '', comprobante: '',
    usuarioEmisorComprobante: '', usuarioEmisorCertificado: '',
    tieneSolicitudAnulacion: '', anulado: '', estadoSolicitudAnulacion: '',
    documentoAnulacion: '', fechaSolicitudAnulacion: '', estadoAnulacionFiscal: '',
    fechaConfirmacionAnulacion: '', motivoAnulacion: '', tieneNotaCredito: '',
    numeroNotaCredito: '', motivoNotaCredito: '', estadoNotaCredito: '',
    fechaEmisionNotaCredito: '', importeNotaCredito: '', tipoAfectacionNotaCredito: '',
    tipoPago: '', formaPago: '', cortesiaDescuento: '',
    importeBruto: '', descuento: '', importeNeto: '', importeConsiderado: '',
    motivoExclusion: '',
    importePagado: moneda(totales.pagado),
    importePagadoNumerico: moneda(totales.pagado),
    saldoPendiente: '', estadoCertificado: '', estadoComprobante: '',
    detraccionSujeto: '', detraccionCodigo: '', detraccionDescripcion: '', detraccionPorcentaje: '',
    detraccionBase: '', detraccionMonto: '', detraccionNeto: '',
    detraccionEstadoDeposito: '', detraccionConstanciaNro: '', detraccionConstanciaFecha: ''
  };

  return [...vigentes, filaTotalVentas, filaTotalPagado];
}

/**
 * REGLAS PARA HOJA ANULADOS:
 * - Operaciones con solicitud de anulación activa o pendiente.
 * - Operaciones con baja fiscal pendiente o confirmada.
 * - Certificado u operación anulada.
 * - NO incluir notas de crédito puras.
 * - NO incluir borradores ni solicitudes rechazadas sin anulación activa.
 */
export function esFilaAnulados(row: Record<string, ExcelCellValue>): boolean {
  const estCert = String(row.estadoCertificado || '').toUpperCase();
  const estComp = String(row.estadoComprobante || '').toUpperCase();
  if (estCert === 'BORRADOR' || estComp === 'BORRADOR') return false;

  const tieneSolAnulacion = row.tieneSolicitudAnulacion === 'SÍ' || Boolean(row.documentoAnulacion);
  const estSol = String(row.estadoSolicitudAnulacion || '').toUpperCase();
  const estFisc = String(row.estadoAnulacionFiscal || '').toUpperCase();
  const solRechazada = estSol === 'RECHAZADA' || estSol === 'RECHAZADO' || estFisc === 'RECHAZADA' || estFisc === 'RECHAZADO';

  if (tieneSolAnulacion && !solRechazada) {
    return true;
  }

  if (estFisc === 'ANULADO' || estFisc === 'PENDIENTE') {
    return true;
  }

  // Una nota de crédito total también anula el certificado, pero se informa en su propia hoja.
  if (esFilaNotasCredito(row)) return false;

  if (
    estCert.includes('ANULADO') ||
    estComp.includes('ANULADO') ||
    row.motivoExclusion === 'CERTIFICADO ANULADO' ||
    row.motivoExclusion === 'ANULACIÓN ACEPTADA' ||
    row.motivoExclusion === 'ANULACIÓN PENDIENTE'
  ) {
    return true;
  }

  return false;
}

/**
 * REGLAS PARA HOJA NOTAS DE CRÉDITO:
 * - Solicitudes de NC activas, pendientes o aprobadas.
 * - Notas de crédito en proceso, aceptadas, rechazadas o con error.
 * - El rechazo se muestra como incidencia fiscal; no se oculta ni se considera aceptado.
 * - NO incluir solicitudes administrativas rechazadas que nunca generaron una nota.
 * - NO incluir borradores.
 */
export function esFilaNotasCredito(row: Record<string, ExcelCellValue>): boolean {
  const estCert = String(row.estadoCertificado || '').toUpperCase();
  const estComp = String(row.estadoComprobante || '').toUpperCase();
  if (estCert === 'BORRADOR' || estComp === 'BORRADOR') return false;

  const tieneNC = row.tieneNotaCredito === 'SÍ'
    || Boolean(row.numeroNotaCredito)
    || Number(row.importeNotaCredito || 0) > 0
    || Boolean(row.tipoAfectacionNotaCredito)
    || Boolean(row.motivoExclusion && String(row.motivoExclusion).toUpperCase().includes('NC'));

  if (!tieneNC) return false;

  return true;
}

/**
 * Momento en que la anulación surtió efecto: el del certificado o, si la operación no tiene certificado anulado, el de la
 * confirmación de la baja. Mientras la baja está en trámite y el certificado sigue vigente, queda vacío.
 */
function instanteAnulacion(docs: Row[]): string {
  const certificado = docs.map((doc) => estado(doc.certificado_estado) === 'ANULADO' && doc.fecha_anulacion_certificado).find(Boolean);
  const baja = docs.map((doc) => esVerdadero(doc.aceptada_anulacion_sunat) && doc.fecha_anulacion_confirmacion).find(Boolean);
  return String(certificado || baja || '');
}

export function construirHojaAnulados(
  data: ReporteFinancieroResponse,
  nombre = 'Anulados'
): ExcelSheetDefinition {
  const sedes = (data.sedes || []).map((sede) => sede.planta_nombre || sede.planta_key).filter(Boolean);
  const filasBase = construirFilasReporteFinancieroBase(data, { incluirRevertidas: true });
  const filasAnulados = filasBase.filter(esFilaAnulados).map((row) => ({
    ...row,
    fechaAnulacionC: fechaExcel(row.fechaAnulacionEfectiva),
    horaAnulacionC: row.fechaAnulacionEfectiva ? formatearHoraLima(row.fechaAnulacionEfectiva) : ''
  }));
  return {
    name: nombre.slice(0, 31),
    title: 'OPERACIONES CON ANULACIÓN O BAJA FISCAL',
    metadata: [
      ['Fecha desde', data.metadatos?.desde || ''],
      ['Fecha hasta', data.metadatos?.hasta || ''],
      ['Sede', sedes.length ? textoUnico(sedes) : (data.metadatos?.plantas || []).join(', ')],
      ['Generado por', nombreUsuario(data.metadatos?.usuarioExportador, 'Usuario')]
    ],
    headerRow: 7,
    totalsRow: false,
    columns: obtenerColumnasAnulados(),
    rows: filasAnulados
  };
}

export function construirHojaNotasCredito(
  data: ReporteFinancieroResponse,
  nombre = 'Notas de credito'
): ExcelSheetDefinition {
  const sedes = (data.sedes || []).map((sede) => sede.planta_nombre || sede.planta_key).filter(Boolean);
  const filasBase = construirFilasReporteFinancieroBase(data, { incluirRevertidas: true });
  const filasNC = filasBase.filter(esFilaNotasCredito).map((row) => ({
    ...row,
    fechaNotaCreditoC: fechaExcel(row.fechaEmisionNotaCredito),
    horaEmisionNotaCreditoC: row.horaEmisionNotaCreditoC || 'SIN REGISTRO'
  }));
  return {
    name: nombre.slice(0, 31),
    title: 'OPERACIONES CON NOTA DE CRÉDITO',
    metadata: [
      ['Fecha desde', data.metadatos?.desde || ''],
      ['Fecha hasta', data.metadatos?.hasta || ''],
      ['Sede', sedes.length ? textoUnico(sedes) : (data.metadatos?.plantas || []).join(', ')],
      ['Generado por', nombreUsuario(data.metadatos?.usuarioExportador, 'Usuario')]
    ],
    headerRow: 7,
    totalsRow: false,
    columns: obtenerColumnasNotasCredito(),
    rows: filasNC
  };
}

/** Columnas propias de la hoja NC: fecha/hora de la nota, no del documento original. */
export function obtenerColumnasNotasCredito(): ExcelColumn[] {
  const columnasComunes = obtenerColumnasReporteFinanciero().filter((columna) => ![
    'fecha',
    'horaEmisionCertificadoC',
    'horaEmisionComprobanteC',
    'fechaEmisionNotaCredito'
  ].includes(columna.key));
  const columnasNC: ExcelColumn[] = [
    { key: 'fechaNotaCreditoC', header: 'Fecha de emisión de la nota de crédito', width: 22, format: 'date' },
    { key: 'horaEmisionNotaCreditoC', header: 'Hora de emisión de la nota de crédito', width: 20, format: 'text' },
    ...columnasComunes
  ];
  const indiceEstado = columnasNC.findIndex((columna) => columna.key === 'estadoNotaCredito');
  columnasNC.splice(indiceEstado + 1, 0, {
    key: 'autorizadorNotaCredito',
    header: 'Persona que autorizó la nota de crédito',
    width: 30
  });
  return columnasNC;
}

/** La hoja de anulaciones expone al decisor administrativo del flujo de autorización. */
export function obtenerColumnasAnulados(): ExcelColumn[] {
  // La emisión del comprobante y la anulación son fechas distintas: cada una lleva su columna.
  const columnasAnulados = obtenerColumnasReporteFinanciero().map((columna) => (
    columna.key === 'fecha' ? { ...columna, header: 'Fecha de emisión del comprobante' } : columna));
  columnasAnulados.splice(1, 0,
    { key: 'fechaAnulacionC', header: 'Fecha de anulación', width: 20, format: 'date' },
    { key: 'horaAnulacionC', header: 'Hora de anulación', width: 18, format: 'text' });
  const indiceEstado = columnasAnulados.findIndex((columna) => columna.key === 'estadoSolicitudAnulacion');
  columnasAnulados.splice(indiceEstado + 1, 0, {
    key: 'autorizadorAnulacion',
    header: 'Persona que autorizó la anulación',
    width: 30
  });
  return columnasAnulados;
}

export function construirFilasReporteFinanciero(data: ReporteFinancieroResponse): Array<Record<string, ExcelCellValue>> {
  const filas = construirFilasReporteFinancieroBase(data);
  const totales = filas.reduce<{ bruto: number; descuento: number; neto: number; considerado: number; pagado: number; saldo: number }>((acc, row) => {
    const esVigente = numero(row.importeConsiderado) > 0;
    const pagoComputable = esVigente ? Math.min(numero((row as any).importePagadoNumerico ?? row.importePagado), numero(row.importeConsiderado)) : 0;
    return {
      bruto: acc.bruto + numero(row.importeBruto),
      descuento: acc.descuento + numero(row.descuento),
      neto: acc.neto + numero(row.importeNeto),
      considerado: acc.considerado + numero(row.importeConsiderado),
      pagado: acc.pagado + pagoComputable,
      saldo: acc.saldo + (esVigente ? numero(row.saldoPendiente) : 0)
    };
  }, { bruto: 0, descuento: 0, neto: 0, considerado: 0, pagado: 0, saldo: 0 });
  const excluidos = filas.filter((r) => numero(r.importeConsiderado) === 0 && numero(r.importeNeto) > 0).length;
  const pagadoExcluido = moneda(filas.filter((r) => numero(r.importeConsiderado) === 0).reduce((s, r) => s + numero((r as any).importePagadoNumerico ?? r.importePagado), 0));
  filas.push({
    fecha: '', horaEmisionCertificadoC: '', horaEmisionComprobanteC: '', sede: 'TOTAL VENTAS VIGENTES', operacion: '', placa: '', cliente: '', documento: '', tipoOperacion: '', servicio: '',
    descripcionEmitido: '', tipoCertificado: '', certificado: '', chip: '', productoAdicional: '', cantidad: '',
    tipoComprobante: '', comprobante: '', usuarioEmisorComprobante: '', usuarioEmisorCertificado: '', tieneSolicitudAnulacion: '', anulado: '', estadoSolicitudAnulacion: '', documentoAnulacion: '', fechaSolicitudAnulacion: '', estadoAnulacionFiscal: '', fechaConfirmacionAnulacion: '', motivoAnulacion: '', tieneNotaCredito: '', numeroNotaCredito: '', motivoNotaCredito: '', estadoNotaCredito: '', fechaEmisionNotaCredito: '', importeNotaCredito: '', tipoAfectacionNotaCredito: '', tipoPago: '', formaPago: '', cortesiaDescuento: '', importeBruto: moneda(totales.bruto),
    descuento: moneda(totales.descuento), importeNeto: moneda(totales.neto), importeConsiderado: moneda(totales.considerado), motivoExclusion: excluidos ? `${excluidos} op(s) excluida(s)` : '', importePagado: moneda(totales.pagado),
    importePagadoNumerico: moneda(totales.pagado),
    saldoPendiente: moneda(totales.saldo), estadoCertificado: '', estadoComprobante: ''
  });
  filas.push({
    fecha: '', horaEmisionCertificadoC: '', horaEmisionComprobanteC: '', sede: 'TOTAL PAGADO', operacion: '', placa: '', cliente: '', documento: '', tipoOperacion: '', servicio: '',
    descripcionEmitido: '', tipoCertificado: '', certificado: '', chip: '', productoAdicional: '', cantidad: '',
    tipoComprobante: '', comprobante: '', usuarioEmisorComprobante: '', usuarioEmisorCertificado: '', tieneSolicitudAnulacion: '', anulado: '', estadoSolicitudAnulacion: '', documentoAnulacion: '', fechaSolicitudAnulacion: '', estadoAnulacionFiscal: '', fechaConfirmacionAnulacion: '', motivoAnulacion: '', tieneNotaCredito: '', numeroNotaCredito: '', motivoNotaCredito: '', estadoNotaCredito: '', fechaEmisionNotaCredito: '', importeNotaCredito: '', tipoAfectacionNotaCredito: '', tipoPago: '', formaPago: '', cortesiaDescuento: '', importeBruto: '',
    descuento: '', importeNeto: '', importeConsiderado: '', motivoExclusion: pagadoExcluido ? `excluido de op(s) no vigentes: S/ ${pagadoExcluido.toFixed(2)}` : '', importePagado: moneda(totales.pagado),
    importePagadoNumerico: moneda(totales.pagado),
    saldoPendiente: '', estadoCertificado: '', estadoComprobante: ''
  });
  return filas;
}

export function obtenerColumnasReporteFinanciero(): ExcelColumn[] {
  const cols = columnas(
    ['fecha', 'Fecha de emisión / operación', 21, 'date'], ['horaEmisionCertificadoC', 'Hora de emisión del certificado', 18, 'text'], ['horaEmisionComprobanteC', 'Hora de emisión del comprobante', 18, 'text'], ['sede', 'Sede', 20],
    ['placa', 'Placa', 13, 'text'], ['cliente', 'Cliente / razón social', 30], ['documento', 'Documento del cliente', 20, 'text'],
    ['tipoOperacion', 'Tipo de operación', 26], ['servicio', 'Servicio / producto vendido', 36],
    ['descripcionEmitido', 'Descripción de lo emitido', 55], ['tipoCertificado', 'Tipo de certificado', 24],
    ['certificado', 'Código del certificado', 22, 'text'], ['chip', 'Código del chip', 20, 'text'],
    ['productoAdicional', 'Producto adicional', 32], ['cantidad', 'Cantidad', 12, 'decimal2'],
    ['importeBruto', 'Importe bruto original (S/)', 23, 'currency'], ['cortesiaDescuento', 'Cortesía / Descuento', 28],
    ['descuento', 'Importe descontado (S/)', 23, 'currency'], ['importeNeto', 'Importe neto (S/)', 19, 'currency'],
    ['importeConsiderado', 'Importe considerado en total (S/)', 22, 'currency'], ['motivoExclusion', 'Motivo de exclusión del total', 24],
    ['tipoComprobante', 'Tipo de comprobante', 20], ['comprobante', 'Código del comprobante', 22, 'text'], ['usuarioEmisorCertificado', 'Usuario emisor del certificado', 22, 'text'], ['usuarioEmisorComprobante', 'Usuario emisor del comprobante', 22, 'text'],
    ['tieneSolicitudAnulacion', '¿Tiene solicitud de anulación?', 18], ['anulado', 'ANULACIÓN / NC REGISTRADA', 18], ['estadoSolicitudAnulacion', 'Estado de solicitud de anulación', 22], ['documentoAnulacion', 'Documento de anulación', 20], ['fechaSolicitudAnulacion', 'Fecha de solicitud de anulación', 22, 'text'], ['estadoAnulacionFiscal', 'Estado de anulación fiscal', 20], ['fechaConfirmacionAnulacion', 'Fecha de confirmación de anulación', 22, 'text'], ['motivoAnulacion', 'Motivo de anulación', 30],
    ['tieneNotaCredito', '¿Tiene nota de crédito?', 18], ['numeroNotaCredito', 'Número de nota de crédito', 22], ['motivoNotaCredito', 'Motivo de nota de crédito', 26], ['estadoNotaCredito', 'Estado de nota de crédito', 22], ['fechaEmisionNotaCredito', 'Fecha de emisión de nota de crédito', 22, 'text'], ['importeNotaCredito', 'Importe de nota de crédito (S/)', 22, 'currency'], ['tipoAfectacionNotaCredito', 'Tipo de afectación (TOTAL/PARCIAL/CORRECCIÓN)', 24],
    ['tipoPago', 'Tipo de pago', 20], ['formaPago', 'Forma de pago', 20], ['importePagado', 'Importe pagado (S/)', 24],
    ['detraccionSujeto', 'Sujeto a detracción (SÍ/NO)', 22],
    ['detraccionCodigo', 'Código SPOT', 16, 'text'],
    ['detraccionDescripcion', 'Descripción operación SPOT', 35],
    ['detraccionPorcentaje', 'Porcentaje detracción (%)', 20, 'decimal2'],
    ['detraccionBase', 'Base detracción (S/)', 20, 'currency'],
    ['detraccionMonto', 'Importe detracción (S/)', 20, 'currency'],
    ['detraccionNeto', 'Neto tras detracción (S/)', 20, 'currency'],
    ['detraccionEstadoDeposito', 'Estado depósito detracción', 22],
    ['detraccionConstanciaNro', 'Número de constancia SPOT', 22, 'text'],
    ['detraccionConstanciaFecha', 'Fecha depósito detracción', 22, 'date'],
    ['saldoPendiente', 'Saldo pendiente (S/)', 21, 'currency'],
    ['estadoCertificado', 'Estado del certificado', 21], ['estadoComprobante', 'Estado técnico / fiscal', 25]
  );
  cols.push({
    key: 'importePagadoNumerico',
    header: 'Importe pagado numérico',
    width: 15,
    format: 'currency',
    hidden: true
  });
  return cols;
}

/**
 * Datos comerciales y del vehículo que se agregan al final de Consolidado_Datos. Los encabezados
 * son los mismos de la hoja Datos, para no repetir el título "Placa" que ya tiene esta hoja.
 */
const COLUMNAS_DATOS_RELACIONADOS = columnas(
  ['ejecutivo', 'Ejecutivo (FT ,BV)', 26, 'text'], ['marcaVehiculo', 'Marca Vehículo (BV ,FT)', 22, 'text'],
  ['modeloVehiculo', 'Modelo Vehículo (FT ,BV)', 22, 'text'], ['motorVehiculo', 'Motor Vehículo (FT ,BV)', 24, 'text'],
  ['numeroCertificadoRelacionado', 'Numero Certificado (BV ,NC ,ND ,FT)', 40, 'text'],
  ['placaRelacionada', 'Placa (FT ,BV)', 16, 'text'],
  ['referenciaPago', 'Referencia de pago (ND ,BV ,FT ,NC)', 28, 'text'], ['telefono', 'Teléfono (ND ,FT ,BV ,NC)', 22, 'text'],
  ['tipoVehiculo', 'Tipo Vehículo (BV ,FT)', 22, 'text'],
  ['tipoHoja', 'Tipo de hoja', 22, 'text'], ['tallerVendedor', 'Taller vendedor', 34, 'text'],
  ['correlativoInicial', 'Correlativo inicial', 20, 'text'], ['correlativoFinal', 'Correlativo final', 20, 'text']
);

const claveVenta = (row: Row): string => row.operacion_id ? `OP-${row.operacion_id}` : row.venta_id ? `VD-${row.venta_id}`
  : row.certificado_id ? `CE-${row.certificado_id}` : '';

/**
 * Completa cada fila con los datos relacionados de su operación. Solo añade texto: no crea filas ni toca importes.
 * Varios valores se unen con coma, sin repetir y en el orden en que se registraron.
 * El certificado es el que se cobró en el comprobante; si después fue reemplazado se indica cuál está vigente.
 */
function agregarDatosRelacionados(
  data: ReporteFinancieroResponse,
  filas: Array<Record<string, ExcelCellValue>>,
  cabeceras: Row[]
): Array<Record<string, ExcelCellValue>> {
  const agrupar = (rows: Row[] | undefined, clave: (row: Row) => string) => {
    const grupos = new Map<string, Row[]>();
    for (const row of rows || []) {
      const key = clave(row);
      if (key) grupos.set(key, [...(grupos.get(key) || []), row]);
    }
    return grupos;
  };
  const lineas = agrupar(data.lineas, claveVenta);
  const docs = agrupar(data.comprobantes, (doc) => claveVenta(doc) || `F-${doc.id}`);
  const referencias = agrupar(cabeceras, (doc) => claveVenta(doc) || (doc.facturacion_id ? `F-${doc.facturacion_id}` : ''));
  const claveOrden = new Map((data.ordenes || []).map((orden) => [String(orden.id), claveVenta(orden)]));
  const claveDoc = new Map((data.comprobantes || []).map((doc) => [String(doc.id), claveVenta(doc) || `F-${doc.id}`]));
  const claveCertificado = new Map((data.lineas || []).filter((linea) => linea.certificado_id)
    .map((linea) => [String(linea.certificado_id), claveVenta(linea)]));
  const pagos = agrupar((data.pagos || []).filter(pagoConfirmado), (pago) => claveOrden.get(String(pago.orden_pago_id)) || claveVenta(pago));
  const descuentos = agrupar((data.descuentos || []).filter((item) => estado(item.estado) === 'APLICADO'), (item) =>
    claveOrden.get(String(item.orden_pago_id)) || claveDoc.get(String(item.facturacion_id))
    || claveCertificado.get(String(item.certificado_id)) || claveVenta(item));

  return filas.map((fila) => {
    const clave = String(fila.operacion || '');
    if (!clave) return fila;
    const docsVenta = docs.get(clave) || [];
    const lineasVenta = lineas.get(clave) || [];
    // Las ventas sin detalle comercial toman el certificado y el vehículo del propio comprobante.
    const origen = lineasVenta.length ? lineasVenta : docsVenta;
    const descuentosVenta = descuentos.get(clave) || [];
    return {
      ...fila,
      // Primero el asignado en el descuento; si no hay, quien atendió la venta, solo si está registrado como ejecutivo.
      ejecutivo: textoUnico(descuentosVenta.map((item) => item.ejecutivo)) || textoUnico(origen.map((row) => row.ejecutivo_atencion)),
      marcaVehiculo: textoUnico(origen.map((row) => row.vehiculo_marca)),
      modeloVehiculo: textoUnico(origen.map((row) => row.vehiculo_modelo)),
      motorVehiculo: textoUnico(origen.map((row) => row.vehiculo_motor)),
      numeroCertificadoRelacionado: textoUnico(origen.map((row) => row.numero_certificado && row.numero_certificado_vigente
        ? `${row.numero_certificado} (reemplazado por ${row.numero_certificado_vigente})` : row.numero_certificado)),
      placaRelacionada: textoUnico(origen.map((row) => row.vehiculo_placa)),
      referenciaPago: [...new Set((referencias.get(clave) || [])
        .flatMap((doc) => String(doc.referencia_pago_detallada || '').split(' | ')).filter(Boolean))].join(' | ')
        || textoUnico((pagos.get(clave) || []).map((pago) => pago.nrooperacionbanco || pago.nrooperaciontarjeta)),
      telefono: textoUnico(docsVenta.map((doc) => doc.telefono)),
      tipoVehiculo: textoUnico(origen.map((row) => row.vehiculo_tipo)),
      tipoHoja: textoUnico(lineasVenta.map((row) => row.hoja_nombre)),
      tallerVendedor: textoUnico(lineasVenta.map((row) => row.hoja_taller)),
      // Una venta que cruza lotes tiene varias líneas seguidas: se informa el primero y el último número.
      correlativoInicial: String(lineasVenta.find((row) => row.hoja_desde)?.hoja_desde || ''),
      correlativoFinal: String(lineasVenta.filter((row) => row.hoja_hasta).at(-1)?.hoja_hasta || '')
    };
  });
}

/** @deprecated Sustituido por construirHojaAnulados. Mantenido por compatibilidad retroactiva. */
export function construirHojaHistorial(
  data: ReporteFinancieroResponse,
  nombre = 'Historial'
): ExcelSheetDefinition {
  return construirHojaAnulados(data, nombre);
}

export function construirHojaConsolidado(
  data: ReporteFinancieroResponse,
  nombre = 'Consolidado_Datos',
  cabeceras: Row[] = []
): ExcelSheetDefinition {
  const sedes = (data.sedes || []).map((sede) => sede.planta_nombre || sede.planta_key).filter(Boolean);
  const filasBase = construirFilasReporteFinancieroBase(data);
  const ventasEmitidas = data.ventasEmitidas;
  const filasVigentes = ventasEmitidas
    ? filasConsolidadoEmitido(data, filasBase, ventasEmitidas)
    : construirFilasConsolidadoVigente(filasBase);
  return {
    name: nombre.slice(0, 31),
    title: 'REPORTE FINANCIERO CONSOLIDADO — INGRESOS VIGENTES',
    metadata: [
      ['Fecha desde', data.metadatos?.desde || ''],
      ['Fecha hasta', data.metadatos?.hasta || ''],
      ['Sede', sedes.length ? textoUnico(sedes) : (data.metadatos?.plantas || []).join(', ')],
      ['Generado por', nombreUsuario(data.metadatos?.usuarioExportador, 'Usuario')]
    ],
    headerRow: 7,
    totalsRow: true,
    columns: [...obtenerColumnasReporteFinanciero(), ...COLUMNAS_DATOS_RELACIONADOS],
    rows: agregarDatosRelacionados(data, filasVigentes, cabeceras)
  };
}

/**
 * Ventas de chips y hojas, una fila por línea vendida. El neto sale de la misma cuenta que usa el Dashboard: el importe vigente
 * de cada operación repartido entre sus líneas, así que su total coincide con «ventas de inventario».
 */
export function construirHojaVentasInventario(data: ReporteFinancieroResponse, nombre = 'Ventas de inventario'): ExcelSheetDefinition {
  const operaciones = new Map((data.operaciones || []).map((op) => [`OP-${op.id}`, op]));
  const documentos = new Map((data.comprobantes || []).map((doc) => [String(doc.id), doc]));
  const lineas = new Map<string, Row[]>();
  const agregar = (clave: string, linea: Row) => lineas.set(clave, [...(lineas.get(clave) || []), linea]);
  (data.lineas || []).forEach((linea) => agregar(`OP-${linea.operacion_id}`, linea));
  (data.ventasDirectas || []).filter((v) => v.detalle_id).forEach((v) => agregar(`VD-${v.id}`, { ...v, tipo_item: 'PRODUCTO', importe_total: v.importe_detalle }));
  const filas = (data.ventasEmitidas?.operaciones || []).flatMap((op) => {
    const todas = lineas.get(op.clave) || [];
    const total = todas.reduce((s, l) => s + Math.round(numero(l.importe_total) * 100), 0);
    const docs = op.documentos.map((id) => documentos.get(id)).filter((doc): doc is Row => Boolean(doc));
    const venta = operaciones.get(op.clave);
    let repartido = 0, acumulado = 0;
    return todas.map((l) => {
      // Reparto acumulado: la suma de las líneas da siempre el neto exacto de la operación.
      acumulado += Math.round(numero(l.importe_total) * 100);
      const hasta = total ? Math.round(op.neto * 100 * acumulado / total) : 0;
      const neto = (hasta - repartido) / 100;
      repartido = hasta;
      return { l, neto };
    }).filter(({ l }) => l.hoja_tipo || (!l.duplicado_id && !(l.certificado_id && estado(l.tipo_item) !== 'PRODUCTO'))).map(({ l, neto }) => ({
      fecha: fechaExcel(op.fecha), operacion: op.clave, sede: op.sede,
      tipoProducto: l.hoja_tipo ? 'Hojas para venta' : l.numero_chip ? 'Chips y porta chips' : 'Otros productos', producto: l.producto || l.descripcion_snapshot || '',
      tipoHoja: l.hoja_nombre || '', tallerVendedor: l.hoja_taller || '', correlativoInicial: l.hoja_desde || '', correlativoFinal: l.hoja_hasta || '', chip: l.numero_chip || '',
      cantidad: cantidadLinea(l), precioUnitario: moneda(l.precio_unitario), importe: moneda(l.importe_total), neto,
      cliente: textoUnico(docs.map((d) => d.nombre_razon_social)), documento: docs.map((d) => limpiarDocumentoCliente(d.tipo_documento_cliente, d.nro_documento)).find(Boolean) || '',
      operador: nombreUsuario(venta?.usuario_creacion || docs[0]?.usuario_emisor || docs[0]?.usuario_emisor_creacion, 'SIN REGISTRO'),
      tipoComprobante: textoUnico(docs.map(tipoComprobante)), comprobante: textoUnico(docs.map(codigoComprobante)), estado: textoUnico(docs.map(estadoFiscal))
    }));
  });
  return {
    name: nombre.slice(0, 31), title: 'VENTAS DE INVENTARIO — CHIPS Y HOJAS',
    metadata: [['Fecha desde', data.metadatos?.desde || ''], ['Fecha hasta', data.metadatos?.hasta || ''],
      ['Criterio', 'Una venta anulada se muestra con venta neta 0.00.'], ['Generado por', nombreUsuario(data.metadatos?.usuarioExportador, 'Usuario')]],
    headerRow: 7, totalsRow: true,
    columns: columnas(['fecha', 'Fecha de operación', 19, 'date'], ['operacion', 'Operación', 14], ['sede', 'Sede', 18], ['tipoProducto', 'Tipo de producto', 22], ['producto', 'Producto', 30],
      ['tipoHoja', 'Tipo de hoja', 20], ['tallerVendedor', 'Taller vendedor', 34], ['correlativoInicial', 'Correlativo inicial', 19, 'text'], ['correlativoFinal', 'Correlativo final', 19, 'text'], ['chip', 'Código del chip', 24, 'text'],
      ['cantidad', 'Cantidad', 12], ['precioUnitario', 'Precio unitario (S/)', 19, 'currency'], ['importe', 'Importe vendido (S/)', 20, 'currency'], ['neto', 'Venta neta (S/)', 18, 'currency'],
      ['cliente', 'Cliente', 36], ['documento', 'RUC / DNI', 16, 'text'], ['operador', 'Operador', 30], ['tipoComprobante', 'Tipo de comprobante', 19], ['comprobante', 'Comprobante', 20, 'text'], ['estado', 'Estado', 24]),
    rows: [...filas, { sede: 'TOTAL', cantidad: filas.filter((f) => f.neto > 0).reduce((s, f) => s + f.cantidad, 0), neto: moneda(filas.reduce((s, f) => s + f.neto, 0)) }]
  };
}

function filasConsolidadoEmitido(
  data: ReporteFinancieroResponse,
  filasBase: Array<Record<string, ExcelCellValue>>,
  ventas: NonNullable<ReporteFinancieroResponse['ventasEmitidas']>
): Array<Record<string, ExcelCellValue>> {
  const basePorOperacion = new Map(filasBase.map(fila => [String(fila.operacion), fila]));
  const documentos = new Map(data.comprobantes.map(doc => [String(doc.id), doc]));
  const operaciones = new Set(ventas.operaciones.map(op => op.clave));
  const filas: Array<Record<string, ExcelCellValue>> = ventas.operaciones.map(op => {
    const docs = op.documentos.map(id => documentos.get(id)).filter((doc): doc is Row => Boolean(doc));
    const base = basePorOperacion.get(op.clave);
    const doc = docs[0];
    return {
      ...base,
      sede: op.sede, operacion: op.clave, fecha: op.fecha,
      cliente: base?.cliente || doc?.nombre_razon_social || '',
      certificado: base?.certificado || doc?.numero_certificado || '',
      tipoComprobante: textoUnico(docs.map(tipoComprobante)), comprobante: textoUnico(docs.map(codigoComprobante)),
      usuarioEmisorComprobante: textoUnico(docs.map(d => nombreUsuario(d.usuario_emisor || d.usuario_emisor_creacion, ''))) || 'SIN REGISTRO',
      importeBruto: op.bruto, descuento: op.descuentos, importeNeto: op.neto, importeConsiderado: op.neto,
      importePagado: op.cobrado, importePagadoNumerico: op.cobrado, saldoPendiente: op.saldo,
      motivoExclusion: op.neto === 0 && op.ajustes > 0 ? 'REVERSIÓN FISCAL EFECTIVA' : op.neto === 0 && op.descuentos > 0 ? 'CORTESÍA' : ''
    };
  });
  for (const fila of filasBase) {
    if (!operaciones.has(String(fila.operacion))) filas.push({
      ...fila, importeConsiderado: 0, motivoExclusion: 'SIN COMPROBANTE EMITIDO EN EL PERÍODO'
    });
  }
  const t = ventas.totales;
  return [...filas,
    { sede: 'TOTAL VENTAS EMITIDAS', importeBruto: t.bruto, descuento: t.descuentos, importeNeto: t.neto,
      importeConsiderado: t.neto, importePagado: t.cobrado, saldoPendiente: t.saldo },
    { sede: 'TOTAL PAGADO', importePagado: t.cobrado }
  ];
}

export function construirHojasReporteFinanciero(data: ReporteFinancieroResponse): ExcelSheetDefinition[] {
  const sedes = (data.sedes || []).map((sede) => sede.planta_nombre || sede.planta_key).filter(Boolean);
  const hojas: ExcelSheetDefinition[] = [{
    name: 'Financiero Consolidado', title: 'REPORTE FINANCIERO CONSOLIDADO',
    metadata: [['Fecha desde', data.metadatos.desde], ['Fecha hasta', data.metadatos.hasta],
      ['Sede', sedes.length ? textoUnico(sedes) : data.metadatos.plantas.join(', ')], ['Generado por', nombreUsuario(data.metadatos.usuarioExportador, 'Usuario')]],
    headerRow: 7, totalsRow: true,
    columns: obtenerColumnasReporteFinanciero(),
    rows: construirFilasReporteFinanciero(data)
  }];
  if (data.caja) {
    hojas.push({
      name: 'Caja confirmada',
      columns: [{ key: 'concepto', header: 'Concepto' }, { key: 'importe', header: 'Importe S/', format: 'currency' }, { key: 'cantidad', header: 'Cantidad' }],
      rows: [
        { concepto: 'Cobros confirmados con evidencia', importe: data.caja.cobrosBrutos },
        { concepto: 'Históricos pendientes de conciliación', importe: data.caja.historicosPendientes },
        { concepto: 'Cantidad de históricos pendientes', cantidad: data.caja.cantidadHistoricosPendientes },
        { concepto: 'Devoluciones confirmadas', importe: data.caja.devoluciones },
        { concepto: 'Cobros netos confirmados', importe: data.caja.cobrosNetos },
        { concepto: 'Ventas netas fiscales', importe: data.caja.ventasNetas },
        { concepto: 'Saldo a favor al cierre', importe: data.caja.saldoAFavor },
      ],
    });
    if (data.historicosPendientes?.length) {
      hojas.push({
        name: 'CAN pendientes',
        columns: [
          { key: 'pago_id', header: 'Pago' }, { key: 'orden_pago_id', header: 'Orden' },
          { key: 'planta_key', header: 'Sede' }, { key: 'fecha_registro', header: 'Fecha de registro' },
          { key: 'medio_pago', header: 'Medio' }, { key: 'importe', header: 'Importe S/', format: 'currency' },
        ],
        rows: data.historicosPendientes.map(pago => ({ ...pago })),
      });
    }
    hojas.push({
      name: 'Devoluciones',
      columns: [
        { key: 'referencia', header: 'Referencia' }, { key: 'orden_pago_id', header: 'Orden' },
        { key: 'pago_id', header: 'Pago original' }, { key: 'credito_id', header: 'Nota de crédito' },
        { key: 'planta_key', header: 'Sede' }, { key: 'fecha_efectiva', header: 'Fecha efectiva' },
        { key: 'usuario', header: 'Usuario' }, { key: 'autorizacion', header: 'Autorización' },
        { key: 'motivo', header: 'Motivo' }, { key: 'importe', header: 'Importe S/', format: 'currency' },
      ],
      rows: (data.devoluciones || []).map(devolucion => ({ ...devolucion, importe: Number(devolucion.importe) })),
    });
  }
  if (data.ventasEmitidas) hojas.push(construirHojaVentasInventario(data));
  return hojas;
}

export function exportarReporteFinanciero(data: ReporteFinancieroResponse) {
  if (!data?.operaciones || !data?.comprobantes) throw new Error('El servidor no devolvió datos financieros.');
  exportarExcelVariasHojas(`faregas_reporte_financiero_${data.metadatos.desde}_${data.metadatos.hasta}`, construirHojasReporteFinanciero(data));
}
