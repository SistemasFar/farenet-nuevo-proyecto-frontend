import { useState } from 'react';
import { faregasHojasApi, type CatalogoHojas, type ClaveHoja, type ValidacionHojas } from '../../services/faregas-hojas.api';
import { evaluarRangoHojas, limpiarNumeroHoja, rangoHojas, soles } from '../../utils/hojas-venta';

export interface SeleccionHojas { tallerId: number | ''; puntoVentaId: number | ''; desde: string; hasta: string }

const campo = 'mt-1 w-full rounded-lg border border-slate-300 p-2 focus:border-blue-500 focus:outline-none disabled:bg-slate-100';

/** Datos propios de la venta de hojas. El precio y el total salen del inventario al validar: aquí no se escriben. */
export function VentaHojasCampos({ catalogo, clave, seleccion, onCambio, resultado, onResultado, onError, bloqueado, onOcupado }: {
  catalogo: CatalogoHojas; clave: ClaveHoja; seleccion: SeleccionHojas; onCambio: (cambio: Partial<SeleccionHojas>) => void;
  resultado: ValidacionHojas | null; onResultado: (r: ValidacionHojas | null) => void; onError: (mensaje: string) => void; bloqueado: boolean; onOcupado: (ocupado: boolean) => void;
}) {
  const [validando, setValidando] = useState(false);
  const tipo = catalogo.tipos.find((t) => t.clave === clave);
  const rango = evaluarRangoHojas(seleccion.desde, seleccion.hasta);
  const deshabilitado = bloqueado || validando;
  const talleres = catalogo.talleres.filter((t) => t.activo);
  const taller = talleres.find((t) => t.id === seleccion.tallerId);
  if (!tipo) return null;

  const validar = async () => {
    setValidando(true); onOcupado(true); onResultado(null); onError('');
    try { onResultado(await faregasHojasApi.validar(clave, seleccion.desde, seleccion.hasta)); }
    catch (e) { onError(e instanceof Error ? e.message : 'No se pudo validar la disponibilidad.'); }
    finally { setValidando(false); onOcupado(false); }
  };
  const precios = resultado ? [...new Set(resultado.lineas.map((l) => l.precio))] : [...new Set(tipo.rangos.map((r) => r.precio))];

  return <>
    <label className="block text-sm font-bold text-slate-700">Taller vendedor
      <select value={seleccion.tallerId} disabled={deshabilitado} onChange={(e) => onCambio({ tallerId: e.target.value ? Number(e.target.value) : '' })} className={campo}>
        <option value="">Seleccione el taller</option>
        {talleres.map((t) => <option key={t.id} value={t.id}>{t.razonSocial}{t.ruc ? ` · RUC ${t.ruc}` : ''}</option>)}
      </select>
    </label>
    {!talleres.length && <p className="text-sm font-semibold text-red-600">No hay talleres registrados. Un administrador los agrega en Inventario por sede, Hojas para venta.</p>}
    {taller && <p className="text-xs text-slate-500">El taller vende las hojas; el comprobante sale a nombre del cliente de la izquierda.</p>}
    {catalogo.puntosVenta.length > 1 && <label className="block text-sm font-bold text-slate-700">Punto de venta
      <select value={seleccion.puntoVentaId} disabled={deshabilitado} onChange={(e) => onCambio({ puntoVentaId: e.target.value ? Number(e.target.value) : '' })} className={campo}>
        {catalogo.puntosVenta.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
      </select>
    </label>}
    <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm">
      <div className="flex items-center justify-between"><span className="text-slate-700">{tipo.nombre} disponibles</span><strong className="text-fg-azul">{tipo.disponible.toLocaleString('es-PE')}</strong></div>
      {tipo.rangos.length > 0 && <div className="mt-1 max-h-20 overflow-y-auto font-mono text-xs text-slate-600">{tipo.rangos.map((r) => rangoHojas(r.desde, r.hasta)).join(', ')}</div>}
    </div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <label className="block text-sm font-bold text-slate-700">Correlativo inicial
        <input inputMode="numeric" autoComplete="off" value={seleccion.desde} disabled={deshabilitado} onChange={(e) => onCambio({ desde: limpiarNumeroHoja(e.target.value) })} className={campo} /></label>
      <label className="block text-sm font-bold text-slate-700">Correlativo final
        <input inputMode="numeric" autoComplete="off" value={seleccion.hasta} disabled={deshabilitado} onChange={(e) => onCambio({ hasta: limpiarNumeroHoja(e.target.value) })} className={campo} /></label>
      <label className="block text-sm font-bold text-slate-700">Cantidad
        <input readOnly tabIndex={-1} value={rango.cantidad || ''} className={`${campo} bg-slate-100`} /></label>
    </div>
    {rango.error && <p className="text-sm font-semibold text-red-600">{rango.error}</p>}
    <div className="flex items-center justify-between text-sm text-slate-600"><span>Precio unitario (del inventario)</span><strong className="text-slate-800">{precios.length ? precios.map(soles).join(' / ') : 'Sin precio'}</strong></div>
    <div className="flex justify-end">
      <button type="button" onClick={() => void validar()} disabled={!rango.cantidad || deshabilitado} aria-busy={validando} className="rounded-lg bg-fg-azul px-4 py-2 text-xs font-bold text-white shadow transition hover:bg-[#041e56] disabled:cursor-not-allowed disabled:opacity-50">
        {validando ? 'Validando...' : 'Validar disponibilidad'}</button>
    </div>
    {resultado && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm" aria-live="polite">
      <p className="font-bold text-emerald-700">✓ {resultado.mensaje}</p>
      {resultado.lineas.length > 1 && <ul className="mt-1 text-xs text-slate-700">{resultado.lineas.map((l) => <li key={l.desde}>{rangoHojas(l.desde, l.hasta)}: {l.cantidad} × {soles(l.precio)} = {soles(l.importe)}</li>)}</ul>}
    </div>}
  </>;
}
