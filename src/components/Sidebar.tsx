import { Link } from 'react-router-dom';
import {
  Boxes, Building2, Car, ChartColumn, ClipboardCheck, FileSearch, House, ListOrdered, PanelLeftClose, PanelLeftOpen, Receipt, ReceiptText, Settings,
  Tag, User, Users, Wallet, X, type LucideIcon,
} from 'lucide-react';
import faregasLogo from '@/assets/images/faregas_logo_transparente.png';
import { puedeAbrirConfiguracionFaregas } from '../modules/faregas/utils/configuracion-permisos';
import { puedeAbrirChipsFaregas } from '../modules/faregas/utils/chips-permisos';
import { puedeAbrirFacturacionFaregas } from '../modules/faregas/utils/facturacion-permisos';
import { tieneAccesoDashboard } from '../modules/faregas/views/Dashboard/dashboard-config';
import { resolverRutaInicialFaregas } from '../modules/faregas/utils/navegacion-permisos';

interface MenuItem {
  path: string;
  key: string;
  label: string;
  icono: LucideIcon;
  permisos?: string[];
}

interface SidebarProps {
  collapsed: boolean;
  activeMenu: string;
  permisos: string[];
  perfilId: string; // ✨ 1. Agregamos el perfilId al contrato de props del Sidebar
  isFaregas?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  fijo: boolean;
  onAlternarFijo: () => void;

  onMouseEnterSidebar: () => void;
  onMouseLeaveSidebar: () => void;
}

const menuItems: MenuItem[] = [
  { key: 'inicio', path: '/inicio', label: 'Inicio', permisos: [], icono: House },
  { key: 'dashboard', path: '/dashboard', label: 'Dashboard', permisos: ['MENU_DASHBOARD'], icono: ChartColumn },
  { key: 'inspecciones', path: '/inspecciones', label: 'Inspecciones', permisos: ['LISTA_INSPECCION', 'VER_INSPECCION', 'CREAR_INSPECCION'], icono: ClipboardCheck },
  { key: 'personas', path: '/maestros/personas', label: 'Personas', permisos: ['EDITAR_PERSONA'], icono: User },
  { key: 'vehiculos', path: '/maestros/vehiculos', label: 'Vehículos', permisos: ['EDITAR_VEHICULO'], icono: Car },
  { key: 'caja', path: '/maestros/caja', label: 'Caja', permisos: ['CAJA_OPERAR'], icono: Wallet },
  { key: 'correlativos', path: '/maestros/correlativos', label: 'Correlativos', permisos: ['EDITAR_MAESTRO'], icono: ListOrdered },
  { key: 'recibos', path: '/maestros/recibos', label: 'Recibos', permisos: ['WEB_REPORTE_SUNAT'], icono: Receipt },
  { key: 'usuarios', path: '/maestros/usuarios', label: 'Usuarios', permisos: ['EDITAR_MAESTRO'], icono: Users },
  { key: 'empresas', path: '/maestros/empresas', label: 'Empresas', permisos: ['EDITAR_MAESTRO'], icono: Building2 },
  { key: 'descuentos', path: '/maestros/descuentos', label: 'Descuentos', permisos: ['EDITAR_MAESTRO'], icono: Tag },
  { key: 'auditoria', path: '/auditoria', label: 'Auditoría', permisos: ['EDITAR_MAESTRO'], icono: FileSearch },
  { key: 'chips', path: '/chips', label: 'Inventario', permisos: ['MENU_CHIPS', 'CHIPS_VER'], icono: Boxes },
  { key: 'configuracion', path: '/configuracion', label: 'Configuración', permisos: ['MENU_CONFIGURACION'], icono: Settings },
  { key: 'facturacion', path: '/facturacion', label: 'Facturación', permisos: ['MENU_FACTURACION'], icono: ReceiptText },
];

export function Sidebar({
  collapsed,
  activeMenu,
  permisos,
  perfilId, // ✨ 2. Desestructuramos la nueva prop recibida
  isFaregas,
  mobileOpen = false,
  onCloseMobile,
  fijo,
  onAlternarFijo,

  onMouseEnterSidebar,
  onMouseLeaveSidebar
}: SidebarProps) {
  const showExpandedContent = mobileOpen || !collapsed;
  
  // 🔐 ✨ AQUÍ SE LIBERA EL BLOQUEO ✨ 🔐
  let menuVisible = menuItems.filter((item) => {
    // Si estamos en Faregas, la visibilidad depende EXCLUSIVAMENTE de los
    // permisos asignados al perfil del usuario, nunca del nombre del perfil:
    // cualquier restricción se corrige asignando o quitando el permiso.
    if (isFaregas) {
      if (item.key === 'dashboard') {
        return tieneAccesoDashboard(permisos);
      }
      if (item.key === 'descuentos') {
        return permisos.includes('MENU_DESCUENTOS');
      }
      if (item.key === 'usuarios') {
        return permisos.includes('MENU_USUARIOS');
      }
      if (item.key === 'inicio') {
        return permisos.includes('MENU_INICIO');
      }
      if (item.key === 'auditoria') {
        return permisos.includes('MENU_AUDITORIA');
      }
      if (item.key === 'configuracion') {
        return puedeAbrirConfiguracionFaregas(permisos);
      }
      if (item.key === 'facturacion') {
        return puedeAbrirFacturacionFaregas(permisos);
      }
      if (item.key === 'chips') {
        return puedeAbrirChipsFaregas(permisos);
      }
      return false;
    }

    // Si el usuario es de 'sistemas', la regla estricta no aplica y ve TODO de frente.
    if (perfilId === 'sistemas') {
      return true;
    }

    const permisosRequeridos = item.permisos || [];

    if (permisosRequeridos.length === 0) {
      return true;
    }

    return permisosRequeridos.some((permiso) =>
      permisos.includes(permiso)
    );
  });

  // Reordenar dinámicamente si estamos en FAREGAS
  // Se requiere que AUDITORÍA esté inmediatamente debajo de USUARIOS
  if (isFaregas) {
    const sorted: MenuItem[] = [];
    menuVisible.forEach(item => {
      if (item.key !== 'auditoria') {
        sorted.push(item);
        if (item.key === 'usuarios') {
          const auditoriaItem = menuVisible.find(m => m.key === 'auditoria');
          if (auditoriaItem) sorted.push(auditoriaItem);
        }
      }
    });
    // In case 'usuarios' was not present but 'auditoria' was (edge case)
    if (menuVisible.some(m => m.key === 'auditoria') && !sorted.some(m => m.key === 'auditoria')) {
       const auditoriaItem = menuVisible.find(m => m.key === 'auditoria');
       if (auditoriaItem) sorted.push(auditoriaItem);
    }
    menuVisible = sorted;
  }

  const rutaLogoFaregas = isFaregas ? (resolverRutaInicialFaregas(permisos) || '/sin-acceso') : '/inicio';
  return (
    <aside
      onMouseEnter={onMouseEnterSidebar}
      onMouseLeave={onMouseLeaveSidebar}
      className={`fixed inset-y-0 left-0 z-50 flex h-full w-[min(82vw,300px)] flex-col overflow-hidden fg-menu px-3 shadow-2xl transition-[transform,width,padding] duration-300 ease-in-out md:relative md:z-auto md:h-full md:translate-x-0 md:shadow-none ${
        mobileOpen ? 'visible translate-x-0' : 'invisible -translate-x-full md:visible'
      } ${
        collapsed ? 'md:w-[76px] md:px-2' : 'md:w-[248px] md:px-2'
      }`}
    >
      <div className="relative flex min-h-[108px] items-center justify-center px-2">
        <Link
          to={isFaregas ? rutaLogoFaregas : '/inicio'}
          onClick={onCloseMobile}
          aria-label={isFaregas ? 'Inicio de FAREGAS' : 'Inicio de FARENET'}
          className="flex w-full items-center justify-center cursor-pointer"
        >
          {!showExpandedContent ? (
            isFaregas ? (
              // La llama del mismo logotipo: contraído no entra completo.
              <span aria-hidden="true" className="block h-10 w-[25px] bg-no-repeat"
                style={{ backgroundImage: `url(${faregasLogo})`, backgroundSize: 'auto 40px', backgroundPosition: '-124px 0' }} />
            ) : (
              <div className="h-10 w-10 bg-gold-3d rounded-full flex items-center justify-center font-black text-white text-xl shadow-md select-none">F</div>
            )
          ) : isFaregas ? (
            <img
              src={faregasLogo}
              alt="FAREGAS"
              className="h-auto w-full max-w-[212px] select-none object-contain"
            />
          ) : (
            <h1 className="text-3xl font-black tracking-tight text-gold-3d font-serif select-none drop-shadow-md">
              FARENET
            </h1>
          )}
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="absolute -right-1 top-2 flex h-11 w-11 items-center justify-center rounded-xl text-2xl text-white/80 transition hover:bg-white/10 hover:text-white md:hidden"
          aria-label="Cerrar menú"
        >
          <X aria-hidden="true" size={20} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <nav aria-label="Menú principal">
          <ul className="flex flex-col gap-1">
            {menuVisible.map((item) => {
              const isActive = activeMenu === item.key;
              const Icono = item.icono;
              const linkPath = isFaregas ? (item.key === 'usuarios' ? '/faregas/usuarios' : item.key === 'descuentos' ? '/faregas/descuentos' : `/faregas${item.path}`) : item.path;

              return (
                <li key={item.key}>
                  <Link to={linkPath}
                    onClick={onCloseMobile}
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    title={showExpandedContent ? undefined : item.label}
                    className={`fg-menu-enlace ${showExpandedContent ? '' : 'justify-center'}`}
                  >
                    <Icono aria-hidden="true" size={24} strokeWidth={1.9} className="shrink-0" />
                    {showExpandedContent && <span className="truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
      <button type="button" onClick={onAlternarFijo} aria-pressed={fijo} className={`fg-menu-fijar ${showExpandedContent ? '' : 'justify-center'}`}
        aria-label={fijo ? 'Contraer menú' : 'Dejar el menú abierto'} title={fijo ? 'Contraer menú' : 'Dejar el menú abierto'}>
        {fijo ? <PanelLeftClose aria-hidden="true" size={20} /> : <PanelLeftOpen aria-hidden="true" size={20} />}
        {showExpandedContent && <span className="truncate">{fijo ? 'Contraer menú' : 'Dejar abierto'}</span>}
      </button>
    </aside>
  );
}
