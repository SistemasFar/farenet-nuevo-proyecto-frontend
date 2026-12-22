import { useState, type FormEvent } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { faregasCertificadosApi } from '../../services/faregas-certificados.api';

interface CertificadoEncontrado {
  id: number;
  numeroCertificado: string | null;
  placa: string | null;
  conceptoVehicular: string | null;
  propietarioNombre: string | null;
  fechaEmision: string | null;
  reemplazos?: Array<{ numeroAnterior: string }> | null;
}

const compacto = (valor: unknown) => String(valor ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Coincide por código (vigente o reemplazado) o por placa; la consulta también devuelve documentos y nombres. */
const coincide = (certificado: CertificadoEncontrado, termino: string) => {
  const buscado = compacto(termino);
  return [certificado.numeroCertificado, certificado.placa, ...(certificado.reemplazos || []).map((r) => r.numeroAnterior)]
    .some((valor) => compacto(valor).includes(buscado));
};

const hoyEnLima = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());

export function BuscarCertificadoRectificarModal({ onCerrar, onElegir }: {
  onCerrar: () => void;
  onElegir: (certificadoId: number) => void;
}) {
  const [termino, setTermino] = useState('');
  const [resultados, setResultados] = useState<CertificadoEncontrado[] | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState('');

  const consultar = async (texto: string) => {
    const respuesta = await faregasCertificadosApi.obtenerBorradores(1, 20, texto, '2000-01-01', hoyEnLima(), 'EMITIDO');
    return { filas: ((respuesta?.data || []) as CertificadoEncontrado[]).filter((fila) => coincide(fila, texto)), total: Number(respuesta?.total || 0) };
  };

  const buscar = async (evento: FormEvent) => {
    evento.preventDefault();
    const texto = termino.trim().toUpperCase();
    setResultados(null); setHayMas(false);
    if (compacto(texto).length < 3) { setError('Ingrese al menos 3 caracteres del código o de la placa.'); return; }
    setBuscando(true); setError('');
    try {
      let hallado = await consultar(texto);
      // La placa puede estar registrada con guion o sin él.
      const sinGuion = compacto(texto);
      if (hallado.filas.length === 0 && /^[A-Z0-9]{6}$/.test(sinGuion)) {
        hallado = await consultar(texto.includes('-') ? sinGuion : `${sinGuion.slice(0, 3)}-${sinGuion.slice(3)}`);
      }
      setResultados(hallado.filas); setHayMas(hallado.total > 20);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo buscar el certificado.');
    } finally { setBuscando(false); }
  };

  return (
    <div className="fg-modal fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Solicitar rectificación de certificado">
      <div className="fg-modal-panel fg-modal-panel--amplia max-w-4xl">
        <div className="fg-modal-cabecera">
          <div>
            <h2 className="text-lg font-bold">Solicitar rectificación de certificado</h2>
            <p className="text-xs">Busque un certificado emitido en la sede activa.</p>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded p-1 hover:bg-white/10"><X /></button>
        </div>
        <div className="fg-modal-cuerpo space-y-4">
          <form onSubmit={(evento) => void buscar(evento)} className="flex flex-wrap items-end gap-3">
            <label className="min-w-[220px] flex-1 text-xs font-semibold text-slate-600">Código de certificado o placa
              <input autoFocus value={termino} onChange={(evento) => setTermino(evento.target.value)} maxLength={40}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-normal uppercase" />
            </label>
            <button type="submit" disabled={buscando} className="flex items-center gap-2 rounded-lg bg-[#052A79] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {buscando ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} Buscar
            </button>
          </form>
          {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          {resultados?.length === 0 && <p className="rounded-lg border bg-slate-50 p-4 text-sm text-slate-600">No hay certificados emitidos con ese código o placa en la sede activa.</p>}
          {resultados && resultados.length > 0 && (
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>
                  <th className="px-4 py-3 text-left">Certificado</th><th className="px-4 py-3 text-left">Placa</th>
                  <th className="px-4 py-3 text-left">Servicio</th><th className="px-4 py-3 text-left">Propietario</th>
                  <th className="px-4 py-3 text-left">Emisión</th><th className="px-4 py-3" />
                </tr></thead>
                <tbody className="divide-y">
                  {resultados.map((fila) => (
                    <tr key={fila.id}>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold">{fila.numeroCertificado || `#${fila.id}`}</td>
                      <td className="whitespace-nowrap px-4 py-3">{fila.placa || '-'}</td>
                      <td className="px-4 py-3">{fila.conceptoVehicular || '-'}</td>
                      <td className="px-4 py-3">{fila.propietarioNombre || '-'}</td>
                      <td className="whitespace-nowrap px-4 py-3">{fila.fechaEmision || '-'}</td>
                      <td className="px-4 py-3 text-right"><button type="button" onClick={() => onElegir(Number(fila.id))} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800">Rectificar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {hayMas && <p className="text-xs text-slate-500">Se muestran las primeras coincidencias. Escriba el código o la placa completos para acotar la búsqueda.</p>}
        </div>
      </div>
    </div>
  );
}
