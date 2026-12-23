import { FileCheck2, PackageSearch, Tags } from 'lucide-react';
import { useMemo, useState } from 'react';
import TabCategorias from './TabCategorias';
import TabProductos from './TabProductos';
import TabOperacionesWrapper from './TabOperacionesWrapper';
import { Tabs } from '../../../components/ui/Tabs';

type CatalogoTab = 'CATEGORIAS' | 'FISCALES' | 'OPERACIONES';

interface Props {
  hasCategorias: boolean;
  hasServicios: boolean;
  hasProductos: boolean;
  hasTarifas: boolean;
  onGoToTarifas: () => void;
}

export default function TabCatalogo({ hasCategorias, hasServicios, hasProductos, hasTarifas, onGoToTarifas }: Props) {
  const tabs = useMemo(() => [
    ...(hasProductos ? [{ id: 'FISCALES' as const, texto: 'Productos fiscales', icono: PackageSearch }] : []),
    ...(hasCategorias ? [{ id: 'CATEGORIAS' as const, texto: 'Tipos de certificado', icono: Tags }] : []),
    ...(hasServicios ? [{ id: 'OPERACIONES' as const, texto: 'Operación y formatos', icono: FileCheck2 }] : [])
  ], [hasCategorias, hasProductos, hasServicios]);
  
  const [activeTab, setActiveTab] = useState<CatalogoTab>(tabs[0]?.id || 'FISCALES');

  return (
    <div className="space-y-5">
      <Tabs etiqueta="Secciones del catálogo" pestanas={tabs} activa={activeTab} onChange={setActiveTab} />

      {activeTab === 'FISCALES' && hasProductos && (
        <TabProductos canViewRelations={hasProductos || hasServicios} canViewTarifas={hasTarifas} onGoToTarifas={onGoToTarifas} />
      )}

      {activeTab === 'CATEGORIAS' && hasCategorias && (
        <div className="space-y-4">
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
            <p className="font-bold">Tipos de certificado</p>
            <p className="mt-1">
              Clasifican funcionalmente los certificados y sus operaciones. No representan categorías DMS, un segundo producto ni generan facturación por sí solas.
            </p>
          </div>
          <TabCategorias />
        </div>
      )}

      {activeTab === 'OPERACIONES' && hasServicios && (
        <TabOperacionesWrapper 
          canViewProducts={hasProductos} 
          canManageTarifas={hasTarifas} 
          canManageFormats={hasServicios}
          onGoToTarifas={onGoToTarifas} 
        />
      )}
    </div>
  );
}
