import { useState } from 'react';
import { PackagePlus, Truck } from 'lucide-react';
import Swal from 'sweetalert2';
import { faregasCorrelativosSedeApi as api, type CatalogoCorrelativos, type DisponibleCentral, type Recurso } from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, Modal } from './comun';
import { campo, CLAVES, mensajeError, nombreSerie, rango, RECURSOS, useConsulta } from './utilidades';
import { Alert } from '../../../../components/ui/Alert';
import { SelectorDG } from '../../../../components/ui/SelectorDG';

const TEXTOS = {
  recibir: { titulo: 'Registrar ingreso de proveedor', boton: 'Registrar ingreso', icono: PackagePlus, detalle: 'Entrada al Almacén central' },
  'recibir-en-sede': { titulo: 'Recibir del Almacén central', boton: 'Registrar recepción', icono: Truck, detalle: 'Se descuenta del Almacén central en la misma operación' },
};
const entero = (valor: string) => /^\d+$/.test(valor) && Number.isSafeInteger(Number(valor));

/** Por qué el Almacén central no puede entregar lo pedido, o vacío si alcanza. El servidor lo vuelve a comprobar. */
const faltaEnCentral = (serie: DisponibleCentral, desde: number, hasta: number, pedido: Record<Recurso, number>) => {
  if (CLAVES.every((r) => !serie.central[r])) return `El Almacén central no tiene material ${nombreSerie(serie.serie)} disponible.`;
  const corto = CLAVES.find((r) => pedido[r] > serie.central[r]);
  if (corto) return `El Almacén central solo tiene ${serie.central[corto]} ${RECURSOS[corto].toLowerCase()} ${nombreSerie(serie.serie)}.`;
  // El pedido puede abarcar varios tramos seguidos, pero todos sus números deben estar en el central.
  const presentes = serie.tramos.reduce((suma, t) => suma + Math.max(0, Math.min(hasta, t.hasta) - Math.max(desde, t.desde) + 1), 0);
  if (pedido.CORRELATIVO > presentes) {
    return `Los números ${rango(desde, hasta)} no están completos en el Almacén central para ${nombreSerie(serie.serie)}.`;
  }
  return '';
};

interface Props {
  /** `recibir` ingresa material del proveedor al central; `recibir-en-sede` lo pasa del central a una sede en una sola operación. */
  accion: keyof typeof TEXTOS;
  catalogo: CatalogoCorrelativos;
  /** Sede que recibe. */
  plantaKey?: string;
  /** Saldos ya consultados; sin ellos se piden al abrir. */
  series?: DisponibleCentral[];
  onCerrar: () => void;
  onListo: () => void;
}

export function ModalMovimientoCentral({ series, ...resto }: Props) {
  return series ? <Formulario {...resto} series={series} /> : <ConsultarCentral {...resto} />;
}

function ConsultarCentral(props: Omit<Props, 'series'>) {
  const { datos, error } = useConsulta(api.centralDisponible, 0);
  if (datos) return <Formulario {...props} series={datos} />;
  return (
    <Modal titulo={TEXTOS[props.accion].titulo} icono={TEXTOS[props.accion].icono} guardando={false} soloLectura textoGuardar="" onCerrar={props.onCerrar} onGuardar={() => undefined}>
      {error ? <Alert tipo="error">{error}</Alert>
        : <p className="text-sm text-slate-500">Consultando el Almacén central...</p>}
    </Modal>
  );
}

function Formulario({ accion, catalogo, series, plantaKey = '', onCerrar, onListo }: Props & { series: DisponibleCentral[] }) {
  const enSede = accion === 'recibir-en-sede';
  // Las hojas y los stickers siguen al rango hasta que se escribe otra cantidad.
  const [form, setForm] = useState({ serie: '', plantaKey, desde: '', hasta: '', hojas: null as string | null, stickers: null as string | null, observacion: '' });
  // La misma clave acompaña todos los intentos: repetir el envío no registra dos veces.
  const [idempotencia] = useState(() => crypto.randomUUID());
  const [guardando, setGuardando] = useState(false);
  const cambiar = (clave: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [clave]: e.target.value });
  const elegida = series.find((s) => s.serie === form.serie);
  const tipo = catalogo.tipos.find((t) => t.codigo === form.serie);
  const conRango = form.desde !== '' || form.hasta !== '';
  const [desde, hasta] = [Number(form.desde), Number(form.hasta)];
  const cantidad = entero(form.desde) && entero(form.hasta) && desde > 0 ? Math.max(0, hasta - desde + 1) : 0;

  // Sugerencia según lo que usa cada certificado del tipo: 1 si no tiene otra cantidad, 0 si no usa el material.
  const sugerir = (porCertificado: number | null | undefined) => (cantidad ? String(cantidad * (porCertificado ?? 1)) : '');
  // Sin cantidad configurada, los stickers acompañan al rango solo si el central tiene para todo él.
  const sinStickers = enSede && tipo?.stickersPorCertificado == null && (elegida?.central.STICKER ?? 0) < cantidad;
  const sugerido = { hojas: sugerir(tipo?.hojasPorCertificado), stickers: sinStickers ? '' : sugerir(tipo?.stickersPorCertificado) };
  const hojas = form.hojas ?? sugerido.hojas;
  const stickers = form.stickers ?? sugerido.stickers;
  const difiere = cantidad > 0 && (Number(hojas) !== Number(sugerido.hojas) || Number(stickers) !== Number(sugerido.stickers));
  // En una sede, cambiar las cantidades físicas o recibir material sin números exige autorización. El servidor también lo valida.
  const editaMaterial = !enSede || Boolean(catalogo.central?.distribuir || catalogo.permisos.ajustar);

  const pedido: Record<Recurso, number> = { CORRELATIVO: cantidad, HOJA: Number(hojas), STICKER: Number(stickers) };
  const sinStock = enSede && series.every((s) => CLAVES.every((r) => !s.central[r]));
  const falta = sinStock ? 'El Almacén central no tiene material disponible. Primero registra allí el ingreso del proveedor.'
    : enSede && elegida ? faltaEnCentral(elegida, desde, hasta, pedido) : '';

  const guardar = async () => {
    if (falta) return;
    const incompleto = !elegida ? 'Selecciona el tipo de correlativo.'
      : enSede && !form.plantaKey ? 'Selecciona la sede que recibe.'
        : (conRango || !editaMaterial) && !cantidad ? 'Revisa el rango: el número final no puede ser menor que el inicial.'
          : [hojas, stickers].some((v) => v !== '' && !entero(v)) ? 'Las hojas y los stickers deben ser números enteros.'
            : !conRango && !Number(hojas) && !Number(stickers) ? 'Indica un rango de correlativos, hojas o stickers.'
              : enSede && difiere && !form.observacion.trim() ? 'Explica en Observación por qué las hojas o los stickers no coinciden con el rango.' : '';
    if (incompleto || !elegida) { await Swal.fire('Faltan datos', incompleto, 'warning'); return; }
    setGuardando(true);
    try {
      const datos = {
        tipoCertificado: elegida.tipoCertificado, idempotencia, observacion: form.observacion,
        ...(conRango ? { rangoInicio: desde, rangoFin: hasta } : {}),
        hojas: Number(hojas) || null, stickers: Number(stickers) || null,
      };
      const partes = [cantidad && `${cantidad} correlativos (${rango(desde, hasta)})`, Number(hojas) && `${hojas} hojas`, Number(stickers) && `${stickers} stickers`]
        .filter(Boolean).join(', ');
      if (!enSede) {
        await api.recibirEnCentral(datos);
        onListo();
        await Swal.fire('Ingreso registrado', `Entraron al Almacén central: ${partes}.`, 'success');
        return;
      }
      const r = await api.recibir({ ...datos, plantaKey: form.plantaKey });
      onListo();
      await Swal.fire('Recepción registrada', `Salieron del Almacén central: ${partes}.${
        r.atendidas ? ` Se asignó correlativo a ${r.atendidas} certificado(s) que estaban pendientes.` : ''}${
        r.activada ? ' La sede ya emite con correlativos por tipo.' : ''}`, 'success');
    } catch (error) {
      setGuardando(false);
      await Swal.fire('No se pudo registrar', mensajeError(error), 'error');
    }
  };

  return (
    <Modal titulo={TEXTOS[accion].titulo} icono={TEXTOS[accion].icono} detalle={TEXTOS[accion].detalle} ancha textoGuardar={TEXTOS[accion].boton} bloqueado={falta !== ''}
      guardando={guardando} onCerrar={onCerrar} onGuardar={() => { void guardar(); }}>
      {enSede && (
        <Etiqueta texto="Sede que recibe">
          <select value={form.plantaKey} onChange={cambiar('plantaKey')} className={campo}>
            <option value="">Selecciona la sede</option>
            {catalogo.sedes.map((s) => <option key={s.key} value={s.key}>{s.nombre}</option>)}
          </select>
        </Etiqueta>
      )}
      <SelectorDG valor={form.serie} disabled={guardando}
        series={series.filter((s) => s.recibe).map((s) => ({ serie: s.serie, detalle: `${enSede ? 'Disponibles' : 'En almacén'}: ${s.central.CORRELATIVO}` }))}
        onElegir={(serie) => setForm({ ...form, serie, ...(enSede ? { desde: '', hasta: '' } : {}), hojas: null, stickers: null })} />
      {enSede && elegida && elegida.tramos.length > 0 && (
        <Etiqueta texto="Rango disponible en el Almacén central">
          <select className={campo} value={elegida.tramos.findIndex((t) => t.desde === desde && t.hasta === hasta)}
            onChange={(e) => {
              const tramo = elegida.tramos[Number(e.target.value)];
              if (tramo) setForm({ ...form, desde: String(tramo.desde), hasta: String(tramo.hasta) });
            }}>
            <option value={-1}>Elige un rango completo o escribe una parte abajo</option>
            {elegida.tramos.map((t, i) => <option key={t.desde} value={i}>{rango(t.desde, t.hasta)} ({t.cantidad})</option>)}
          </select>
        </Etiqueta>
      )}
      <section className="fg-grupo" aria-label="Rango de correlativos">
        <h3>Rango de correlativos</h3>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_1fr_auto]">
          <Etiqueta texto="Número inicial"><input type="number" min={1} value={form.desde} onChange={cambiar('desde')} className={campo} /></Etiqueta>
          <Etiqueta texto="Número final"><input type="number" min={1} value={form.hasta} onChange={cambiar('hasta')} className={campo} /></Etiqueta>
          <p className="fg-cantidad" role="status"><span>Cantidad</span><output aria-label="Cantidad">{cantidad.toLocaleString('es-PE')}</output></p>
        </div>
      </section>
      <section className="fg-grupo" aria-label="Material físico">
        <h3>Material físico</h3>
        <div className="grid grid-cols-2 gap-4">
          <Etiqueta texto="Hojas"><input type="number" min={0} disabled={!editaMaterial} value={hojas} onChange={cambiar('hojas')} className={campo} /></Etiqueta>
          <Etiqueta texto="Stickers"><input type="number" min={0} disabled={!editaMaterial} value={stickers} onChange={cambiar('stickers')} className={campo} /></Etiqueta>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {editaMaterial ? 'Se calculan con el rango. Cámbialos solo si la cantidad física es otra.'
            : 'Se calculan con el rango. Para registrar una diferencia se necesita el permiso de ajustar inventario.'}
        </p>
      </section>
      {enSede && elegida && (
        <table className="w-full rounded-lg bg-blue-50 text-left text-xs text-blue-900" aria-label="Disponibilidad del Almacén central">
          <thead><tr>{['Almacén central', 'Disponible', 'Recibes', 'Queda'].map((c) => <th key={c} className="px-3 py-1.5 font-bold">{c}</th>)}</tr></thead>
          <tbody>
            {CLAVES.map((r) => {
              const queda = elegida.central[r] - pedido[r];
              return (
                <tr key={r} className="border-t border-blue-100">
                  <td className="px-3 py-1.5">{RECURSOS[r]}</td><td className="px-3 py-1.5">{elegida.central[r]}</td><td className="px-3 py-1.5">{pedido[r]}</td>
                  <td className={`px-3 py-1.5 font-bold ${queda < 0 ? 'text-red-700' : ''}`}>{queda < 0 ? 'No alcanza' : queda}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {falta && <Alert tipo="aviso">{falta}</Alert>}
      {sinStickers && !falta && !Number(stickers) && (
        <p role="note" className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
          Esta recepción no incluye stickers: el Almacén central tiene {elegida?.central.STICKER ?? 0} y el rango necesita {cantidad}.
        </p>
      )}
      {difiere && !falta && (
        <p role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Según el rango corresponden {Number(sugerido.hojas)} hojas y {Number(sugerido.stickers)} stickers. {enSede ? 'Explica la diferencia en Observación.' : 'Confirma que es lo que entregó el proveedor.'}
        </p>
      )}
      <Etiqueta texto="Observación"><textarea rows={3} maxLength={500} value={form.observacion} onChange={cambiar('observacion')} className={campo} /></Etiqueta>
    </Modal>
  );
}
