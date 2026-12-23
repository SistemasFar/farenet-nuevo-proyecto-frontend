import { useState, useEffect } from 'react';
import { CircleUserRound, KeyRound, LogOut, Menu } from 'lucide-react';
import type {
  PlantaAsignada,
  UserSession
} from '@/types/auth';
import { EstadoConexion } from './EstadoConexion';
import { SelectorSede } from '@/modules/faregas/components/ui/SelectorSede';
import { useDesplegable } from '@/modules/faregas/components/ui/useDesplegable';
import { FaregasNotificationBell } from './FaregasNotificationBell';
import { CambiarContrasenaModal } from './CambiarContrasenaModal';
import { cargarNombresUsuario, useNombreUsuario } from '@/modules/faregas/utils/nombres-usuario';
import { useEmpresa } from '@/context/EmpresaContext';

interface HeaderProps {
  user: UserSession | null;
  plantaName: string;
  plantaSeleccionada: string;
  plantasDisponibles: PlantaAsignada[];
  activeTab: string;
  onCambiarPlanta: (plantaKey: string) => Promise<void> | void;
  onToggleSidebar: () => void;
  onLogout: () => void;
  isFaregas?: boolean;
  faregasAccessToken?: string;
}

export interface UserAvatarProps {
  initial: string;
  className?: string;
}

export function UserAvatar({ initial, className = '' }: UserAvatarProps) {
  const char = (initial || 'U').trim().slice(0, 1) || 'U';

  return (
    <span
      className={`bg-gold-3d inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-300 text-base font-bold text-fg-profundo shadow-sm select-none ${className}`}
      aria-label={`Inicial del operador: ${char}`}
    >
      <span className="flex items-center justify-center text-center leading-none select-none font-bold">
        {char}
      </span>
    </span>
  );
}

export function Header({
  user,
  plantaName,
  plantaSeleccionada,
  plantasDisponibles,
  activeTab: _activeTab,
  onCambiarPlanta,
  onToggleSidebar,
  onLogout,
  isFaregas,
  faregasAccessToken
}: HeaderProps) {
  const { abierto, setAbierto, ref } = useDesplegable();
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const { empresaSeleccionada } = useEmpresa();
  const nombreUsuario = useNombreUsuario();

  useEffect(() => {
    if (isFaregas && user?.username) void cargarNombresUsuario();
  }, [isFaregas, user?.username]);

  const nombreRegistrado = nombreUsuario(user?.username, '');
  const userName = String((nombreRegistrado !== user?.username && nombreRegistrado) || user?.nombreCompleto || user?.username || 'OPERADOR').toUpperCase();

  const perfil = user?.perfilId || (user as { perfil_id?: string } | null)?.perfil_id;
  const userInitial = Array.from(userName.trim())[0]?.toUpperCase().slice(0, 1) || 'U';

  return (
    <header className="fg-barra sticky top-0 z-40 w-full">
      <div className="flex min-h-16 items-center justify-between gap-1 px-2 sm:gap-2 sm:px-4 md:justify-end md:px-6">
        <button type="button" onClick={onToggleSidebar} className="fg-barra-boton w-11 md:hidden" aria-label="Abrir menú">
          <Menu aria-hidden="true" size={24} />
        </button>

        <div className="fg-barra-grupo flex min-w-0 items-center">
          <SelectorSede sedes={plantasDisponibles} activa={plantaSeleccionada} nombre={plantaName || 'Sin sede'} onCambiar={onCambiarPlanta} />
          <EstadoConexion />
          <FaregasNotificationBell user={user} accessToken={faregasAccessToken || ''} />

          <div className="relative" ref={ref}>
            <button type="button" onClick={() => setAbierto((v) => !v)} className="fg-barra-boton min-w-11 gap-2.5 xl:px-2" aria-label={`Usuario: ${userName}`} aria-expanded={abierto}>
              <CircleUserRound aria-hidden="true" size={34} strokeWidth={1.5} className="shrink-0" />
              <span className="hidden max-w-52 truncate text-base font-semibold xl:block">{userName}</span>
            </button>

            {abierto && (
              <div className="faregas-header-popover absolute right-0 z-50 w-[min(19rem,calc(100vw-1.5rem))]">
                <div className="fg-usuario">
                  <UserAvatar initial={userInitial} />
                  <div className="min-w-0 flex-1">
                    <span className="block break-words font-bold">{userName}</span>
                    {perfil && <span className="block text-sm">{perfil}</span>}
                    {empresaSeleccionada && <span className="block text-sm">{empresaSeleccionada.nombre}</span>}
                  </div>
                </div>
                <button type="button" onClick={() => { setAbierto(false); setPasswordModalOpen(true); }} className="fg-panel-opcion">
                  <KeyRound aria-hidden="true" size={19} />Cambiar contraseña
                </button>
                <button type="button" onClick={onLogout} className="fg-panel-opcion" data-tono="rojo">
                  <LogOut aria-hidden="true" size={19} />Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <CambiarContrasenaModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        username={user?.username || ''}
        isFaregas={isFaregas}
        onSuccessLogout={onLogout}
      />
    </header>
  );
}
