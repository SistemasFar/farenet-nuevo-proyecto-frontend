import type { ReactNode } from 'react';
import foto from '@/assets/images/farenet1.webp';
import logo from '@/assets/images/faregas_logo_transparente.png';
import { EstadoConexion } from '@/components/EstadoConexion';

/** Marco de las pantallas previas al sistema: fotografía e identidad a la izquierda, formulario en el panel claro. */
export function AccesoLayout({ titulo, subtitulo, children }: { titulo: string; subtitulo: ReactNode; children: ReactNode }) {
  return (
    <div className="faregas-screen fg-acceso">
      <div className="fg-acceso-foto" style={{ backgroundImage: `url(${foto})` }}>
        <span aria-hidden="true" className="fg-acceso-formas" />
        <img src={logo} alt="FAREGAS" className="fg-acceso-logo" />
        <p className="fg-acceso-lema">Certificación vehicular<span>GLP, GNV y Conformidad</span></p>
      </div>
      <main className="fg-acceso-panel">
        <div className="fg-acceso-estado"><EstadoConexion /></div>
        <div className="fg-acceso-contenido">
          <h1>{titulo}</h1>
          <p className="fg-acceso-subtitulo">{subtitulo}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
