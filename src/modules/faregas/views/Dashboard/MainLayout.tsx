import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { Calendario } from '@/modules/faregas/components/ui/Calendario';
import { Pistas } from '@/modules/faregas/components/ui/Pistas';
import { useAltoVisible } from '@/modules/faregas/utils/useAltoVisible';
import { useConservarDesplazamiento } from '@/modules/faregas/utils/useConservarDesplazamiento';

import type {
  UserSession,
  PlantaAsignada
} from '@/types/auth';

interface MainLayoutProps {
  accessToken?: string;
  user: UserSession | null;
  permisos: string[];
  plantaSeleccionada: PlantaAsignada | null;
  plantasDisponibles: PlantaAsignada[];
  onCambiarPlanta: (plantaKey: string) => Promise<void> | void;
  onLogout: () => void;
}

export interface MainLayoutContext {
  user: UserSession | null;
  permisos: string[];
  plantaSeleccionada: PlantaAsignada | null;
  plantaKey: string;
  plantaNombre: string;
  plantasDisponibles: PlantaAsignada[];
}

export function MainLayout({
  accessToken,
  user,
  permisos,
  plantaSeleccionada,
  plantasDisponibles,
  onCambiarPlanta,
  onLogout
}: MainLayoutProps) {
  const location = useLocation();
  const path = location.pathname;

  const [sidebarPinned, setSidebarPinned] = useState(() => {
    // Abierto por defecto donde entra junto al contenido; después manda lo que elija cada persona.
    const guardado = localStorage.getItem('faregasMenuFijo');
    return guardado ? guardado === 'true' : window.innerWidth >= 1280;
  });
  const [sidebarHover, setSidebarHover] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useAltoVisible();
  useConservarDesplazamiento('contenido-faregas');

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const cerrarConEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', cerrarConEscape);
    return () => document.removeEventListener('keydown', cerrarConEscape);
  }, [mobileMenuOpen]);

  const sidebarCollapsed = !sidebarPinned && !sidebarHover;

  const alternarMenuFijo = () => {
    setSidebarHover(false);
    setSidebarPinned(!sidebarPinned);
    localStorage.setItem('faregasMenuFijo', String(!sidebarPinned));
  };

  const plantaNombre = plantaSeleccionada?.nombre || 'Sin sede';
  const plantaKey = plantaSeleccionada?.key || '';

  let activeMenu = 'inicio';
  if (path.startsWith('/inspecciones') || path.startsWith('/linea')) activeMenu = 'inspecciones';
  else if (path.startsWith('/maestros/personas')) activeMenu = 'personas';
  else if (path.startsWith('/maestros/vehiculos')) activeMenu = 'vehiculos';
  else if (path.startsWith('/maestros/caja')) activeMenu = 'caja';
  else if (path.startsWith('/maestros/correlativos')) activeMenu = 'correlativos';
  else if (path.startsWith('/maestros/recibos')) activeMenu = 'recibos';
  else if (path.startsWith('/maestros/usuarios') || path.startsWith('/faregas/usuarios')) activeMenu = 'usuarios';
  else if (path.startsWith('/maestros/empresas')) activeMenu = 'empresas';
  else if (path.startsWith('/maestros/descuentos') || path.startsWith('/faregas/descuentos')) activeMenu = 'descuentos';
  else if (path.startsWith('/auditoria') || path.startsWith('/faregas/auditoria') || path.startsWith('/faregas/solicitudes-operacion/')) activeMenu = 'auditoria';
  else if (path.startsWith('/configuracion') || path.startsWith('/faregas/configuracion')) activeMenu = 'configuracion';
  else if (path.startsWith('/faregas/facturacion')) activeMenu = 'facturacion';
  else if (path.startsWith('/faregas/chips')) activeMenu = 'chips';
  else if (path.startsWith('/faregas/dashboard') || path === '/faregas/reportes-financieros') activeMenu = 'dashboard';
  

  const isCertificadoWizard =
    path === '/faregas/certificados/nuevo' ||
    /^\/faregas\/certificados\/[^/]+\/(continuar|rectificar)\/?$/.test(path);

  if (isCertificadoWizard) activeMenu = 'nuevo_certificado';

  const normalizedUser = user
    ? {
        ...user,
        perfilId: user.perfilId || (user as any).perfil_id || '',
        perfil_id: (user as any).perfil_id || user.perfilId || ''
      }
    : null;

  const contextValue: MainLayoutContext = {
    user: normalizedUser,
    permisos: (permisos && permisos.length > 0) ? permisos : ((user as any)?.permisos || []),
    plantaSeleccionada,
    plantaKey,
    plantaNombre,
    plantasDisponibles
  };


  return (
    <div className="faregas-shell fixed inset-0 flex bg-slate-100 font-sans antialiased overflow-hidden">
      <a href="#contenido-faregas" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[60] focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-fg-azul">
        Ir al contenido
      </a>
      <Sidebar
        isFaregas={true}
        collapsed={sidebarCollapsed}
        fijo={sidebarPinned}
        onAlternarFijo={alternarMenuFijo}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeMenu={activeMenu}
        permisos={permisos}
        perfilId={user?.perfilId || ''}
        onMouseEnterSidebar={() => setSidebarHover(true)}
        onMouseLeaveSidebar={() => setSidebarHover(false)}
      />
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Cerrar menú"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-[45] bg-slate-950/55 backdrop-blur-[1px] md:hidden"
        />
      )}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        <Header
          faregasAccessToken={accessToken}
          user={user}
          plantaName={plantaNombre}
          plantaSeleccionada={plantaKey}
          plantasDisponibles={plantasDisponibles}
          activeTab={activeMenu}
          onCambiarPlanta={onCambiarPlanta}
          onToggleSidebar={() => setMobileMenuOpen(true)}
          onLogout={onLogout}
          isFaregas={true}
        />

        <main id="contenido-faregas" tabIndex={-1} data-vista={path.startsWith('/faregas/dashboard') ? 'dashboard' : undefined} className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto px-3 pb-0 pt-3 transition-all duration-300 sm:px-4 sm:pt-4 md:px-6 md:pt-6">
          <Suspense fallback={<p role="status" className="p-4 text-sm text-slate-700">Cargando módulo…</p>}>
            <Outlet context={contextValue} />
          </Suspense>
        </main>
      </div>
      <Calendario />
      <Pistas />
    </div>
  );
}
