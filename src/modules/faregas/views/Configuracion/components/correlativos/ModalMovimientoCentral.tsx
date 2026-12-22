import { useState } from 'react';
import Swal from 'sweetalert2';
import { faregasCorrelativosSedeApi as api, type DisponibleCentral, type Recurso } from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, Modal } from './comun';
import { campo, CLAVES, mensajeError, nombreSerie, rango, RECURSOS, useConsulta } from './utilidades';

const TEXTOS = {
  recibir: { titulo: 'Registrar recepción general', boton: 'Registrar', dejar: 'recibas' },
  distribuir: { titulo: 'Distribuir a una sede', boton: 'Distribuir', dejar: 'distribuyas' },
  'recibir-en-sede': { titulo: 'Recibir del Almacén central', boton: 'Registrar recepción', dejar: 'recibas' },
};
const entero = (valor: string) => /^\d+$/.test(valor) && Number.isSafeInteger(Number(valor));

/** Por qué el Almacén central no puede entregar lo pedido, o vacío si alcanza. El servidor lo vuelve a comprobar. */
const faltaEnCentral = (serie: DisponibleCentral, desde: number, hasta: number, pedido: Record<Recurso, number>) => {
  if (CLAVES.every((r) => !serie.central[r])) return `El Almacén central no tiene material DG-${serie.serie} disponible.`;
  const corto = CLAVES.find((r) => pedido[r] > serie.central[r]);
  if (corto) return `El Almacén central solo tiene ${serie.central[corto]} ${RECURSOS[corto].toLowerCase()} DG-${serie.serie}.`;
  // El pedido puede abarcar varios tramos seguidos, pero todos sus números deben estar en el central.
  const presentes = serie.tramos.reduce((suma, t) => suma + Math.max(0, Math.min(hasta, t.hasta) - Math.max(desde, t.desde) + 1), 0);
  if (pedido.CORRELATIVO > presentes) {
    return `Los números ${rango(desde, hasta)} no están completos en el Almacén central para DG-${serie.serie}.`;
  }
  return '';
};

interface Props {
  /** La recepción de una sede y la distribución del central son el mismo movimiento, visto desde cada lado. */
  accion: keyof typeof TEXTOS;
  sedes: { key: string; nombre: string }[];
  /** Sede que recibe. Sin ella se elige en el formulario. */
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
    <Modal titulo={TEXTOS[props.accion].titulo} guardando={false} soloLectura textoGuardar="" onCerrar={props.onCerrar} onGuardar={() => undefined}>
      {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
        : <p className="text-sm text-slate-500">Consultando el Almacén central...</p>}
    </Modal>
  );
}

function Formulario({ accion, series, sedes, plantaKey = '', onCerrar, onListo }: Props & { series: DisponibleCentral[] }) {
  const saleDelCentral = accion !== 'recibir';
  const enSede = accion === 'recibir-en-sede';
  const [form, setForm] = useState({ serie: '', plantaKey, desde: '', hasta: '', hojas: null as string | null, stickers: '', documento: '', observacion: '' });
  // La misma clave acompaña todos los intentos: repetir el envío no registra dos veces.
  const [idempotencia] = useState(() => crypto.randomUUID());
  const [guardando, setGuardando] = useState(false);
  const cambiar = (clave: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [clave]: e.target.value });
  const elegida = series.find((s) => s.serie === form.serie);
  const conRango = form.desde !== '' || form.hasta !== '';
  const [desde, hasta] = [Number(form.desde), Number(form.hasta)];
  const cantidad = entero(form.desde) && entero(form.hasta) && desde > 0 ? Math.max(0, hasta - desde + 1) : 0;
  // En la sede cada correlativo llega con su hoja, salvo que se indique otra cantidad.
  const hojas = form.hojas ?? (enSede && cantidad ? String(cantidad) : '');
  const sinStock = saleDelCentral && series.every((s) => CLAVES.every((r) => !s.central[r]));
  const falta = sinStock ? 'El Almacén central no tiene material disponible. Primero registra allí la recepción general.'
    : saleDelCentral && elegida ? faltaEnCentral(elegida, desde, hasta, { CORRELATIVO: cantidad, HOJA: Number(hojas), STICKER: Number(form.stickers) }) : '';
  const opciones = series.filter((s) => (accion === 'distribuir' ? CLAVES.some((r) => s.central[r]) : s.recibe));
  const maximo = (recurso: Recurso) => (saleDelCentral ? elegida?.central[recurso] : undefined);

  const guardar = async () => {
    if (falta) return;
    const incompleto = !elegida ? 'Selecciona el tipo de certificado.'
      : saleDelCentral && !form.plantaKey ? 'Selecciona la sede de destino.'
        : conRango && !cantidad ? 'Completa el número inicial y el final con enteros positivos. El final no puede ser menor que el inicial.'
          : [hojas, form.stickers].some((v) => v !== '' && !entero(v)) ? 'Las hojas y los stickers deben ser enteros iguales o mayores que cero.'
            : !conRango && !Number(hojas) && !Number(form.stickers) ? 'Indica un rango de correlativos, hojas o stickers.' : '';
    if (incompleto || !elegida) { await Swal.fire('Faltan datos', incompleto, 'warning'); return; }
    setGuardando(true);
    try {
      const datos = {
        tipoCertificado: elegida.tipoCertificado, idempotencia, observacion: form.observacion,
        ...(conRango ? { rangoInicio: desde, rangoFin: hasta } : {}),
        hojas: hojas ? Number(hojas) : null, stickers: form.stickers ? Number(form.stickers) : null,
      };
      if (!saleDelCentral) await api.recibirEnCentral(datos);
      else if (!enSede) await api.distribuirDesdeCentral({ ...datos, plantaKey: form.plantaKey, documento: form.documento });
      else {
        const r = await api.recibir({ ...datos, plantaKey: form.plantaKey, documento: form.documento });
        onListo();
        const partes = [cantidad && `${cantidad} correlativos (${rango(desde, hasta)})`, Number(hojas) && `${hojas} hojas`, Number(form.stickers) && `${form.stickers} stickers`];
        await Swal.fire('Recepción registrada', `Salieron del Almacén central: ${partes.filter(Boolean).join(', ')}.${
          r.atendidas ? ` Se asignó correlativo a ${r.atendidas} certificado(s) que estaban pendientes.` : ''}${
          r.activada ? ' La sede ya emite con correlativos por tipo.' : ''}`, 'success');
        return;
      }
      onListo();
    } catch (error) {
      setGuardando(false);
      await Swal.fire('No se pudo registrar', mensajeError(error), 'error');
    }
  };

  return (
    <Modal titulo={TEXTOS[accion].titulo} textoGuardar={TEXTOS[accion].boton} bloqueado={falta !== ''}
      guardando={guardando} onCerrar={onCerrar} onGuardar={() => { void guardar(); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Etiqueta texto="Tipo de certificado">
          <select value={form.serie} onChange={cambiar('serie')} className={campo}>
            <option value="">Selecciona el tipo</option>
            {opciones.map((s) => <option key={s.serie} value={s.serie}>{nombreSerie(s.serie, s.nombre)}</option>)}
          </select>
        </Etiqueta>
        {saleDelCentral && (
          <Etiqueta texto="Sede de destino">
            <select value={form.plantaKey} onChange={cambiar('plantaKey')} className={campo}>
              <option value="">Selecciona la sede</option>
              {sedes.map((s) => <option key={s.key} value={s.key}>{s.nombre}</option>)}
            </select>
          </Etiqueta>
        )}
      </div>
      {saleDelCentral && elegida && (
        <p className="rounded-lg bg-blue-50 p-3 text-xs text-blue-900">
          Disponible en el Almacén central: {elegida.central.CORRELATIVO} correlativos{elegida.tramos.length > 0 && ` (${elegida.tramos.map((x) => rango(x.desde, x.hasta)).join(', ')})`},
          {' '}{elegida.central.HOJA} hojas y {elegida.central.STICKER} stickers.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Etiqueta texto="Número inicial"><input type="number" min={1} value={form.desde} onChange={cambiar('desde')} className={campo} /></Etiqueta>
        <Etiqueta texto="Número final"><input type="number" min={1} value={form.hasta} onChange={cambiar('hasta')} className={campo} /></Etiqueta>
        <Etiqueta texto="Hojas"><input type="number" min={0} max={maximo('HOJA')} value={hojas} onChange={cambiar('hojas')} className={campo} /></Etiqueta>
        <Etiqueta texto="Stickers"><input type="number" min={0} max={maximo('STICKER')} value={form.stickers} onChange={cambiar('stickers')} className={campo} /></Etiqueta>
      </div>
      {falta && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{falta}</p>}
      <p className="text-xs text-slate-500">
        {cantidad > 0 ? `Correlativos: ${cantidad}. ` : ''}Cada recurso se controla por separado: deja en blanco lo que no {TEXTOS[accion].dejar}.
      </p>
      {saleDelCentral && <Etiqueta texto="Documento (opcional)"><input maxLength={100} value={form.documento} onChange={cambiar('documento')} className={campo} /></Etiqueta>}
      <Etiqueta texto="Observación"><textarea rows={2} maxLength={500} value={form.observacion} onChange={cambiar('observacion')} className={campo} /></Etiqueta>
    </Modal>
  );
}
