import { useEffect, useState } from 'react';
import { Paginacion } from '../components/Paginacion';
import { faregasChipsApi, type KardexChips, type MovimientoKardexChips } from '../../services/faregas-chips.api';
import { UserDisplayName } from '../../components/ui/UserDisplayName';
import { Alert } from '../../components/ui/Alert';

const campo = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

const NOMBRES: Record<string, string> = {
  RECEPCION: 'Recepción física',
  DEVOLUCION: 'Devolución al Almacén central',
  REVERSION: 'Reversión de recepción sin origen',
  CONSOLIDACION: 'Consolidación de códigos',
  INGRESO: 'Ingreso de chips identificados',
  VENTA: 'Venta o uso en certificado',
  BAJA: 'Baja',
  AJUSTE: 'Devolución por anulación',
  RESERVA: 'Reserva',
  LIBERACION: 'Liberación de reserva',
};

const TIPOS = [...Object.entries(NOMBRES), ['TRANSFERENCIA', 'Transferencia']];

const nombreMovimientoKardex = (m: Pick<MovimientoKardexChips, 'tipo' | 'origen'>) =>
  m.tipo === 'TRANSFERENCIA'
    ? (m.origen === 'PENDIENTE' ? 'Transferencia de pendientes' : 'Transferencia de chips identificados')
    : NOMBRES[m.tipo] || m.tipo;

const detalle = (m: MovimientoKardexChips, nombreSede: (key: string | null) => string) => {
  const partes: string[] = [];
  if (m.otraSede) partes.push(m.salida > 0 ? `Salida a ${nombreSede(m.otraSede)}` : `Entrada desde ${nombreSede(m.otraSede)}`);
  if (m.informativo > 0) {
    partes.push(m.tipo === 'CONSOLIDACION'
      ? `${m.informativo} pendientes pasan a identificados (no cambia el stock físico)`
      : `${m.informativo} chip(s), no cambia el stock físico`);
  }
  if (m.codigos.length) partes.push(m.codigos.join(', ') + (Math.max(m.entrada, m.salida, m.informativo) > m.codigos.length ? '…' : ''));
  if (m.referencia) partes.push(m.referencia);
  return partes.join(' · ');
};

/**
 * Kardex resumido de la sede elegida en Inventario por sede. La sede y las existencias se muestran arriba, en la misma
 * página; aquí solo están los movimientos. `version` cambia después de cada registro para volver a consultar.
 */
export function KardexChipsSede({ sedeKey, version, nombreSede: nombre }: { sedeKey: string; version: number; nombreSede: (key: string | null) => string }) {
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [tipo, setTipo] = useState('');
  const [filtros, setFiltros] = useState({ desde: '', hasta: '', tipo: '' });
  const [pagina, setPagina] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [kardex, setKardex] = useState<KardexChips | null>(null);
  const [cargadoPara, setCargadoPara] = useState('');
  const [error, setError] = useState('');

  const clave = JSON.stringify([sedeKey, filtros, pagina, pageSize, version]);
  useEffect(() => {
    let vigente = true;
    faregasChipsApi.kardex({ plantaKey: sedeKey, ...filtros, page: pagina, pageSize })
      .then(data => { if (vigente) { setKardex(data); setError(''); } })
      .catch(e => { if (vigente) setError(errorMessage(e)); })
      .finally(() => { if (vigente) setCargadoPara(clave); });
    return () => { vigente = false; };
  }, [sedeKey, filtros, pagina, pageSize, version, clave]);
  const cargando = cargadoPara !== clave;

  const nombreSede = (key: string | null) => key === 'ALMACEN_CENTRAL' ? 'Almacén central' : nombre(key);
  const buscar = () => {
    if (desde && hasta && desde > hasta) { setError('La fecha Desde no puede ser posterior a la fecha Hasta.'); return; }
    setPagina(1);
    setFiltros({ desde, hasta, tipo });
  };

  return (
    <section className="space-y-3" aria-label="Kardex de la sede">
      <h2 className="font-semibold">Kardex de la sede</h2>
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <label className="text-xs font-bold text-slate-600">Movimiento
          <select className={`${campo} mt-1 bg-white`} value={tipo} onChange={e => setTipo(e.target.value)}>
            <option value="">Todos</option>{TIPOS.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select></label>
        <label className="text-xs font-bold text-slate-600">Desde
          <input type="date" className={`${campo} mt-1 bg-white`} value={desde} max={hasta || undefined} onChange={e => setDesde(e.target.value)} /></label>
        <label className="text-xs font-bold text-slate-600">Hasta
          <input type="date" className={`${campo} mt-1 bg-white`} value={hasta} min={desde || undefined} onChange={e => setHasta(e.target.value)} /></label>
        <button type="button" onClick={buscar} className="rounded-lg bg-fg-azul px-3 py-2 text-xs font-bold text-white hover:bg-fg-profundo">Buscar</button>
        <button type="button" onClick={() => { setDesde(''); setHasta(''); setTipo(''); setPagina(1); setFiltros({ desde: '', hasta: '', tipo: '' }); }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">Limpiar</button>
      </div>
      {error && <Alert tipo="error">{error}</Alert>}
      {kardex && <>
        <dl className="grid grid-cols-3 gap-2">
          {[
            [filtros.desde ? 'Saldo antes del rango' : 'Saldo inicial', filtros.desde ? kardex.saldoAntesDelRango : kardex.saldoInicial],
            ['Entradas', kardex.entradas], ['Salidas', kardex.salidas],
          ].map(([titulo, valor]) => (
            <div key={String(titulo)} className="rounded-xl border border-slate-200 bg-white p-3">
              <dt className="text-xs text-slate-600">{titulo}</dt><dd className="text-lg font-bold tabular-nums">{valor}</dd>
            </div>
          ))}
        </dl>
        {kardex.saldoInicial !== 0 && <p className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-900">
          El saldo inicial de {kardex.saldoInicial} corresponde a existencias cargadas antes de que se registraran movimientos. Se muestra para que el saldo cuadre con el stock físico.
        </p>}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-500"><tr>
                <th className="px-3 py-2 font-bold">Fecha y hora</th><th className="px-3 py-2 font-bold">Movimiento</th>
                <th className="px-3 py-2 text-right font-bold">Entrada</th><th className="px-3 py-2 text-right font-bold">Salida</th>
                <th className="px-3 py-2 text-right font-bold">Saldo</th><th className="px-3 py-2 font-bold">Referencia</th>
                <th className="px-3 py-2 font-bold">Usuario</th>
              </tr></thead>
              <tbody>
                {cargando && <tr><td colSpan={7} className="p-6 text-center">Cargando kardex…</td></tr>}
                {!cargando && kardex.movimientos.map((m, i) => (
                  <tr key={`${m.fecha}-${m.tipo}-${i}`} className="border-t border-slate-100">
                    <td className="px-3 py-2">{new Date(m.fecha).toLocaleString('es-PE', { timeZone: 'America/Lima' })}</td>
                    <td className="px-3 py-2 font-semibold text-slate-700">{nombreMovimientoKardex(m)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-emerald-700">{m.entrada || ''}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-red-700">{m.salida || ''}</td>
                    <td className="px-3 py-2 text-right font-bold tabular-nums text-slate-800">{m.saldo}</td>
                    <td className="max-w-[300px] truncate px-3 py-2" title={detalle(m, nombreSede)}>{detalle(m, nombreSede) || '-'}</td>
                    <td className="px-3 py-2"><UserDisplayName usuario={m.usuario} /></td>
                  </tr>
                ))}
                {!cargando && kardex.movimientos.length === 0 && <tr><td colSpan={7} className="p-6 text-center">Sin movimientos para estos filtros.</td></tr>}
              </tbody>
            </table>
          </div>
          <Paginacion resumen={kardex} onCambioPagina={setPagina} onCambioPageSize={(n) => { setPageSize(n); setPagina(1); }} etiqueta="movimiento" deshabilitado={cargando} />
        </div>
      </>}
    </section>
  );
}
