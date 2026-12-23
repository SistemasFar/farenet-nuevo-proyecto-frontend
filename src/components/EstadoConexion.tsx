import { useEffect, useState } from 'react';
import { useDesplegable } from '@/modules/faregas/components/ui/useDesplegable';

const API_URL = import.meta.env.VITE_API_URL || '/api';
const LENTA_MS = 900;
const TEXTOS = { conectado: 'Conectado', lento: 'Conexión lenta', caido: 'Sin conexión' } as const;

/** Conexión con el servidor. Revisa cada 30 segundos y al recuperar o perder la red. */
export function EstadoConexion() {
  const { abierto, setAbierto, ref } = useDesplegable();
  const [estado, setEstado] = useState<keyof typeof TEXTOS>('conectado');
  const [detalle, setDetalle] = useState({ red: true, servidor: true, ms: null as number | null, hora: '' });

  useEffect(() => {
    let vigente = true;
    const revisar = async () => {
      const inicio = performance.now();
      const red = navigator.onLine !== false;
      const servidor = red && await fetch(`${API_URL}/health`, { cache: 'no-store' }).then((r) => r.ok, () => false);
      if (!vigente) return;
      const ms = servidor ? Math.round(performance.now() - inicio) : null;
      setEstado(ms === null ? 'caido' : ms > LENTA_MS ? 'lento' : 'conectado');
      setDetalle({ red, servidor, ms, hora: new Date().toLocaleTimeString('es-PE') });
    };
    void revisar();
    const intervalo = window.setInterval(revisar, 30_000);
    window.addEventListener('online', revisar);
    window.addEventListener('offline', revisar);
    return () => {
      vigente = false;
      window.clearInterval(intervalo);
      window.removeEventListener('online', revisar);
      window.removeEventListener('offline', revisar);
    };
  }, []);

  const filas = [
    ['Red del equipo', detalle.red ? 'Disponible' : 'Sin red'],
    ['Servidor', detalle.servidor ? 'Disponible' : 'No responde'],
    ['Respuesta', detalle.ms === null ? '-' : `${detalle.ms} ms`],
    ['Última revisión', detalle.hora || '-'],
  ];
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} aria-label={`Estado de la conexión: ${TEXTOS[estado]}`}
        className="fg-barra-boton gap-3 px-2" data-conexion={estado}>
        <span aria-hidden="true" className="fg-punto" /><span className="hidden whitespace-nowrap font-normal md:inline">{TEXTOS[estado]}</span>
      </button>
      {abierto && (
        <div className="faregas-header-popover absolute right-0 z-50 w-72">
          <p className="fg-panel-titulo">{TEXTOS[estado]}</p>
          <dl className="space-y-2 px-1 text-sm">
            {filas.map(([titulo, valor]) => <div key={titulo} className="flex justify-between gap-3"><dt>{titulo}</dt><dd className="font-semibold">{valor}</dd></div>)}
          </dl>
        </div>
      )}
    </div>
  );
}
