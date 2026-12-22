import { FaregasTitle } from '@/modules/faregas/components/FaregasTypography';
import { arc, pie } from 'd3-shape';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { MainLayoutContext } from './MainLayout';
import { faregasDashboardApi, type FiltrosDashboard, type VentasEmitidasDashboard } from '../../services/faregas-dashboard.api';
import { obtenerRangoRapido, validarRangoFechasDashboard } from '../../utils/faregas-dashboard-fechas';
import { DASHBOARD_TAB_CONFIG, resolverPermisosDashboard } from './dashboard-config';

const moneda = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const cantidad = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });
const porcentaje = (n: number) => cantidad.format(n) + ' %';
const azul = '#16458a';
const naranja = '#b64a15';
const verde = '#0f766e';
const violeta = '#674795';
const coloresTipo: Record<string, string> = { certificados: azul, duplicados: naranja, hojas: verde, productos: violeta };
const explicacion = {
  neto: 'Importe vendido con comprobantes emitidos, después de descuentos y ajustes. No incluye borradores ni ventas sin comprobante.',
  comprobantes: 'Cantidad de facturas y boletas emitidas durante el período. Cada comprobante se cuenta una sola vez.',
  certificados: 'Cantidad de certificados emitidos. Los certificados de cortesía se cuentan como emisión, pero su venta es S/ 0.00.',
  ajustes: 'Importes descontados de las ventas por descuentos comerciales, cortesías, notas de crédito y anulaciones efectivas, sin duplicarlos.',
  cortesias: 'Cantidad de comprobantes de cortesía emitidos. Su importe neto es S/ 0.00.',
  sedes: 'Muestra cuánto vendió cada sede con comprobantes emitidos.',
  composicion: 'Distribución de las ventas netas según el tipo de servicio o producto facturado.',
  usuarios: 'Indica qué usuario emitió los comprobantes y cuánto representa su venta neta.',
  detalleSedes: 'Conciliación de ventas por sede, calculada con los mismos datos del reporte Documentos emitidos — Extendido.',
  detalleUsuarios: 'Detalle de las operaciones facturadas por cada usuario, según el emisor del comprobante.',
  detalleTipos: 'Muestra la cantidad facturada, el importe neto y su participación. Las notas de crédito y anulaciones se explican en el detalle por sede.',
};
const campo = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16458a]';

function Ayuda({ titulo, texto }: { titulo: string; texto: string }) {
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [encima, setEncima] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setAbierto(false);
    };
    document.addEventListener('pointerdown', cerrar);
    return () => document.removeEventListener('pointerdown', cerrar);
  }, [abierto]);
  const visible = abierto || encima;
  return (
    <span ref={ref} className="relative inline-flex items-center"
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setEncima(true); }} onPointerLeave={() => setEncima(false)}>
      <button type="button" aria-label={`Explicación de ${titulo}`} aria-expanded={visible} aria-describedby={visible ? id : undefined}
        onClick={() => { setAbierto(!abierto && !encima); setEncima(false); }}
        onKeyDown={(event) => { if (event.key === 'Escape') { setAbierto(false); setEncima(false); } }}
        onBlur={() => { setAbierto(false); setEncima(false); }}
        className="inline-flex size-7 items-center justify-center rounded-full opacity-75 hover:bg-black/5 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2">
        <span aria-hidden="true" className="text-base leading-none">ⓘ</span>
      </button>
      {visible && <span id={id} role="tooltip" className="pointer-events-none absolute right-0 top-full z-20 w-52 max-w-[75vw] rounded-lg border border-slate-200 bg-white p-3 text-left text-xs font-normal leading-relaxed text-slate-700 shadow-xl">
        {texto}
      </span>}
    </span>
  );
}

function Indicador({ titulo, valor, texto, principal = false }: { titulo: string; valor: string; texto: string; principal?: boolean }) {
  return <article className={`flex min-h-28 flex-col justify-between rounded-xl border px-4 py-3 shadow-sm ${principal
    ? 'border-[#0c2860] bg-[#0c2860] text-white' : 'border-slate-200 bg-white text-slate-900'}`}>
    <div className="flex items-center justify-between gap-2 text-sm font-semibold"><span>{titulo}</span><Ayuda titulo={titulo} texto={texto} /></div>
    <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{valor}</p>
  </article>;
}

function Seccion({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <div className="mb-4 flex items-center justify-between gap-2 text-[#0c2860]">
      <h2 className="text-base font-bold">{titulo}</h2><Ayuda titulo={titulo} texto={texto} />
    </div>
    {children}
  </section>;
}

type Celda = string | number;
function Tabla({ columnas, filas, total }: { columnas: string[]; filas: Array<{ id: string; valores: Celda[] }>; total?: Celda[] }) {
  if (filas.length === 0) return <p className="py-3 text-sm text-slate-500">Sin movimientos en este período.</p>;
  return <div className="max-h-72 overflow-auto" tabIndex={0} role="region" aria-label={`Tabla de ${columnas[0].toLowerCase()}`}>
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-[#f0f4fa] text-slate-700">
        <tr>{columnas.map((col, i) => <th key={col} scope="col" className={`whitespace-nowrap px-3 py-2 text-xs font-semibold ${i ? 'text-right' : 'text-left'}`}>{col}</th>)}</tr>
      </thead>
      <tbody>{filas.map(({ id, valores }) => <tr key={id} className="border-b border-slate-100 text-slate-700">
        {valores.map((valor, i) => <td key={columnas[i]} className={`px-3 py-2.5 ${i ? 'whitespace-nowrap text-right tabular-nums' : 'font-medium'}`}>{valor}</td>)}
      </tr>)}</tbody>
      {total && <tfoot className="sticky bottom-0 bg-[#f0f4fa] font-bold text-[#0c2860]">
        <tr>{total.map((valor, i) => <td key={columnas[i]} className={`whitespace-nowrap px-3 py-2 ${i ? 'text-right tabular-nums' : ''}`}>{valor}</td>)}</tr>
      </tfoot>}
    </table>
  </div>;
}


type PuntoGrafico = { id: string; etiqueta: string; valor: number };

function Marca({ color }: { color: string }) {
  return <span aria-hidden="true" className="inline-block size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

function DonaVentas({ tipos, total }: { tipos: VentasEmitidasDashboard['tipos']; total: number }) {
  const [activo, setActivo] = useState<string | null>(null);
  const seleccion = tipos.find(t => t.id === activo);
  const segmentos = pie<VentasEmitidasDashboard['tipos'][number]>().sort(null).value(t => t.neto)(tipos.filter(t => t.neto > 0));
  const trazar = arc<(typeof segmentos)[number]>().innerRadius(45).outerRadius(65);
  return <figure className="relative">
    <svg viewBox="0 0 140 140" width="160" height="160" className="mx-auto max-w-full" aria-label="Composición de ventas">
      <g transform="translate(70 70)">
        <circle r="55" fill="none" stroke="#e2e8f0" strokeWidth="20" />
        {segmentos.map(segmento => {
          const { id, tipo, neto, participacion } = segmento.data;
          return <path key={id} d={trazar(segmento) ?? undefined} fill={coloresTipo[id] || azul} stroke="white"
            strokeWidth={segmentos.length > 1 ? 1.5 : 0} tabIndex={0} role="img"
            aria-label={`${tipo}: ${moneda.format(neto)} · ${porcentaje(participacion)}`}
            onMouseEnter={() => setActivo(id)} onMouseLeave={() => setActivo(null)}
            onFocus={() => setActivo(id)} onBlur={() => setActivo(null)} />;
        })}
        <text textAnchor="middle" y="-3" fill="#475569" fontSize="9">Venta neta</text>
        <text textAnchor="middle" y="11" fill="#0c2860" fontSize="10" fontWeight="bold">{moneda.format(total)}</text>
      </g>
    </svg>
    {seleccion && <span role="tooltip" className="pointer-events-none absolute left-0 top-0 rounded-lg border border-slate-200 bg-white p-2 text-xs shadow-sm">
      {seleccion.tipo} · {moneda.format(seleccion.neto)} · {porcentaje(seleccion.participacion)}
    </span>}
    <ul aria-label="Participación por tipo de venta" className="mt-3 space-y-2">
      {tipos.map(({ id, tipo, neto, participacion }) => <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-slate-700"><Marca color={coloresTipo[id] || azul} />{tipo}</span>
        <span className="tabular-nums text-slate-600">{moneda.format(neto)} · {porcentaje(participacion)}</span>
      </li>)}
    </ul>
  </figure>;
}

function BarrasVerticales({ etiqueta, filas, enDinero = true }: { etiqueta: string; filas: PuntoGrafico[]; enDinero?: boolean }) {
  const [activo, setActivo] = useState<string | null>(null);
  if (!filas.length) return <p className="py-3 text-sm text-slate-500">Sin movimientos en este período.</p>;
  const unidad = enDinero ? 'Venta neta (S/)' : 'Comprobantes';
  const color = enDinero ? azul : verde;
  const formato = enDinero ? moneda : cantidad;
  const seleccion = filas.find(f => f.id === activo);
  const maximo = Math.max(0, ...filas.map(f => f.valor));
  const minimo = Math.min(0, ...filas.map(f => f.valor));
  const pasoBruto = (maximo - minimo || 1) / 4;
  const orden = 10 ** Math.floor(Math.log10(pasoBruto));
  const factor = [1, 2, 5, 10].find(n => n * orden >= pasoBruto) ?? 10;
  const paso = Math.max(enDinero ? 0.01 : 1, factor * orden);
  const desde = Math.floor(minimo / paso);
  const hasta = Math.max(desde + 1, Math.ceil(maximo / paso));
  const eje = 54;
  const ancho = Math.max(256, eje + 12 + filas.length * 62);
  const anchoCategoria = (ancho - eje - 12) / filas.length;
  const anchoBarra = Math.min(28, anchoCategoria * 0.55);
  const y = (valor: number) => 155 - (valor - desde * paso) * 135 / ((hasta - desde) * paso);
  const cero = y(0);
  return <figure className="relative">
    <figcaption className="flex items-center gap-1.5 text-xs text-slate-600"><Marca color={color} />{unidad}</figcaption>
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${ancho} 185`} width={ancho} height="185" className="mx-auto" aria-label={etiqueta}>
        {Array.from({ length: hasta - desde + 1 }, (_, i) => {
          const indice = desde + i;
          const valor = indice * paso;
          return <g key={indice} aria-hidden="true">
            <line x1={eje} x2={ancho - 12} y1={y(valor)} y2={y(valor)} stroke={indice === 0 ? '#64748b' : '#e2e8f0'} />
            <text x={eje - 6} y={y(valor)} dy=".32em" textAnchor="end" fontSize="9" fill="#475569">{cantidad.format(valor)}</text>
          </g>;
        })}
        <line x1={eje} x2={eje} y1="20" y2="155" stroke="#64748b" />
        {filas.map((f, indice) => {
          const x = eje + (indice + 0.5) * anchoCategoria;
          return <g key={f.id} tabIndex={0} role="img" aria-label={`${f.etiqueta}: ${formato.format(f.valor)}`}
            onMouseEnter={() => setActivo(f.id)} onMouseLeave={() => setActivo(null)}
            onFocus={() => setActivo(f.id)} onBlur={() => setActivo(null)}>
            <rect x={x - anchoCategoria / 2} y="20" width={anchoCategoria} height="159" fill="transparent" />
            <rect x={x - anchoBarra / 2} y={Math.min(y(f.valor), cero)} width={anchoBarra}
              height={Math.abs(y(f.valor) - cero)} fill={color} />
            <text x={x} y="172" textAnchor="middle" fill="#475569" fontSize="9">
              {f.etiqueta.length > 11 ? f.etiqueta.slice(0, 9) + '…' : f.etiqueta}
            </text>
          </g>;
        })}
      </svg>
    </div>
    {seleccion && <span role="tooltip" className="pointer-events-none absolute right-0 top-0 rounded-lg border border-slate-200 bg-white p-2 text-xs shadow-sm">
      {seleccion.etiqueta} · {formato.format(seleccion.valor)} · {unidad}
    </span>}
  </figure>;
}

function CompararEmisores({ usuarios }: { usuarios: VentasEmitidasDashboard['usuarios'] }) {
  const [medida, setMedida] = useState<'neto' | 'comprobantes'>('neto');
  const opciones = [['neto', 'Venta neta'], ['comprobantes', 'Comprobantes']] as const;
  const filas = [...usuarios].sort((a, b) => b[medida] - a[medida]).map(u => ({
    id: u.usuario, etiqueta: u.usuario || 'Sin registro', valor: u[medida]
  }));
  return <>
    <div className="mb-2 inline-flex rounded-lg bg-slate-100 p-1" role="group" aria-label="Comparar usuarios por">
      {opciones.map(([id, nombre]) => <button key={id} type="button" aria-pressed={medida === id} onClick={() => setMedida(id)}
        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${medida === id ? 'bg-white text-[#0c2860] shadow-sm' : 'text-slate-600'}`}>
        {nombre}
      </button>)}
    </div>
    <BarrasVerticales etiqueta="Comparación por emisor" filas={filas} enDinero={medida === 'neto'} />
  </>;
}

function Resumen({ datos }: { datos: VentasEmitidasDashboard }) {
  return <div className="grid gap-4 xl:grid-cols-3">
    <Seccion titulo="Composición de ventas" texto={explicacion.composicion}>
      <DonaVentas tipos={datos.tipos} total={datos.totales.neto} />
    </Seccion>
    <Seccion titulo="Ventas netas por sede" texto={explicacion.sedes}>
      <BarrasVerticales etiqueta="Ventas netas por sede" filas={datos.sedes.map((s, i) => ({
        id: String(i), etiqueta: s.sede, valor: s.neto
      }))} />
    </Seccion>
    <Seccion titulo="Usuarios emisores" texto={explicacion.usuarios}>
      <CompararEmisores usuarios={datos.usuarios} />
    </Seccion>
  </div>;
}

function Detalle({ datos }: { datos: VentasEmitidasDashboard }) {
  const t = datos.totales;
  return <div className="grid gap-4 xl:grid-cols-2">
    <div className="xl:col-span-2"><Seccion titulo="Detalle por sede" texto={explicacion.detalleSedes}>
      <Tabla columnas={['Sede', 'Bruto emitido', 'Descuentos', 'NC / Anulaciones', 'Venta neta']}
        filas={datos.sedes.map((s, i) => ({ id: String(i), valores: [s.sede, moneda.format(s.bruto), moneda.format(s.descuentos), moneda.format(s.ajustes), moneda.format(s.neto)] }))}
        total={['Total', moneda.format(t.bruto), moneda.format(t.descuentos), moneda.format(t.ajustes), moneda.format(t.neto)]} />
    </Seccion></div>
    <Seccion titulo="Detalle por usuario" texto={explicacion.detalleUsuarios}>
      <Tabla columnas={['Usuario', 'Certificados', 'Duplicados', 'Chips / Hojas', 'Venta neta']}
        filas={datos.usuarios.map(u => ({ id: u.usuario, valores: [u.usuario || 'Sin registro', u.certificados, u.duplicados, cantidad.format(u.productos), moneda.format(u.neto)] }))} />
    </Seccion>
    <Seccion titulo="Detalle por tipo de venta" texto={explicacion.detalleTipos}>
      <Tabla columnas={['Tipo', 'Cantidad', 'Venta neta', 'Participación']}
        filas={datos.tipos.map(tipo => ({ id: tipo.id, valores: [tipo.tipo, cantidad.format(tipo.cantidad), moneda.format(tipo.neto), porcentaje(tipo.participacion)] }))} />
      {t.ajustes > 0 && <p className="mt-3 text-xs text-slate-600">NC y anulaciones ya descontadas de la venta neta · {moneda.format(t.ajustes)}</p>}
    </Seccion>
  </div>;
}

export function FaregasDashboardView() {
  const contexto = useOutletContext<MainLayoutContext>();
  const { puedeVerGlobal, puedeExportar } = resolverPermisosDashboard(contexto?.permisos);
  const [tab, setTab] = useState<'resumen' | 'detalle'>('resumen');
  const [filtros, setFiltros] = useState<FiltrosDashboard>(() => obtenerRangoRapido('30D'));
  const [revision, actualizar] = useState(0);
  const [resultado, setResultado] = useState<VentasEmitidasDashboard | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const { desde = '', hasta = '', plantaKey = '', usuario = '' } = filtros;
  const plantaActiva = contexto?.plantaKey || '';
  const validacion = validarRangoFechasDashboard(desde, hasta);
  const efectivo = puedeVerGlobal ? plantaKey : plantaActiva;

  useEffect(() => {
    if (!validarRangoFechasDashboard(desde, hasta).valido) return;
    const consulta = new AbortController();
    setCargando(true);
    setError('');
    setResultado(null);
    void faregasDashboardApi.obtenerVentasEmitidas({
      desde, hasta, usuario, plantaKey: efectivo || undefined, alcance: puedeVerGlobal ? 'GLOBAL' : 'SEDE'
    }, { signal: consulta.signal }).then((datos) => {
      if (!consulta.signal.aborted) setResultado(datos);
    }).catch((fallo: unknown) => {
      if (!consulta.signal.aborted) setError(fallo instanceof Error ? fallo.message : 'No se pudieron consultar las ventas.');
    }).finally(() => {
      if (!consulta.signal.aborted) setCargando(false);
    });
    return () => consulta.abort();
  }, [desde, hasta, usuario, efectivo, puedeVerGlobal, revision]);

  const aplicar = (cambio: Partial<FiltrosDashboard>) => setFiltros((actuales) => ({ ...actuales, ...cambio }));
  const totales = resultado?.totales;
  return <div className="fg-dashboard-emitidas space-y-4 pb-6">
    <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 border-l-4 border-l-orange-500 bg-white px-5 py-4 shadow-sm">
      <FaregasTitle className="text-[#0c2860]">Dashboard de ventas</FaregasTitle>
      {puedeExportar && <a href="/faregas/reportes-financieros" className="text-sm font-semibold text-blue-700 hover:underline">Reportes financieros</a>}
    </header>
    <form className="grid items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
      onSubmit={(event) => { event.preventDefault(); actualizar((n) => n + 1); }}>
      <label className="text-sm font-semibold text-slate-700">Fecha desde<input className={campo} type="date" value={desde} max={hasta} onChange={(e) => aplicar({ desde: e.target.value })} /></label>
      <label className="text-sm font-semibold text-slate-700">Fecha hasta<input className={campo} type="date" value={hasta} min={desde} onChange={(e) => aplicar({ hasta: e.target.value })} /></label>
      <label className="text-sm font-semibold text-slate-700">Sede
        <select className={campo} value={efectivo} disabled={!puedeVerGlobal} onChange={(e) => aplicar({ plantaKey: e.target.value })}>
          {puedeVerGlobal ? <option value="">Todas las sedes autorizadas</option> : <option value={plantaActiva}>{contexto?.plantaNombre || 'Sede actual'}</option>}
          {puedeVerGlobal && contexto?.plantasDisponibles.map((s) => <option key={s.key} value={s.key}>{s.nombre}</option>)}
        </select>
      </label>
      {(tab === 'detalle' || usuario) && <label className="text-sm font-semibold text-slate-700">Usuario emisor
        <select className={campo} value={usuario} onChange={(e) => aplicar({ usuario: e.target.value })}>
          <option value="">Todos</option>
          {[...new Set([...(resultado?.emisores || []), ...(usuario ? [usuario] : [])])].map(u => <option key={u}>{u}</option>)}
        </select>
      </label>}
      <button className="flex items-center justify-center gap-2 rounded-lg bg-[#0c2860] px-4 py-2 text-sm font-semibold text-white hover:bg-[#16458a] disabled:opacity-50 lg:col-start-5"
        type="submit" disabled={!validacion.valido || cargando}>Actualizar</button>
    </form>
    <nav aria-label="Secciones del Dashboard" className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
      {DASHBOARD_TAB_CONFIG.map(({ id, label }) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}
        className={`rounded-lg px-4 py-2 text-sm font-bold ${tab === id ? 'bg-[#eaf0fa] text-[#0c2860] ring-1 ring-inset ring-blue-200' : 'text-slate-600 hover:bg-slate-50'}`}>
        {label}
      </button>)}
    </nav>
    {!validacion.valido && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{validacion.mensaje}</p>}
    {validacion.valido && error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
    {validacion.valido && cargando && <p role="status" className="px-1 py-3 text-sm text-slate-600">Consultando ventas emitidas…</p>}
    {validacion.valido && resultado && totales && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tab === 'resumen' && <Indicador titulo="Venta neta emitida" valor={moneda.format(totales.neto)} texto={explicacion.neto} principal />}
        <Indicador titulo="Comprobantes emitidos" valor={cantidad.format(totales.comprobantes)} texto={explicacion.comprobantes} />
        {tab === 'resumen'
          ? <Indicador titulo="Certificados emitidos" valor={cantidad.format(totales.certificados)} texto={explicacion.certificados} />
          : <Indicador titulo="Cortesías excluidas" valor={cantidad.format(totales.cortesias)} texto={explicacion.cortesias} />}
        <Indicador titulo={tab === 'resumen' ? 'Descuentos + NC / Anulaciones' : 'Descuentos y ajustes'} valor={moneda.format(totales.reducciones)} texto={explicacion.ajustes} />
        {tab === 'detalle' && <Indicador titulo="Venta neta" valor={moneda.format(totales.neto)} texto={explicacion.neto} principal />}
      </div>
      {tab === 'resumen' ? <Resumen datos={resultado} /> : <Detalle datos={resultado} />}
    </>}
  </div>;
}
