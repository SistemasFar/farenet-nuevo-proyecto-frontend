import { AlertTriangle, Clock3, FileWarning, ShieldAlert } from 'lucide-react';
import type {
  ContextoRectificacion,
  PrevisualizacionRectificacion
} from '../../../../services/faregas-rectificaciones.api';
import { UserDisplayName } from '../../../../components/ui/UserDisplayName';
import { StatusBadge } from '../../../../components/ui/StatusBadge';

interface RectificacionConfirmacionStepProps {
  contexto: ContextoRectificacion | null;
  preview: PrevisualizacionRectificacion | null;
  motivo: string;
  setMotivo: (valor: string) => void;
  observaciones: string;
  setObservaciones: (valor: string) => void;
  puedeSolicitar: boolean;
  puedeDirecta: boolean;
}

const etiquetas: Record<string, string> = {
  combustible: 'Combustible',
  numero_ruedas: 'Número de ruedas',
  vigencia_hasta: 'Vigencia hasta',
  componentes: 'Componentes',
  componente: 'Componente',
  capacidad_litros: 'Capacidad (L)',
  mes_fabricacion: 'Mes de fabricación',
  anio_fabricacion: 'Año de fabricación',
  numero_serie: 'Número de serie'
};

const etiqueta = (campo: string) => etiquetas[campo] || campo.replace(/^./, letra => letra.toUpperCase()).replace(/_/g, ' ');

const formatearFecha = (valor: string) => valor.replace(/^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/, '$3/$2/$1');

const formatearValor = (valor: unknown): string => {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (valor === true || valor === false) return valor ? 'Sí' : 'No';
  if (Array.isArray(valor)) return valor.map(formatearValor).join(' · ') || '—';
  if (typeof valor === 'object') {
    return Object.entries(valor).map(([campo, contenido]) => `${etiqueta(campo)}: ${formatearValor(contenido)}`).join(' · ') || '—';
  }
  return formatearFecha(String(valor));
};

type Componente = Record<string, unknown>;
const porOrden = (valor: unknown) => new Map(
  (Array.isArray(valor) ? valor : [])
    .filter((fila): fila is Componente => Boolean(fila) && typeof fila === 'object')
    .map((fila, indice) => [String(fila.orden ?? indice + 1), fila])
);

const desglosarComponentes = (original: unknown, propuesto: unknown) => {
  const anteriores = porOrden(original);
  const nuevos = porOrden(propuesto);
  return [...new Set([...anteriores.keys(), ...nuevos.keys()])].flatMap(orden => {
    const anterior = anteriores.get(orden) ?? {};
    const nuevo = nuevos.get(orden) ?? {};
    const nombre = nuevo.componente || anterior.componente || 'Componente';
    return [...new Set([...Object.keys(anterior), ...Object.keys(nuevo)])]
      .filter(campo => campo !== 'orden' && formatearValor(anterior[campo]) !== formatearValor(nuevo[campo]))
      .map(campo => ({
        campo: `Componentes · ${orden}. ${nombre} · ${etiqueta(campo)}`,
        valorOriginal: anterior[campo],
        valorPropuesto: nuevo[campo]
      }));
  });
};

export function RectificacionConfirmacionStep({
  contexto,
  preview,
  motivo,
  setMotivo,
  observaciones,
  setObservaciones,
  puedeSolicitar,
  puedeDirecta
}: RectificacionConfirmacionStepProps) {
  const numeroNuevo = preview?.numeroNuevo?.numeroPrevisto || contexto?.numeroNuevo?.numeroPrevisto;
  const diferencias = preview?.diferencias || [];
  const advertencias = preview?.advertencias || [];
  const flujo = puedeDirecta && puedeSolicitar
    ? ['Solicitud o aplicación directa', 'Envíe la solicitud para aprobación o, con su permiso, aplíquela al confirmar.']
    : puedeDirecta ? ['Aplicación directa', 'Se guardará y emitirá el PDF corregido al confirmar.']
      : puedeSolicitar ? ['Solicitud con aprobación', 'Quedará pendiente. El certificado no cambia hasta que se apruebe y ejecute.']
        : ['Sin permiso', 'Su perfil no puede solicitar ni aplicar rectificaciones.'];
  const filas = diferencias.flatMap(diferencia => diferencia.campo === 'componentes'
    ? desglosarComponentes(diferencia.valorOriginal, diferencia.valorPropuesto)
    : [{ ...diferencia, campo: etiqueta(diferencia.campo) }]);

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4">
      <div className="flex items-start gap-4 rounded-2xl border border-red-200 bg-red-50 p-5">
        <FileWarning className="mt-1 h-7 w-7 flex-shrink-0 text-red-600" />
        <div>
          <h3 className="text-xl font-black text-red-900">Confirmar rectificación del certificado</h3>
          <p className="mt-1 text-sm font-semibold text-red-800">
            {puedeDirecta ? 'El certificado' : 'Al ejecutarse la solicitud, el certificado'} <strong>{contexto?.certificado.numeroCertificado || '—'}</strong> quedará anulado por reemplazo y se emitirá
            {numeroNuevo ? <> el <strong>{numeroNuevo}</strong></> : ' uno nuevo'}. Si otro usuario emite antes, se asignará el número siguiente.
          </p>
          <p className="mt-1 text-sm font-semibold text-red-800">
            Se conservan la fecha de emisión <strong>{formatearValor(contexto?.certificado.fechaEmision)}</strong>, el tipo de certificado y el
            comprobante electrónico asociado.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">Flujo</p>
            <p className="mt-1 text-sm font-bold text-emerald-700">{flujo[0]}</p>
            <p className="mt-1 text-xs text-slate-500">{flujo[1]}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">Efecto fiscal</p>
          <p className="mt-1 text-sm font-bold text-emerald-700">Ninguno</p>
          <p className="mt-1 text-xs text-slate-500">No genera comprobantes, notas ni pagos.</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">Correlativos y hojas</p>
          <p className="mt-1 text-sm font-bold text-slate-800">Consume uno nuevo</p>
          <p className="mt-1 text-xs text-slate-500">Se usa un correlativo y una hoja nuevos. El PDF anterior se conserva en el historial.</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h4 className="text-sm font-black uppercase tracking-wider text-slate-700">Cambios detectados</h4>
          <StatusBadge tono="error">
            {diferencias.length} campo{diferencias.length === 1 ? '' : 's'}
          </StatusBadge>
        </div>
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-100 text-[10px] uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-2">Campo</th>
                <th className="px-4 py-2">Valor original</th>
                <th className="px-4 py-2">Valor propuesto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filas.map((diferencia, indice) => (
                <tr key={`${diferencia.campo}-${indice}`}>
                  <td className="px-4 py-2 font-bold text-slate-700">{diferencia.campo}</td>
                  <td className="max-w-[220px] break-words px-4 py-2 text-slate-500">{formatearValor(diferencia.valorOriginal)}</td>
                  <td className="max-w-[220px] break-words px-4 py-2 font-semibold text-red-700">{formatearValor(diferencia.valorPropuesto)}</td>
                </tr>
              ))}
              {diferencias.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center font-semibold text-slate-400">
                    No se detectaron cambios. Edite algún dato técnico antes de continuar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {puedeSolicitar && contexto?.rectificacionActiva && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          Ya existe la solicitud de rectificación #{contexto.rectificacionActiva.id} en curso, registrada por <UserDisplayName usuario={contexto.rectificacionActiva.usuarioSolicitante} />.
          No se puede enviar otra hasta que se resuelva.
        </div>
      )}

      {advertencias.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-black text-amber-900">Información oficial externa</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs font-semibold text-amber-800">
                {advertencias.map((advertencia) => <li key={advertencia}>{advertencia}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs font-semibold text-blue-900">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0 text-blue-700" />
          <p>
            El comprobante electrónico permanece intacto. La fecha real
            de rectificación se registra sólo en el historial de auditoría.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-black uppercase tracking-wider text-slate-600">Motivo de la rectificación *</span>
          <textarea
            value={motivo}
            onChange={(evento) => setMotivo(evento.target.value)}
            maxLength={500}
            rows={4}
            placeholder="Describa el error detectado y la fuente de la corrección."
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none focus:border-fg-azul focus:ring-2 focus:ring-blue-100"
          />
          <span className="mt-1 block text-right text-[10px] font-bold text-slate-400">{motivo.length}/500</span>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-black uppercase tracking-wider text-slate-600">Observaciones internas</span>
          <textarea
            value={observaciones}
            onChange={(evento) => setObservaciones(evento.target.value)}
            maxLength={2000}
            rows={4}
            placeholder="Referencia del expediente, sustento o comentario interno."
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none focus:border-fg-azul focus:ring-2 focus:ring-blue-100"
          />
          <span className="mt-1 block text-right text-[10px] font-bold text-slate-400">{observaciones.length}/2000</span>
        </label>
      </div>

      <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        <Clock3 className="h-4 w-4" /> {puedeDirecta ? 'Los cambios quedarán registrados' : 'La solicitud y su decisión quedarán registradas'} con usuario, fecha, motivo y versión.
      </div>
    </div>
  );
}
