import { Ban } from 'lucide-react';
import { mostrarFechaLima } from '../utils/fecha-fiscal-dia';
import { nombreUsuario } from '../utils/nombres-usuario';

interface Props {
  numero?: string | null;
  motivo?: string | null;
  fecha?: string | null;
  usuario?: string | null;
}

/** Un certificado anulado se consulta, pero nunca se muestra ni se imprime como documento vigente. */
export function AvisoCertificadoAnulado({ numero, motivo, fecha, usuario }: Props) {
  const detalle = [
    fecha && `Fecha de anulación: ${mostrarFechaLima(fecha)}`,
    usuario && `Anulado por: ${nombreUsuario(usuario)}`,
    motivo && `Motivo: ${motivo}`,
  ].filter(Boolean);
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-red-800">
      <Ban className="mt-0.5 h-5 w-5 flex-shrink-0" />
      <div>
        <p className="text-sm font-black">El certificado{numero ? ` ${numero}` : ''} se encuentra ANULADO y no puede ser impreso.</p>
        {detalle.length > 0 && <p className="mt-1 text-xs font-semibold">{detalle.join(' · ')}</p>}
        <p className="mt-1 text-xs">Sus datos, historial y comprobantes se conservan para consulta.</p>
      </div>
    </div>
  );
}
