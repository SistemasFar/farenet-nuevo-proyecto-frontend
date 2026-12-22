# FAREGAS

**Sistema de Gestión Operativa, Comercial y Facturación**

Desarrollado para la gestión de operaciones de FAREGAS.

> **Este repositorio es para FAREGAS.** Contiene el frontend de FAREGAS. Aunque su nombre dice "farenet", no es el sistema FARENET ni FARECOM.

| | |
|---|---|
| Sistema | FAREGAS |
| Parte | Frontend |
| Rama actual | `test_final` |
| Última actualización | 22 de diciembre de 2026 |
| La otra parte | [Backend de FAREGAS](https://github.com/SistemasFar/farenet-nuevo-proyecto-backend/tree/test_final) |
| Documentación | [Leer en GitHub](https://github.com/SistemasFar/farenet-nuevo-proyecto-backend/blob/test_final/DOCUMENTACION%20FAREGAS/fuente/README.md) |

## Frontend

Aplicación React, TypeScript y Vite para certificados, facturación electrónica, clientes, inventario, pagos, descuentos, usuarios, permisos, auditoría y reportes. El Dashboard ofrece Resumen Ejecutivo con gráficos de composición de ventas, sedes y emisores, y Detalle Operativo con tablas visibles.

- `src/modules/faregas/views/` contiene pantallas y componentes.
- `src/modules/faregas/services/` reúne clientes y contratos para la API REST.
- `src/modules/faregas/utils/` contiene utilidades de fechas, cálculos de presentación y exportaciones.
- `src/App.tsx` coordina rutas y contexto de sesión. El backend verifica JWT, vigencia de sesión y autorización. La navegación refleja permisos y sede.

## Desarrollo y pruebas

~~~sh
npm ci
npm run dev
npm run build
npx vitest run
~~~

Copia `.env.example` a `.env` para configurar el entorno de desarrollo. Con `VITE_API_URL=/api`, el proxy de Vite apunta al backend local en el puerto 3000. Si utilizas otro puerto, configura la URL correspondiente. Usa datos sintéticos. Vite publica las variables con prefijo `VITE_` en el cliente. Mantén fuera de ellas las contraseñas y los secretos. El build produce `dist/`.

La [guía técnica](docs/FAREGAS_TECNICO.md) incluye sesión, módulos, variables públicas, conciliación y publicación.

Manual de usuario: pendiente de elaboración.
