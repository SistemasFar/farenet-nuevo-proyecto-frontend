import { useEffect, useState } from 'react';
import { faregasCorrelativosSedeApi, type SituacionNumero } from '../../services/faregas-correlativos-sede.api';
import { CAUSA_REEMPLAZO, type ReemplazoCertificado } from '../../services/faregas-rectificaciones.api';

/** Cadena de números de un certificado emitido. Solo el último es válido. */
export function AvisoReemplazos({ reemplazos }: { reemplazos?: ReemplazoCertificado[] | null }) {
  const ultimo = reemplazos?.at(-1);
  if (!reemplazos || !ultimo) return null;
  return (
    <div role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <p className="font-semibold">
        Este certificado reemplaza al certificado N.° {ultimo.numeroAnterior}, anulado por {CAUSA_REEMPLAZO[ultimo.tipo]}.
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs">
        {reemplazos.map((r) => (
          <span key={r.numeroAnterior}><s className="text-red-700">{r.numeroAnterior}</s> <span aria-hidden>→</span></span>
        ))}
        <strong className="text-emerald-800">{ultimo.numeroNuevo} (vigente)</strong>
      </p>
    </div>
  );
}

/** Al buscar un número completo, advierte si ya no es válido aunque los demás filtros oculten el registro. */
export function AvisoNumeroConsultado({ busqueda }: { busqueda: string }) {
  const numero = busqueda.trim().toUpperCase();
  const [situacion, setSituacion] = useState<SituacionNumero | null>(null);
  useEffect(() => {
    if (!/^DG-[A-Z0-9]+-\d+$/.test(numero)) return;
    let vigente = true;
    // Es un aviso adicional: si no se puede consultar, la búsqueda sigue funcionando igual.
    faregasCorrelativosSedeApi.consultarNumero(numero).then((r) => { if (vigente) setSituacion(r); }).catch(() => undefined);
    return () => { vigente = false; };
  }, [numero]);
  if (!situacion || situacion.numero !== numero || situacion.situacion === 'VIGENTE') return null;
  return <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-semibold text-red-800">{situacion.mensaje}</div>;
}
