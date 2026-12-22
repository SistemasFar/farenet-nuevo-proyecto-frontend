import { FaregasTitle } from '@/modules/faregas/components/FaregasTypography';
import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { ForbiddenView } from '@/core/views/ForbiddenView';
import TabSedes from './TabSedes';
import TabCatalogo from './components/TabCatalogo';
import TabTarifas from './components/TabTarifas';
import TabEmpresas from './components/TabEmpresas';
import TabCorrelativos from './components/TabCorrelativos';
import {
  resolverPermisosConfiguracionFaregas,
  type ConfiguracionTabId,
} from '../../utils/configuracion-permisos';

// La administración principal de series vive en Facturación electrónica.
// Los correlativos de certificados se abren con Configuración > Correlativos, el mismo permiso que valida el backend.
export function FaregasConfiguracionView() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  
  let fUser: { permisos?: string[] } = {};
  try {
    const stored = sessionStorage.getItem('faregasUser');
    if (stored && stored !== 'undefined') fUser = JSON.parse(stored);
  } catch {
    fUser = {};
  }

  const permisos = fUser?.permisos || [];
  const {
    hasSedes,
    hasServicios,
    hasCategorias,
    hasProductos,
    hasTarifas,
    hasCorrelativos,
    hasEmpresas,
    hasCatalogo,
    tabs,
  } = resolverPermisosConfiguracionFaregas(permisos);

  const tabFromQuery = searchParams.get('tab')?.toUpperCase() as ConfiguracionTabId | undefined;
  const initialTab = (tabFromQuery && tabs.some((tab) => tab.id === tabFromQuery))
    ? tabFromQuery
    : (tabs[0]?.id ?? null);

  const [activeTab, setActiveTab] = useState<ConfiguracionTabId | null>(initialTab);

  // El enlace elige la pestaña al llegar; después manda la que pulse el usuario.
  const [llegada, setLlegada] = useState(location.key);
  if (llegada !== location.key) {
    setLlegada(location.key);
    if (tabFromQuery && tabs.some((tab) => tab.id === tabFromQuery)) setActiveTab(tabFromQuery);
  }

  if (tabs.length === 0) {
    return <ForbiddenView />;
  }

  const tabVisible = tabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : tabs[0]?.id;

  return (
    <div className="space-y-4">
      <div className="w-full">
        <div className="mb-4">
          <FaregasTitle className="text-gray-800">Configuración</FaregasTitle>
          <p className="text-sm text-gray-500">
              Administración general de sedes, catálogo de servicios, tarifas y configuraciones base.
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="border-b border-slate-200 p-3 sm:px-5">
          <div className="fg-pestanas">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="fg-pestana" data-activa={tabVisible === tab.id}
              >
                {tab.label}
              </button>
            ))}
          </div>
          </div>

          <div className="p-3 sm:p-5">
            {!tabVisible && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-800">
                Tu perfil no tiene submódulos de Configuración autorizados. Solicita que revisen sus permisos efectivos.
              </div>
            )}
            {tabVisible === 'SEDES' && hasSedes && <TabSedes />}
            {tabVisible === 'CATALOGO' && hasCatalogo && (
              <TabCatalogo
                hasCategorias={hasCategorias}
                hasServicios={hasServicios}
                hasProductos={hasProductos}
                hasTarifas={hasTarifas}
                onGoToTarifas={() => setActiveTab('TARIFAS')}
              />
            )}
            {tabVisible === 'TARIFAS' && hasTarifas && <TabTarifas />}
            {tabVisible === 'CORRELATIVOS' && hasCorrelativos && (
              // La campanita llega con la sede y el tipo; cada llegada vuelve a ubicar el registro.
              <TabCorrelativos key={location.key} sede={searchParams.get('sede')} serie={searchParams.get('serie')} />
            )}
            {tabVisible === 'EMPRESAS' && hasEmpresas && <TabEmpresas />}
          </div>
        </div>
      </div>
    </div>
  );
}
