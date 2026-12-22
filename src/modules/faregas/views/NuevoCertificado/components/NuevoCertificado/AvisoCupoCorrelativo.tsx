import { useEffect, useState } from 'react';
import { faregasCorrelativosSedeApi, type CupoCorrelativo, type Recurso } from '../../../../services/faregas-correlativos-sede.api';

const NOMBRES: Record<Recurso, string> = { CORRELATIVO: 'correlativos', HOJA: 'hojas', STICKER: 'stickers' };

/** Aviso previo al cobro. Es informativo: el cupo se decide al confirmar el pago. */
export function AvisoCupoCorrelativo({ certificadoId, version }: { certificadoId: number; version: number }) {
  const [cupo, setCupo] = useState<CupoCorrelativo | null>(null);
  useEffect(() => {
    let vigente = true;
    // Si la consulta falla no se muestra nada: el cobro valida el cupo por su cuenta.
    faregasCorrelativosSedeApi.cupo(certificadoId).then((r) => { if (vigente) setCupo(r); }, () => { if (vigente) setCupo(null); });
    return () => { vigente = false; };
  }, [certificadoId, version]);

  if (!cupo?.controlado || cupo.reserva === 'ACTIVA' || cupo.reserva === 'CONSUMIDA') return null;
  const faltantes = (cupo.faltantes || []).map((f) => NOMBRES[f]).join(', ');
  if (cupo.reserva === 'PENDIENTE') {
    return (
      <p role="alert" className="mb-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
        El cobro está registrado, pero este certificado sigue sin correlativo. Se podrá emitir cuando la sede registre una nueva recepción.
      </p>
    );
  }
  if (faltantes) {
    return (
      <p role="alert" className="mb-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
        La sede no tiene {faltantes} disponibles para este tipo de certificado. No cobres hasta que se registre una nueva recepción en Configuración, Correlativos.
      </p>
    );
  }
  if (cupo.nivel !== 'AMBAR') return null;
  return (
    <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      Quedan {cupo.disponibles} correlativos para este tipo de certificado en la sede.
    </p>
  );
}
