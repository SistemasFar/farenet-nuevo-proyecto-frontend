// Mismo cálculo que hace el servidor al guardar (faregas-precio-catalogo.service.js), que es quien decide.
const TASAS: Record<string, number> = { '10': 18, '17': 4 };
const AFECTACIONES = new Set(['10', '11', '12', '13', '14', '15', '16', '17', '20', '21', '30', '31', '32', '33', '34', '35', '36', '40']);

interface Precios {
  precio_unitario: number | null;
  precio_referencia: number | null;
  valor_referencial_unitario: number | null;
}

/** 40.00 gravado → 33.90 sin IGV y 40.00 referencial. Sin una afectación válida no se inventa el importe sin IGV. */
export const calcularPreciosCatalogo = (precioVenta: number | null, afectacion?: string | null): Precios => {
  if (precioVenta == null || !Number.isFinite(precioVenta)) return { precio_unitario: null, precio_referencia: null, valor_referencial_unitario: null };
  const codigo = String(afectacion ?? '').trim();
  const centavos = Math.round(Number(`${precioVenta}e2`));
  const venta = centavos / 100;
  const sinIgv = Math.round((centavos * 100) / (100 + (TASAS[codigo] || 0))) / 100;
  return { precio_unitario: AFECTACIONES.has(codigo) ? sinIgv : null, precio_referencia: venta, valor_referencial_unitario: venta };
};

/** Aclaración bajo el importe sin IGV. */
export const textoIgvCatalogo = (producto: { precio_unitario?: number | null; precio_referencia?: number | null } & { tipo_afectacion_igv?: string | null }): string => {
  const codigo = String(producto.tipo_afectacion_igv ?? '').trim();
  if (!AFECTACIONES.has(codigo)) return 'Indique un tipo de afectación IGV válido para calcularlo.';
  if (producto.precio_referencia == null || producto.precio_unitario == null) return 'Se calcula al escribir el precio de venta.';
  if (!TASAS[codigo]) return `La afectación ${codigo} no lleva IGV.`;
  return `IGV ${TASAS[codigo]} %: S/ ${(Math.round((producto.precio_referencia - producto.precio_unitario) * 100) / 100).toFixed(2)}`;
};

/** Lo que paga el cliente. precio_unitario va sin IGV y sólo se usa en productos antiguos que no tienen precio de venta. */
export const precioVentaCatalogo = (producto?: { precio_referencia?: number | null; precio_unitario?: number | null } | null): number | null =>
  producto?.precio_referencia ?? producto?.precio_unitario ?? null;
