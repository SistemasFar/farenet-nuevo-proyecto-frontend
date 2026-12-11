# Guía técnica del frontend FAREGAS

## Aplicación y API

El frontend React y TypeScript usa Vite para desarrollo y compilación. Las pantallas consumen la API Express de FAREGAS; no se conectan directamente a PostgreSQL ni a NubeFact. En los flujos de preselección se confirma la sede antes de operar. Las solicitudes autenticadas adjuntan el JWT vigente. El backend conserva la autoridad sobre permisos, sesiones revocadas, importes, validaciones fiscales y acceso por sede.

- **Certificados.** Wizard, borradores, previsualización, pagos, emisión electrónica y contingencia. El frontend muestra los límites de emisión y los estados devueltos por el servidor.
- **Caja 015.** El formulario guarda pagos preparados y solicita una confirmación explícita antes de registrarlos como cobros. El cliente necesita el API compatible con Caja 015 para confirmaciones y devoluciones.
- **Dashboard.** El Resumen Ejecutivo representa ventas emitidas con dona y barras. Detalle Operativo muestra tablas de sedes, usuarios y tipo de venta. El selector de emisores cambia entre importe y cantidad. Reportes financieros usa datos de la API para las exportaciones de Resumen Dashboard y Documentos emitidos — Extendido.
- **Usuarios.** La interfaz aplica visibilidad según los permisos recibidos y conserva los controles de Custodia y MFA. Cada acción se vuelve a autorizar en el servidor.

## Variables públicas

| Nombre | Descripción |
|---|---|
| `VITE_API_URL` | Base de la API para el entorno del build. |
| `VITE_FARENET_LEGACY_ROUTES_ENABLED` | Visibilidad de rutas compatibles con el legado cuando la instalación lo autoriza. |
| `VITE_FAREGAS_MIN_PASSWORD_LENGTH` | Valor de presentación cuando corresponde. La política efectiva la determina el servidor. |
| `VITE_PUBLIC_HMR_HOST` | Host de recarga del entorno de desarrollo, cuando corresponda. |
| `VITE_NOTA_CREDITO_SIN_PLAZO_24H` | Bandera de interfaz para pruebas del flujo de nota de crédito. El backend valida el plazo efectivo. |
| `VITE_FAREGAS_SIMULAR_NC_DG_41_000444` | Bandera de un fixture de simulación. Se conserva para pruebas y queda apagada fuera de ellas. |

## Pruebas, publicación y reversión

- Ejecuta `npx vitest run` y `npm run build` con el entorno local. Las pruebas de navegador de la suite E2E requieren un entorno de pruebas independiente.
- Prepara el contenido completo de `dist/` o el diferencial validado, verifica sus huellas y comprueba la compatibilidad con el API. Publica un HTML y assets de la misma versión. Verifica inicio de sesión, navegación, Dashboard y descarga de un reporte autorizado.
- Conserva la publicación previa y restaura la versión coordinada si falla la actualización. Valida que el HTML anterior apunte a sus assets y que el frontend se comunique con el backend esperado.

Manual de usuario: pendiente de elaboración.
