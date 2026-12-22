import { useState } from 'react';
import { Download } from 'lucide-react';
import { faregasFetchBlob } from '../services/faregas-http-client';
import { descargarBlobComoArchivo } from '../services/faregas-comprobante-visor.service';
import { nombreDescargado } from '../utils/nombre-archivo';

export function DocumentosAsociadosEsquela({ certificadoId, nuevo, anterior, comprobante, adjunto, autorizado }: {
  certificadoId: number;
  nuevo?: string | null;
  anterior?: string | null;
  comprobante?: string | null;
  adjunto?: { nombre: string } | null;
  autorizado: boolean;
}) {
  const [descargando, setDescargando] = useState<string | null>(null);
  const [error, setError] = useState('');
  const opciones = [
    { tipo: 'nuevo', etiqueta: 'Descargar PDF del certificado nuevo', archivo: nuevo && `${nuevo}.pdf` },
    { tipo: 'anterior', etiqueta: 'Descargar PDF del certificado anterior', archivo: anterior && `${anterior}.pdf` },
    { tipo: 'adjunto', etiqueta: 'Descargar documento de esquela', archivo: adjunto?.nombre },
    { tipo: 'comprobante', etiqueta: 'Descargar comprobante original', archivo: comprobante && `${comprobante}.pdf` },
  ].filter(({ archivo }) => Boolean(archivo));

  const descargar = async (tipo: string, archivo: string) => {
    setDescargando(tipo);
    setError('');
    try {
      const blob = await faregasFetchBlob(`/certificados/esquelas/${certificadoId}/descargas/${tipo}`);
      if (!blob.size || (tipo !== 'adjunto' && await blob.slice(0, 5).text() !== '%PDF-')
        || /text\/html|application\/json/.test(blob.type)) throw new Error('El servidor no devolvió un archivo válido.');
      descargarBlobComoArchivo(blob, nombreDescargado(blob, archivo));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo descargar el documento.');
    } finally {
      setDescargando(null);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3 text-slate-800">
      <h4 className="mb-2 text-sm font-bold">Documentos asociados</h4>
      {!autorizado ? <p className="text-sm text-slate-600">Su perfil requiere permiso para descargar documentos de esquela.</p>
        : !opciones.length ? <p className="text-sm text-slate-600">No hay documentos disponibles.</p>
          : <div className="flex flex-wrap gap-2">
              {opciones.map(({ tipo, etiqueta, archivo }) => (
                <button key={tipo} type="button" disabled={Boolean(descargando)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#052a79] disabled:opacity-50"
                  onClick={() => archivo && void descargar(tipo, archivo)}>
                  <Download aria-hidden="true" size={14} />{descargando === tipo ? 'Descargando…' : etiqueta}
                </button>
              ))}
            </div>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </section>
  );
}
