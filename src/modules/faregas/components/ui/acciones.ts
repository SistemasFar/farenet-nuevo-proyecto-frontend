import {
  ClipboardCheck, ClipboardList, Copy, Download, Eye, FileCheck, FilePenLine, FileSpreadsheet, FileText, FileX, History, PackageMinus,
  Plus, Power, PowerOff, Printer, ReceiptText, RefreshCw, Save, ScanBarcode, Search, SlidersHorizontal, SquarePen, Trash2, X, type LucideIcon,
} from 'lucide-react';

export type TonoIcono = 'azul' | 'dorado' | 'rojo' | 'verde' | 'morado' | 'naranja' | 'neutro';

/** Un icono y un color por función, iguales en todos los módulos. */
export const ACCIONES = {
  ver: { icono: Eye, tono: 'azul' },
  documento: { icono: FileText, tono: 'azul' },
  editar: { icono: SquarePen, tono: 'azul' },
  historial: { icono: History, tono: 'azul' },
  descargar: { icono: Download, tono: 'azul' },
  imprimir: { icono: Printer, tono: 'azul' },
  buscar: { icono: Search, tono: 'azul' },
  actualizar: { icono: RefreshCw, tono: 'azul' },
  guardar: { icono: Save, tono: 'azul' },
  agregar: { icono: Plus, tono: 'azul' },
  escanear: { icono: ScanBarcode, tono: 'azul' },
  conciliar: { icono: ClipboardCheck, tono: 'azul' },
  ajustar: { icono: SlidersHorizontal, tono: 'azul' },
  duplicar: { icono: Copy, tono: 'dorado' },
  rectificar: { icono: FilePenLine, tono: 'dorado' },
  solicitud: { icono: ClipboardList, tono: 'dorado' },
  solicitarNotaCredito: { icono: ReceiptText, tono: 'morado' },
  verNotaCredito: { icono: FileCheck, tono: 'naranja' },
  anular: { icono: FileX, tono: 'rojo' },
  eliminar: { icono: Trash2, tono: 'rojo' },
  perdida: { icono: PackageMinus, tono: 'rojo' },
  desactivar: { icono: PowerOff, tono: 'rojo' },
  activar: { icono: Power, tono: 'verde' },
  exportarExcel: { icono: FileSpreadsheet, tono: 'verde' },
  cerrar: { icono: X, tono: 'neutro' },
} satisfies Record<string, { icono: LucideIcon; tono: TonoIcono }>;

export type Accion = keyof typeof ACCIONES;
