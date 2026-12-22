import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Swal from 'sweetalert2';
import { faregasCorrelativosSedeApi as api, MIXTO, type CatalogoCorrelativos, type Recepcion } from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, Modal } from './comun';
import { botonIcono, botonSecundario, campo, hoy, mensajeError, nombreSerie } from './utilidades';

interface Cierre { onCerrar: () => void; onListo: () => void }

/** Solo los tipos activos con numeración definida en el catálogo pueden recibir rangos. */
const conNumeracion = (catalogo: CatalogoCorrelativos) => catalogo.tipos.filter((t) => t.activo && t.ancho);
const opcional = (valor: string) => (valor === '' ? null : Number(valor));

export function ModalRecepcion({ catalogo, plantaKey, onCerrar, onListo }: Cierre & { catalogo: CatalogoCorrelativos; plantaKey: string }) {
  const [form, setForm] = useState({
    plantaKey, tipoCertificado: '', desde: '', hasta: '', fecha: hoy(), stickers: '', observacion: '',
  });
  // La misma clave acompaña todos los intentos: repetir el envío no registra dos veces.
  const [idempotencia] = useState(() => crypto.randomUUID());
  const [guardando, setGuardando] = useState(false);
  const cambiar = (clave: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [clave]: e.target.value });
  const completo = form.desde !== '' && form.hasta !== '';
  const cantidad = completo ? Number(form.hasta) - Number(form.desde) + 1 : 0;

  const guardar = async () => {
    if (!form.plantaKey || !form.tipoCertificado || !form.fecha || !completo) {
      await Swal.fire('Faltan datos', 'Completa la sede, el tipo de certificado, la fecha y los números del rango.', 'warning');
      return;
    }
    if (![form.desde, form.hasta].every(valor => /^\d+$/.test(valor) && Number.isSafeInteger(Number(valor)) && Number(valor) > 0) || cantidad < 1) {
      await Swal.fire('Rango inválido', 'Ingrese números enteros positivos. El número final debe ser igual o mayor que el inicial.', 'warning');
      return;
    }
    setGuardando(true);
    try {
      const r = await api.recibir({
        plantaKey: form.plantaKey, tipoCertificado: form.tipoCertificado, rangoInicio: Number(form.desde), rangoFin: Number(form.hasta),
        fechaRecepcion: form.fecha, stickers: opcional(form.stickers),
        observacion: form.observacion, idempotencia,
      });
      onListo();
      await Swal.fire('Recepción registrada', `${cantidad} correlativos y ${cantidad} hojas, del ${form.desde} al ${form.hasta}.${
        r.atendidas ? ` Se asignó correlativo a ${r.atendidas} certificado(s) que estaban pendientes.` : ''}${
        r.activada ? ' La sede ya emite con correlativos por tipo.' : ''}`, 'success');
    } catch (error) {
      setGuardando(false);
      await Swal.fire('No se pudo registrar', mensajeError(error), 'error');
    }
  };

  return (
    <Modal titulo="Registrar recepción" guardando={guardando} textoGuardar="Registrar recepción" onCerrar={onCerrar} onGuardar={() => { void guardar(); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Etiqueta texto="Sede">
          <select value={form.plantaKey} onChange={cambiar('plantaKey')} className={campo}>
            <option value="">Selecciona la sede</option>
            {catalogo.sedes.map((s) => <option key={s.key} value={s.key}>{s.nombre}</option>)}
          </select>
        </Etiqueta>
        <Etiqueta texto="Tipo de certificado">
          <select value={form.tipoCertificado} onChange={cambiar('tipoCertificado')} className={campo}>
            <option value="">Selecciona el tipo</option>
            {conNumeracion(catalogo).filter(t => t.codigo && ['22', '39', '41'].includes(t.codigo)).map((t) => <option key={t.clave} value={t.clave}>{nombreSerie(t.codigo, t.nombre)}</option>)}
          </select>
        </Etiqueta>
        <Etiqueta texto="Fecha de recepción"><input type="date" max={hoy()} value={form.fecha} onChange={cambiar('fecha')} className={campo} /></Etiqueta>

        <Etiqueta texto="Número inicial"><input type="number" min={1} value={form.desde} onChange={cambiar('desde')} className={campo} /></Etiqueta>
        <Etiqueta texto="Número final"><input type="number" min={1} value={form.hasta} onChange={cambiar('hasta')} className={campo} /></Etiqueta>
      </div>
      <p aria-live="polite" className={`rounded-lg border p-3 text-sm ${completo && cantidad < 1 ? 'border-red-300 bg-red-50 text-red-700' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
        Hojas calculadas: <b className="text-lg text-[#052A79]">{Math.max(0, cantidad)}</b> hojas
      </p>
      <div className="grid gap-4 sm:grid-cols-2">

        <Etiqueta texto="Stickers recibidos"><input type="number" min={0} placeholder="No informado" value={form.stickers} onChange={cambiar('stickers')} className={campo} /></Etiqueta>
      </div>

      <Etiqueta texto="Observaciones"><textarea rows={2} value={form.observacion} onChange={cambiar('observacion')} className={campo} /></Etiqueta>
    </Modal>
  );
}

export function ModalEdicion({ rango, puedeCorregir = false, onCerrar, onListo }: Cierre & { rango: Recepcion; puedeCorregir?: boolean }) {
  const mixto = rango.serie === MIXTO;
  const consumido = rango.numeroActual >= rango.rangoInicio;
  // Por tipo, números y stickers solo se corrigen sin uso y con el permiso de eliminar recepciones; el servidor lo vuelve a comprobar.
  const corregible = !mixto && puedeCorregir && !consumido && rango.inutilizados === 0;
  const [form, setForm] = useState({
    desde: String(rango.rangoInicio), hasta: String(rango.rangoFin), fecha: rango.fechaRecepcion?.slice(0, 10) || '',
    stickers: rango.stickers === null || rango.stickers === undefined ? '' : String(rango.stickers), observacion: rango.observacion || '',
  });
  const hojas = Number(form.hasta) - Number(form.desde) + 1;
  const [guardando, setGuardando] = useState(false);
  const cambiar = (clave: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [clave]: e.target.value });
  const guardar = async () => {
    if (corregible && (![form.desde, form.hasta].every((v) => /^\d+$/.test(v) && Number(v) > 0) || hojas < 1 || (form.stickers !== '' && !/^\d+$/.test(form.stickers)))) {
      await Swal.fire('Datos inválidos', 'Ingrese números enteros positivos. El número final debe ser igual o mayor que el inicial.', 'warning');
      return;
    }
    setGuardando(true);
    try {
      await api.editar(rango.id, mixto
        ? { rangoInicio: Number(form.desde), rangoFin: Number(form.hasta), observacion: form.observacion }
        : { fechaRecepcion: form.fecha, observacion: form.observacion,
          ...(corregible ? { rangoInicio: Number(form.desde), rangoFin: Number(form.hasta), stickers: opcional(form.stickers) } : {}) });
      onListo();
    } catch (error) {
      setGuardando(false);
      await Swal.fire('No se pudo guardar', mensajeError(error), 'error');
    }
  };
  return (
    <Modal titulo="Editar recepción" guardando={guardando} textoGuardar="Guardar cambios" onCerrar={onCerrar} onGuardar={() => { void guardar(); }}>
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        {mixto
          ? 'Un rango mixto solo puede reducirse, sin tocar los números ya entregados. No se puede ampliar.'
          : corregible
            ? 'Mientras no se use ningún número puedes corregir los números y los stickers. Las hojas se recalculan solas y el cambio queda registrado en el Kardex.'
            : 'Los números y los stickers ya no se pueden corregir: la recepción tiene uso o no tienes permiso. Las hojas siempre son final - inicial + 1.'}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Etiqueta texto="Número inicial"><input type="number" disabled={mixto ? consumido : !corregible} value={form.desde} onChange={cambiar('desde')} className={campo} /></Etiqueta>
        <Etiqueta texto="Número final"><input type="number" disabled={!mixto && !corregible} value={form.hasta} onChange={cambiar('hasta')} className={campo} /></Etiqueta>
        {!mixto && <Etiqueta texto="Fecha de recepción"><input type="date" max={hoy()} value={form.fecha} onChange={cambiar('fecha')} className={campo} /></Etiqueta>}
        {!mixto && <Etiqueta texto="Stickers recibidos"><input type="number" min={0} placeholder="No informado" disabled={!corregible} value={form.stickers} onChange={cambiar('stickers')} className={campo} /></Etiqueta>}
      </div>
      {!mixto && <p aria-live="polite" className="text-sm text-slate-700">Hojas: <b className="text-[#052A79]">{Math.max(0, hojas || 0)}</b></p>}
      <Etiqueta texto="Observaciones"><textarea rows={2} value={form.observacion} onChange={cambiar('observacion')} className={campo} /></Etiqueta>
    </Modal>
  );
}

const TRAMO_VACIO = { tipoCertificado: '', rangoInicio: '', rangoFin: '' };

export function ModalRegularizar({ catalogo, rango, onCerrar, onListo }: Cierre & { catalogo: CatalogoCorrelativos; rango: Recepcion }) {
  const [tramos, setTramos] = useState([{ ...TRAMO_VACIO, rangoInicio: String(rango.numeroActual + 1), rangoFin: String(rango.rangoFin) }]);
  const [datos, setDatos] = useState({ motivo: '', fechaRecepcion: hoy(), responsable: '', documento: '' });
  const [guardando, setGuardando] = useState(false);
  const cambiar = (i: number, clave: keyof typeof TRAMO_VACIO, valor: string) =>
    setTramos(tramos.map((t, j) => (j === i ? { ...t, [clave]: valor } : t)));
  const guardar = async () => {
    if (!datos.motivo.trim() || !datos.responsable.trim() || tramos.some((t) => !t.tipoCertificado || !t.rangoInicio || !t.rangoFin)) {
      await Swal.fire('Faltan datos', 'Completa el tipo y los números de cada tramo, el responsable y el motivo.', 'warning');
      return;
    }
    const ok = await Swal.fire({
      title: 'Regularizar el rango mixto', icon: 'warning', showCancelButton: true, confirmButtonText: 'Regularizar', cancelButtonText: 'Cancelar',
      confirmButtonColor: '#052A79', reverseButtons: true, focusCancel: true,
      text: 'El rango mixto quedará cerrado y la sede ya no podrá volver al modo anterior. Los números que no incluyas en un tramo dejarán de usarse.',
    });
    if (!ok.isConfirmed) return;
    setGuardando(true);
    try {
      await api.regularizar(rango.id, {
        ...datos,
        tramos: tramos.map((t) => ({ tipoCertificado: t.tipoCertificado, rangoInicio: Number(t.rangoInicio), rangoFin: Number(t.rangoFin) })),
      });
      onListo();
    } catch (error) {
      setGuardando(false);
      await Swal.fire('No se pudo regularizar', mensajeError(error), 'error');
    }
  };
  return (
    <Modal titulo="Regularizar rango mixto" guardando={guardando} textoGuardar="Regularizar" onCerrar={onCerrar} onGuardar={() => { void guardar(); }}>
      <p className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
        Asigna los números que aún no se entregaron ({rango.numeroActual + 1} al {rango.rangoFin}) al tipo que indique el documento físico.
        Los certificados ya emitidos no cambian.
      </p>
      {tramos.map((t, i) => (
        <div key={i} className="grid grid-cols-[2fr_1fr_1fr_auto] items-end gap-2">
          <Etiqueta texto="Tipo de certificado">
            <select value={t.tipoCertificado} onChange={(e) => cambiar(i, 'tipoCertificado', e.target.value)} className={campo}>
              <option value="">Selecciona</option>
              {conNumeracion(catalogo).map((x) => <option key={x.clave} value={x.clave}>{nombreSerie(x.codigo, x.nombre)}</option>)}
            </select>
          </Etiqueta>
          <Etiqueta texto="Desde"><input type="number" value={t.rangoInicio} onChange={(e) => cambiar(i, 'rangoInicio', e.target.value)} className={campo} /></Etiqueta>
          <Etiqueta texto="Hasta"><input type="number" value={t.rangoFin} onChange={(e) => cambiar(i, 'rangoFin', e.target.value)} className={campo} /></Etiqueta>
          <button type="button" aria-label="Quitar tramo" disabled={tramos.length === 1} onClick={() => setTramos(tramos.filter((_, j) => j !== i))} className={`${botonIcono} mb-1 disabled:opacity-40`}><Trash2 size={16} /></button>
        </div>
      ))}
      <button type="button" onClick={() => setTramos([...tramos, TRAMO_VACIO])} className={botonSecundario}><Plus size={16} /> Agregar tramo</button>
      <div className="grid gap-4 sm:grid-cols-2">
        <Etiqueta texto="Fecha de recepción"><input type="date" max={hoy()} value={datos.fechaRecepcion} onChange={(e) => setDatos({ ...datos, fechaRecepcion: e.target.value })} className={campo} /></Etiqueta>
        <Etiqueta texto="Responsable"><input value={datos.responsable} onChange={(e) => setDatos({ ...datos, responsable: e.target.value })} className={campo} /></Etiqueta>
      </div>
      <Etiqueta texto="Documento"><input value={datos.documento} onChange={(e) => setDatos({ ...datos, documento: e.target.value })} className={campo} /></Etiqueta>
      <Etiqueta texto="Motivo y evidencia"><textarea rows={2} value={datos.motivo} onChange={(e) => setDatos({ ...datos, motivo: e.target.value })} className={campo} /></Etiqueta>
    </Modal>
  );
}
