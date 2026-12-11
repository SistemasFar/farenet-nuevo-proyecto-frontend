import React from 'react';
import type {
  ComprobanteDetalleItem,
  DashboardResumenResponse,
  DescuentoDetalleItem,
  PagoDetalleItem,
  PaginadoResponse
} from '../../../services/faregas-dashboard.api';
import { RegistrarDevolucion } from './RegistrarDevolucion';
import { DashboardDescuentos } from './DashboardDescuentos';
import { DashboardFacturacion } from './DashboardFacturacion';
import { DashboardGraficos } from './DashboardGraficos';
import { DashboardKpis } from './DashboardKpis';
import { DashboardPagos } from './DashboardPagos';

interface CobranzaFacturacionTabProps {
  resumen: DashboardResumenResponse | null;
  comprobantes: PaginadoResponse<ComprobanteDetalleItem> | null;
  pagos: PaginadoResponse<PagoDetalleItem> | null;
  descuentos: PaginadoResponse<DescuentoDetalleItem> | null;
  cargando: boolean;
  puedeConfirmarDevolucion: boolean;
  onDevolucion: () => void;
  paginaComprobantes: number;
  paginaPagos: number;
  onCambiarPaginaComprobantes: (pagina: number) => void;
  onCambiarPaginaPagos: (pagina: number) => void;
}

export const CobranzaFacturacionTab: React.FC<CobranzaFacturacionTabProps> = ({
  resumen,
  comprobantes,
  pagos,
  descuentos,
  cargando,
  puedeConfirmarDevolucion,
  onDevolucion,
  paginaComprobantes,
  paginaPagos,
  onCambiarPaginaComprobantes,
  onCambiarPaginaPagos
}) => (
  <div className="space-y-4">
    {resumen?.caja && (
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-6">
        {([
          ['Cobros confirmados con evidencia', resumen.caja.cobrosBrutos],
          ['Históricos pendientes de conciliación', resumen.caja.historicosPendientes],
          ['Devoluciones confirmadas', resumen.caja.devoluciones],
          ['Cobros netos confirmados', resumen.caja.cobrosNetos],
          ['Ventas netas fiscales', resumen.caja.ventasNetas],
          ['Saldo a favor al cierre', resumen.caja.saldoAFavor],
        ] as const).map(([etiqueta, monto]) => (
          <div key={etiqueta} className="rounded-xl border border-slate-200 bg-white p-3">
            <dt className="text-sm text-slate-600">{etiqueta}</dt>
            {etiqueta === 'Históricos pendientes de conciliación' && (
              <dd className="text-xs text-slate-500">{resumen.caja?.cantidadHistoricosPendientes ?? 0} registros por fecha de registro original</dd>
            )}
            <dd className="text-lg font-semibold text-slate-900">{monto.toLocaleString('es-PE', { style: 'currency', currency: 'PEN' })}</dd>
          </div>
        ))}
      </dl>
    )}
    {puedeConfirmarDevolucion && <RegistrarDevolucion onConfirmada={onDevolucion} />}
    <DashboardKpis
      data={resumen}
      cargando={cargando}
      visibles={[
        'saldoPendiente',
        'facturasAceptadas',
        'boletasAceptadas',
        'comprobantesRechazadosOError',
        'montoDescontado'
      ]}
      titulo="Cobranza y facturación"
      descripcion="Pagos registrados, saldos vigentes y situación de los comprobantes del período."
    />
    <DashboardGraficos
      serieDiaria={[]}
      distribucionCertificados={[]}
      distribucionPagos={resumen?.distribucionPagos || []}
      productos={[]}
      mostrar={['pagos']}
    />
    <DashboardFacturacion
      data={comprobantes}
      cargando={cargando}
      pagina={paginaComprobantes}
      onCambiarPagina={onCambiarPaginaComprobantes}
    />
    <DashboardPagos
      data={pagos}
      cargando={cargando}
      pagina={paginaPagos}
      onCambiarPagina={onCambiarPaginaPagos}
    />
    <DashboardDescuentos data={descuentos} cargando={cargando} />
  </div>
);
