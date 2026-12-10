# Auditoría técnica — Lavadero Detailing

**Fecha de revisión:** 9 de diciembre de 2026  
**Alcance de la auditoría inicial:** inspección estática del repositorio local. No se consultó Supabase, no se leyeron archivos `.env`, no se ejecutaron migraciones, no se instalaron dependencias y no se modificó código en esa revisión.
**Validación ejecutada:** `npm run lint` (correcto); `npm ls --depth=0` (dependencias instaladas y resolubles). No se ejecutó build porque escribe artefactos en `dist`; no se encontraron archivos de pruebas automatizadas.

> Las referencias de línea son aproximadas y corresponden al estado inspeccionado. Los estados de Supabase descritos como existentes (19 tablas con RLS, políticas, triggers y bucket privado) se toman del contexto proporcionado; no se verificaron remotamente.

> **Actualización:** las secciones siguientes describen la línea base de aquella auditoría. El estado actual de Clientes/Vehículos, pruebas y fotografías se documenta en la sección 19.

## 1. Resumen ejecutivo

El proyecto tiene una interfaz React/Vite relativamente completa para la operación de un lavadero, una capa local extensa de reglas de negocio y una integración real de **Supabase Auth** para iniciar sesión, confirmar correo, registrar cuenta y consultar perfiles/membresías. También hay selección de negocio y roles derivados de membresías activas.

La integración no alcanza aún al núcleo funcional: clientes, vehículos, catálogo, inventario, órdenes, caja, reportes, agenda, configuración y fotografías siguen en un almacén global de demostración en `localStorage` e `IndexedDB`. No hay llamadas PostgREST para esas entidades ni cargas al Storage de Supabase. El almacén usa un único ID de negocio demo y no es una capa multitenant conectada a la sesión.

Además, el enrutador muestra explícitamente un estado de “autenticación conectada” cuando el usuario está autenticado y no renderiza el `Outlet` de las páginas privadas. Por tanto, en el flujo actual los módulos de operación no quedan accesibles después de validar la membresía. Esto parece una barrera intencional mientras se migra el almacén, pero confirma que la aplicación aún no es una operación SaaS de extremo a extremo.

**Conclusión:** preservar la interfaz y reglas ya implementadas, sustituir el repositorio local por adaptadores Supabase tenant-scoped y habilitar las rutas sólo cuando cada flujo esté respaldado por RLS y operaciones seguras del servidor. No hay evidencia que justifique reconstruir el proyecto desde cero.

### Conteo de módulos

Contando los 10 módulos del alcance funcional y los tres presentes en la aplicación (Agenda, Inventario y Empleados): **0 completos, 13 parciales y 0 ausentes** como áreas de producto. “Parcial” significa que existe pantalla y/o lógica local, pero no está terminado como flujo de producción conectado a Supabase. Algunas subfunciones sí están pendientes o no implementadas, como apertura/cierre de caja, recuperación de contraseña y carga de logo.

## 2. Stack tecnológico detectado

| Área | Detectado en el repositorio |
|---|---|
| UI | React; el manifiesto declara `^19.2.8` y el árbol instalado reporta React/React DOM `19.3.0`. JavaScript con JSX; no hay TypeScript. |
| Bundler | Vite; manifiesto `^8.3.0`, instalado `8.3.1`; plugin de React. |
| Rutas | `react-router-dom` 7.18.4 declarado. |
| Estilos | Tailwind CSS 4.3.3 con `@tailwindcss/vite`; importación `@import "tailwindcss"` y tokens en CSS. No hay `tailwind.config.*`. |
| Iconos | `lucide-react` 1.52.0. |
| React Compiler | `babel-plugin-react-compiler` y `reactCompilerPreset()` dentro del plugin Babel de Vite. |
| Backend SDK | `@supabase/supabase-js` 2.118.0. |
| Calidad | ESLint 10 con reglas recomendadas y plugins de React Hooks/Refresh. No se declara suite de pruebas, formatter, `engines` de Node ni versión de Node. |
| Persistencia actual | `localStorage` para datos de operación y sesión; `IndexedDB` para archivos fotográficos locales. |

`package.json` define `dev`, `build`, `lint` y `preview`. No define `test`. El lint completó sin errores. `npm ls --depth=0` no mostró dependencias faltantes; esto no es una auditoría de vulnerabilidades ni confirma que las versiones sean las últimas.

## 3. Arquitectura actual

Arquitectura de frontend organizada por capas y pantallas, con separación parcial por features:

1. `src/main.jsx` monta `src/app/App.jsx`.
2. `src/app/App.jsx` configura `BrowserRouter`, `AuthProvider` y `BusinessDataProvider`.
3. `src/app/AppRouter.jsx` configura rutas y una puerta de acceso basada en Auth.
4. `src/features/auth/` contiene el contexto Supabase, lectura de perfiles/membresías, selección de negocio y autorización de pantalla.
5. `src/hooks/BusinessDataProvider.jsx` publica operaciones y estado a través de contexto.
6. `src/services/businessService.js` concentra datos de demo, persistencia local, validaciones y lógica de clientes, vehículos, agenda, órdenes, inventario, caja, consulta pública y métricas.
7. `src/pages/` implementa los módulos; `src/components/` contiene UI compartida y navegación.
8. `src/lib/` contiene utilidades de formato/búsqueda, el cliente Supabase y utilidades de consulta pública.

El diseño resultante es **presentación → contexto/provider → servicio monolítico local**, con un camino separado de Auth contra Supabase. No hay repositorios por entidad, DTO/adaptadores de PostgREST ni operaciones de dominio transaccionales en servidor.

### Árbol observado

```text
src/
  app/                 App.jsx, AppRouter.jsx, routes.js
  assets/              hero.png, react.svg, vite.svg
  components/
    layout/            Header, MobileNavigation, NavigationItem, Sidebar
    photos/            PhotoGallery
    shared/            MetricCard, Modal, StatusBadge
    ui/                Button, SelectField, TextField
  features/auth/       AuthContext, accessControl, authConstants,
                       authContext, authService, useAuth
  hooks/               BusinessDataProvider, businessDataContext, useBusinessData
  layouts/             AuthLayout, DashboardLayout, PublicLayout
  lib/                 formatters, search, supabase, vehicleConsultation
  pages/               Agenda, Cash, Clients, Dashboard, Employees,
                       Inventory, Login, Orders, PublicVehicle, Register,
                       Reports, Services, Settings
  services/            businessService, photoStorage
  theme/               colors, radius, shadows, spacing, typography
  App.css, App.jsx     plantilla inicial Vite no usada por main.jsx
  index.css, main.jsx
supabase/
  seed.sql
  migrations/          20261026120000_create_clients_and_vehicles.sql
  functions/           sin archivos observados
```

Configuración raíz: `package.json`, `package-lock.json`, `vite.config.js`, `eslint.config.js`, `index.html`, `README.md`, `PROYECTO_ARQUITECTURA_Y_DISENO.md`. Hay un `.env.local` en el directorio, pero **no se abrió ni se inspeccionó su contenido**; `.gitignore` ignora `*.local`.

### Dependencias y mantenibilidad

- Los módulos llaman al provider; éste delega casi todas las operaciones al servicio único de 880+ líneas. La persistencia, validación, reglas y formato de datos están acoplados entre sí.
- Se repiten patrones de formularios, estado de feedback y tratamiento de errores en varias páginas; no se observó duplicación equivalente en la infraestructura compartida básica (botones, inputs, modales, métricas).
- `src/App.jsx`/`src/App.css` son la pantalla de ejemplo Vite y no se importan desde el punto de entrada actual. También existen `src/theme/*.js` sin referencias de importación observadas. Son residuos aparentes, no se eliminaron.
- `deleteClient`, `deleteVehicle`, `authenticateUser`, `validateStoredSession`, `businessId` y `employeeIdByEmail` sólo aparecen definidos o en usos internos del servicio/legacy; no se encontró uso funcional de varias de esas exportaciones. `deleteClient` y `deleteVehicle` no están expuestos desde la UI.
- El nombre `src/hooks/` aloja también providers y contextos; no es un problema funcional, pero la responsabilidad no se limita a hooks.
- `index.html` tiene `lang="en"` y título genérico pese a que la aplicación está en español.
- El lint pasa, lo que descarta errores detectados por ESLint; no sustituye una compilación ni verifica todos los imports en ejecución. No se encontró un import roto concluyente en la inspección estática.

## 4. Estado de módulos funcionales

| Módulo | Estado | Implementado en local | Falta para estar completo |
|---|---|---|---|
| Autenticación | Parcial | Supabase Auth, signup, confirmación, login/logout, perfil/membresías/rol y registro de negocio vía Edge Function. | El flujo privado no abre los módulos; falta recuperación de contraseña, alta/invitación de empleados en Auth, comprobar la función remota y pruebas de políticas reales. |
| Dashboard | Parcial | Métricas locales, actividad y filtros visuales para empleado. | No consulta datos Supabase y queda bloqueado por la puerta privada. |
| Clientes | Parcial | Alta, búsqueda, detalle, edición/desactivación administrativa, historial y alta de vehículos. | Sólo local; no hay botón de eliminación. Sin capa tenant/DB. |
| Vehículos | Parcial | Alta, búsqueda por placa, asociación a cliente, edición administrativa y fotos locales. | No hay eliminación visible, Storage no conectado; sin endpoint PostgREST. |
| Servicios | Parcial | Catálogo, categorías, precios, duración, activación y recetas locales. | Sin `service_categories`/`services`/recetas conectados; categorías del UI están codificadas. |
| Órdenes | Parcial | Crear, asignar empleado, estados, edición limitada, cancelación, pagos declarados/confirmados, snapshot de receta y descuento local de stock. | No transaccional ni persistente en servidor; historial de estados y atomicidad dependen de memoria/localStorage; restricciones editables por cliente. |
| Caja | Parcial | Pagos confirmados + movimientos manuales, filtros por fecha, método y cálculos; el alta manual requiere admin en el servicio/UI. | No hay apertura/cierre ni caja por turno; sin `cash_registers`/`cash_movements` ni persistencia en DB. |
| Reportes | Parcial | Cálculos locales por periodo, ingresos/egresos, servicios/empleados/clientes. | Sin fuente de datos remota; validación de consistencia financiera no independiente del mismo almacén local. |
| Configuración | Parcial | Nombre, contacto, redes, dirección, horario y descripción local. | Sin `business_settings`; logo sólo es una representación fija y no se puede cargar/guardar. |
| Consulta pública | Parcial | Vista pública placa+código, normalización, estado y DTO de respuesta reducido. | No solicita negocio, no consulta backend, datos de un negocio demo local, sin rate limit. |
| Agenda | Parcial | Citas separadas de órdenes, asignación, solapamiento por empleado y transiciones locales. | Sólo admin crea/edita; sin persistencia remota ni enlace efectivo con orden. |
| Inventario | Parcial | Insumos, mínimos, entradas, movimientos y consumo desde recetas; entrada manual administrativa. | Persistencia local, falta transacción/idempotencia server-side y conciliación con Caja. |
| Empleados | Parcial | Directorio, activación, roles de empleado y hash temporal local. | No crea/invita usuarios Supabase ni membresías; credenciales persistidas en almacenamiento del navegador. |

No se presume que botones equivalgan a backend: las operaciones enumeradas arriba se implementan sobre el objeto local `data`, salvo Auth y la invocación declarada de `create-business`.

## 5. Autenticación, sesión y roles

### Flujo real

- `src/lib/supabase.js` crea el cliente si existen `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Se verificó el mecanismo por código, no que las variables estén configuradas.
- `AuthContext.jsx` usa `signInWithPassword`, `signUp`, `getSession`, `getUser`, `onAuthStateChange` y `signOut`. Signup solicita confirmación de correo.
- Tras autenticarse, `readVerifiedAccess()` consulta `profiles`, `business_memberships` y `businesses`; acepta sólo membresías activas con rol `ADMIN`/`EMPLOYEE` y negocio activo.
- El rol se traduce a `admin`/`employee` desde la fila de membresía; el principal incluye business ID, ID de membresía y, para empleado, `employeeId`.
- El cliente Supabase persiste la sesión en almacenamiento del browser con renovación automática y detección del callback de Auth. El “recordarme” pretende escoger `localStorage` o `sessionStorage`.
- El registro de negocio llama `client.functions.invoke('create-business')`. No hay implementación local visible en `supabase/functions`; puede existir remotamente, pero no es posible auditarla desde este repositorio.

### Protección efectiva

- `PrivateRoute` exige `authUser`; rutas de Inventario, Caja, Reportes, Empleados y Configuración quedan en una rama `isAdmin` en `AppRouter.jsx`.
- `BusinessAccessGate` maneja estados de perfil/membresía y selección de negocio. Pero en estado `ready` devuelve una pantalla de estado y **no devuelve `<Outlet />` ni un layout privado**. Por tanto, ninguna ruta operacional privada se renderiza después del login validado.
- En las pantallas, existen checks UI y además guardas locales en `businessService.js` (`requireAdmin`, `requireRole`, `requireEmployee`). Esas guardas son código ejecutado en el navegador; **no son autorización de servidor ni sustituyen RLS**.
- La base de datos puede aplicar RLS según el contexto suministrado, pero las pantallas aún no envían sus operaciones a esas tablas.

### Legacy y riesgos

- `features/auth/authService.js` conserva una autenticación demo local (PBKDF2) que no forma parte del login activo. `EmployeesPage` sí reutiliza `hashEmployeePassword`, guardando hash/salt en el JSON de `localStorage`; no crea identidad Auth ni membresía.
- `accessControl.js` conserva IDs/identidades demo hardcodeados. Evitar mantener en producción dos modelos de principal que puedan confundirse.
- El adaptador de sesión lee `localStorage` antes de `sessionStorage`. `setRememberSession(false)` no elimina una sesión persistida previa; si ya hay una entrada local, el adaptador puede volver a seleccionarla. Esto puede hacer que “no recordar” no se cumpla en navegadores con sesión persistente anterior.
- No se encontró flujo de recuperación/cambio por correo; el botón de recuperación informa que no está habilitada.

## 6. Persistencia e integración Supabase

### Lo que sí está conectado

`@supabase/supabase-js` está declarado e instalado. `src/lib/supabase.js` crea un cliente con URL/clave pública desde variables Vite. En el código, las únicas consultas PostgREST encontradas son a `profiles`, `business_memberships` y `businesses`; hay Auth real y una invocación de Edge Function para el alta del negocio.

### Lo que sigue local

- `businessService.js` define datos demo y `BUSINESS_ID = business-demo-01`; carga y guarda el agregado completo bajo una sola clave de `localStorage`.
- `BusinessDataProvider` inicializa desde ese servicio, modifica en memoria y persiste el JSON al cambiar el estado.
- Fotografías aceptadas JPEG/PNG/WEBP (máx. 10 MB) se guardan en IndexedDB local. No hay llamadas a `supabase.storage`, URLs firmadas ni integración con el bucket privado informado.
- No se encontraron llamadas a `fetch`, `.rpc()` o a tablas operativas `clients`, `vehicles`, `services`, `orders`, `payments`, etc. vía Supabase.
- No hay repositorios Supabase por módulo ni mapeadores de columnas. La interfaz emplea nombres mixtos camelCase/snake_case, IDs prefijados locales y estados propios.
- Los datos demo están embebidos en `createInitialBusinessData`; no se importan desde JSON externo. La búsqueda encontró serialización JSON para el almacén, y no IndexedDB para la data estructurada.

### Variables y dependencias

El código requiere dos nombres de variables Vite, pero no se verificó su presencia/valor. `.env.local` existe en raíz, está ignorado por `*.local` y no se leyó. No se ejecutó auditoría online de vulnerabilidades, por lo que el estado de CVE/latest queda **no verificado**; no debe inferirse “sin vulnerabilidades” a partir de `npm ls`.

## 7. Matriz de reglas de negocio

| Regla | Estado | Evidencia y observación |
|---|---|---|
| Cada negocio debe tener sus propios datos | **NO CUMPLE** en la operación actual | `businessService.js:7, 120-180, 236` usa un `BUSINESS_ID` único y una clave local compartida. Auth conoce business IDs reales, pero `BusinessDataProvider.jsx:8-17` carga el agregado demo sin seleccionar/consultar el negocio autenticado. |
| Cada vehículo pertenece a un único cliente | **CUMPLE PARCIALMENTE** | `businessService.js:362-389, 423-435` exige un `clientId` y valida relación al guardar; la migración local `supabase/migrations/20261026120000_create_clients_and_vehicles.sql:19-41` define FK compuesta `(business_id, client_id)`. La UI/provider no usa aún esa FK porque no llama a DB. |
| Placas normalizadas para búsqueda | **CUMPLE PARCIALMENTE** | `lib/search.js:10-12`, `businessService.js:376-384` normalizan comparación y duplicados; la migración define `normalized_plate` generado y unique por negocio (`...sql:24-41`). La normalización persistida no está conectada a un repo frontend. |
| Empleado puede crear órdenes y autoasignarse | **CUMPLE PARCIALMENTE** | `pages/Orders/index.jsx:20-24, 166-180` asigna `user.employeeId`; `businessService.js:580-603` valida que coincide con el actor. No es una identidad/membresía Supabase creada por el módulo Empleados; orden local solamente. |
| Orden guardada no debe permitir cambios libres de originales | **CUMPLE PARCIALMENTE** | `businessService.js:606-625` limita campos a admin y bloquea terminadas/canceladas o servicio con inventario consumido. Aun así permite alterar cliente, vehículo, servicio, empleado, precio y notas en órdenes abiertas; no hay audit log remoto. |
| Inventario se descuenta una sola vez por orden | **CUMPLE PARCIALMENTE** | `businessService.js:636-668` descuenta sólo al completar si `inventoryConsumedAt` está vacío y la transición no permite completar de nuevo. Estado local no asegura atomicidad entre pestañas/usuarios ni deduplicación en servidor. |
| Receta conserva fotografía de insumos al crear orden | **CUMPLE PARCIALMENTE** | `businessService.js:580-603` copia `service.recipe` en `recipeSnapshot`; `606-625` puede cambiar snapshot si se cambia el servicio antes del consumo. Snapshot sólo reside en localStorage y no es inmutable/auditable en DB. |
| Agenda separada de órdenes | **CUMPLE** en la separación del modelo actual | `businessService.js:534-576` usa `appointments` y flujos propios; creación de cita guarda `orderId: null`. No se crea una orden automáticamente al completar cita. La persistencia sigue siendo local. |
| Movimientos manuales de caja exclusivos de admin | **CUMPLE PARCIALMENTE** | La UI y `businessService.js:875-890` requieren admin. El control es frontend/local; falta que RLS o RPC del servidor impida escrituras de empleado. |
| Clientes sin cuenta de acceso | **CUMPLE** en el frontend inspeccionado | No hay ruta, modelo ni flujo de Auth de cliente; los únicos roles reconocidos son ADMIN/EMPLOYEE (`features/auth/AuthContext.jsx:16-17`). |
| Consulta pública requiere negocio, placa y código de 4 dígitos | **NO CUMPLE** | `pages/PublicVehicle/index.jsx:9-18` solicita placa y código; `businessService.js:825-846` aplica código de 4 dígitos contra el único `businessId` demo. No solicita/identifica negocio público. |
| Respuesta pública no expone IDs, códigos privados ni pagos | **CUMPLE PARCIALMENTE** | `businessService.js:825-860` devuelve placa/datos descriptivos y estado/servicio/fecha, no IDs ni pagos; el código no se devuelve. Pero el resultado se calcula leyendo el JSON completo local, sin endpoint público aislado ni controles de abuso. |

## 8. Auditoría funcional detallada por módulo

### Clientes y vehículos

- Clientes: crear (incluyendo varios vehículos iniciales), consultar, buscar por texto/teléfono, ver relaciones e historial y editar/desactivar sólo para admin están implementados en `pages/Clients/index.jsx` y `businessService.js:391-422`.
- Eliminación lógica de cliente vía `deleteClient()` impide borrar si existen vehículos/órdenes (`businessService.js:417-421`), pero no está ofrecida por la página. No existe eliminación permanente desde UI.
- Vehículos: crear y asociar a cliente, buscar por placa, editar para admin y ver/guardar fotos sí están implementados localmente. La validación normaliza placa y evita duplicados por negocio demo.
- No existe botón de eliminación de vehículo aunque el servicio `deleteVehicle()` lo expone al provider. La validación básica de placa es longitud obligatoria/máxima, normalización y duplicidad; no hay validación de formato por país.
- Fotografías se relacionan localmente con vehículo/orden y etapa; sirven sólo en el navegador/dispositivo, no en el bucket privado.

### Servicios e inventario

- Categorías predefinidas, precio, duración, activación y receta local. `saveService()` valida cantidades, activos y duplicados; no hay CRUD conectado a `service_categories`/`services`/`service_recipes`.
- Insumos con unidad, mínimo, stock, entradas y movimientos locales. Los precios/costos existen como datos locales; el formulario actual de inventario no edita un costo en la pantalla observada pese a que el objeto lo soporta.
- No hay control de inventario concurrente en base de datos; compra registrada en Caja no produce stock y la propia UI explica que son operaciones separadas.

### Órdenes y consulta

- Alta valida relaciones activas, empleado asignado, precio, fecha y forma de pago; asigna número secuencial local, código aleatorio de 4 cifras, copia la receta y registra notas iniciales.
- Admin puede corregir campos permitidos en órdenes pendientes/en curso; employee puede iniciar/completar sus órdenes asignadas; cancelación es administrativa. Hay estados y fechas de inicio/fin, pero el historial es una actividad local truncada, no `order_status_history`.
- Consumo valida stock y conserva `inventoryConsumedAt`; pagos declarados se confirman por admin antes de reflejarse en Caja.
- El código público se asigna en frontend y se verifica leyendo la base local. Cuatro dígitos son espacio pequeño; no hay rate limit, bloqueo, registro de intentos ni endpoint serverless de consulta.
- No hay garantía de que un código sea globalmente seguro bajo concurrencia multiusuario. Puede regenerarse tras cancelación/reinicio o entrar en conflicto entre dispositivos porque no se reserva en DB.

### Caja, reportes y configuración

- Caja calcula ingresos de pagos confirmados y movimientos manuales, filtra períodos y separa efectivo/transferencia. No hay apertura/cierre, conciliación de caja física, ni asociación de movimientos a caja/turno.
- Reportes son cálculos en memoria sobre pagos/manuales/órdenes. Los filtros y sumatorias comparten fuentes locales; no se verifican contra agregados SQL. Los ingresos por órdenes se basan en pagos confirmados.
- Configuración guarda nombre, dirección, teléfono, WhatsApp, correo, redes, horario y descripción en la estructura local de negocio. No se conectan `business_settings`; el logo es fijo/de sistema y no existe selector de archivo.

## 9. Interfaz y experiencia de usuario

### Aciertos observados

- Layout responsive con breakpoints Tailwind (`sm`, `md`, `lg`, `xl`), sidebar escritorio y navegación inferior/móvil.
- Formularios usan labels, tipos de input, restricciones HTML (`required`, `maxLength`, rangos) y componentes compartidos `TextField`, `SelectField`, `Button`.
- Hay estados vacíos, feedback de operación, confirmaciones para cancelar orden/cita y algunos indicadores de progreso.
- Los cambios de estados críticos comunican que el pago se confirma por administración y que los insumos se descuentan al completar.
- Colores/tipografía centralizados en `index.css`; los componentes usan estilos consistentes y no se observó renderizado de HTML arbitrario.

### Hallazgos UX/accesibilidad

| Nivel | Archivo/componente | Problema y consecuencia | Recomendación |
|---|---|---|---|
| ALTO | `src/app/AppRouter.jsx:33-106`, `BusinessAccessGate` | El usuario con acceso válido ve sólo estado de autenticación; no llega al dashboard ni a los módulos. | Mantener el bloqueo hasta migrar datos, luego reemplazar por layout privado y `<Outlet />` detrás de verificación explícita. |
| MEDIO | `src/components/shared/Modal.jsx:4-20` | Modal permite Escape/click exterior y tiene roles/label, pero no gestión de foco, foco inicial, trampa de tabulación ni restauración al cerrar. | Añadir patrón de diálogo accesible y probar teclado/lector de pantalla al trabajar el componente. |
| MEDIO | `src/index.css:1` y `index.html:2,7` | Idioma declarado inglés y título genérico, aunque contenido está en español. | Alinear idioma y metadatos con localización antes de publicar. |
| BAJO | `src/pages/Settings/index.jsx:58-72` | Se muestra un logo fijo, no una carga editable; UI puede interpretarse como configuración de logo que no existe. | Etiquetar claramente como identidad fija o conectar el ajuste al bucket/settings cuando se implemente. |
| BAJO | Páginas operacionales | Formularios locales son síncronos y no muestran estados de carga de red; al migrar a PostgREST algunas interacciones necesitan carga/reintento. | Incorporar estados asincrónicos y errores por operación, sin ocultar fallos. |

La evaluación responsive se basó en clases y estructura; no se hizo validación visual en navegador ni prueba con dispositivos. No se observó un diseño responsive dedicado para tablas porque varias listas usan layouts tipo tarjetas/listas, lo cual es razonable en móvil.

## 10. Auditoría de seguridad

### Riesgos verificables

| Nivel | Archivo/componente | Problema | Consecuencia | Recomendación |
|---|---|---|---|---|
| CRÍTICO | `src/services/businessService.js:7,182-240`; `src/hooks/BusinessDataProvider.jsx:8-17` | Datos de clientes, teléfonos, direcciones, órdenes, finanzas y empleados quedan en localStorage bajo un mismo key; ID de negocio es demo fijo. | Datos visibles/modificables desde DevTools y compartidos entre sesiones del mismo browser; no hay aislamiento real, respaldo ni RLS en esas operaciones. | Migrar a PostgREST con filtros por negocio y confiar el límite de tenant a RLS; dejar cache local sólo si se diseña y protege explícitamente. |
| CRÍTICO | `src/app/AppRouter.jsx:33-106` | La ruta de operación no se abre y el flujo real queda incompleto. | Bloquea el uso del producto; si se retira el gate sin migrar, las operaciones fallarán por el negocio demo y seguirán siendo locales. | No habilitar módulos hasta validar el nuevo repositorio/RLS por rol y tenant. |
| ALTO | `src/hooks/BusinessDataProvider.jsx:8-17`; `src/services/businessService.js:7,391-465,580-603` | El negocio autenticado no selecciona el almacén; alta/actualización asigna `BUSINESS_ID` constante. | Una adaptación superficial puede asociar datos del usuario a tenant equivocado o rechazar el usuario por ID incompatible. | Inyectar business scope desde Auth, mapear IDs UUID y no aceptar business ID arbitrario sin política de servidor. |
| ALTO | `src/pages/Employees/index.jsx:8-29`; `src/features/auth/authService.js:34-96` | Empleados se crean en directorio local con hashes y no como usuarios Auth/membresías; el login activo es Supabase. | Empleado creado en la pantalla no tiene por ello credenciales válidas de acceso SaaS. Los hashes locales son manipulables y no equivalen a almacenamiento seguro. | Crear/invitar empleados mediante flujo server-side (Edge Function/Admin API protegida) y persistir membresía/rol; nunca usar la service-role key en el browser. |
| ALTO | `src/pages/PublicVehicle/index.jsx:9-18`; `src/services/businessService.js:825-860` | Consulta pública lee la estructura completa local y no requiere negocio; código de 4 dígitos sin limitación de intentos. | No funciona como consulta multitenant y no resiste fuerza bruta si se traslada directamente a endpoint público. | Endpoint/RPC con negocio identificable, verificación constante, respuesta allowlist, rate limiting, auditoría de intentos y diseño anti-enumeración. |
| ALTO | `src/services/businessService.js:636-697` | Cambios de estado, descuento de receta y confirmación de pago son mutaciones locales separadas, no transacciones de DB. | Concurrencia, doble acción o manipulación de cliente puede desincronizar stock, estado y pagos. | RPC/Edge Function transaccional con idempotencia, constraints y `order_status_history`/`inventory_movements`/`payments`. |
| MEDIO | `src/lib/supabase.js:20-49` | El adaptador busca primero localStorage aunque “recordarme” se desactive. | Una sesión anterior puede persistir más de lo que el usuario espera. | Al cambiar a `remember=false`, quitar almacenamiento persistente previo o determinar almacenamiento de forma inequívoca; probar login/logout/reinicio. |
| MEDIO | `src/features/auth/AuthContext.jsx:194-210, 269-305` | En algunos caminos se reduce detalle de errores o se ignoran fallos de refresh/limpieza; la UI puede no mostrar causa accionable. | Diagnóstico difícil y limpieza parcial de fotos/sesiones silenciosa. | Registrar errores de forma segura, distinguir errores recuperables y exponer estado de reintento sin incluir secretos. |
| MEDIO | `src/services/photoStorage.js:1-71` | Validación de tipo/extensión/tamaño es frontend y archivos permanecen en IndexedDB. | Tipo MIME puede falsificarse y no hay protección ni control de acceso del bucket privado en servidor. | Validar formato/tamaño al subir, políticas Storage tenant-scoped y URLs firmadas con expiración. |
| BAJO | `src/index.css:1`, `index.html:2` | Localización/documento no alineados. | Semántica de idioma incorrecta para tecnologías de asistencia y metadatos. | Declarar español y título apropiado. |

### Controles positivos

- Supabase Auth real en el flujo activo; el rol no se toma del formulario sino de membresía consultada.
- No se encontraron `dangerouslySetInnerHTML`, consultas SQL directas, `.rpc()` ni `fetch()` en el frontend. React escapa texto renderizado por defecto.
- Hay comprobaciones de roles en algunas páginas y servicio local, validación nativa/negocio y lectura de perfiles/membresías con errores.
- El archivo SQL local de clientes/vehículos habilita RLS y define políticas por rol, restricciones compuestas de tenant y grants por columnas. Esto sólo demuestra el contenido de ese archivo local, no la configuración remota completa de las 19 tablas informadas.
- No se leyeron ni reprodujeron valores de `.env.local`, credenciales o tokens.

### Dependencias vulnerables

No se ejecutó `npm audit` ni se contactó un registro de paquetes. Los paquetes instalados coinciden con la resolución local mostrada por `npm ls`, pero **no se puede confirmar ausencia de vulnerabilidades o desactualización** sin una fuente de advisories/versiones.

## 11. Compatibilidad con la base Supabase existente

Según el contexto, la base ya tiene `businesses`, `profiles`, `business_memberships`, `clients`, `vehicles`, `service_categories`, `services`, `inventory_items`, `service_recipes`, `orders`, `order_items`, `order_status_history`, `appointments`, `cash_registers`, `cash_movements`, `payments`, `business_settings`, `inventory_movements` y `audit_logs`; RLS está habilitado en las 19 tablas y hay almacenamiento privado para fotos.

### Adaptaciones necesarias

1. **Mapa de datos/DTO:** traducir nombres UI camelCase a columnas SQL snake_case; mapear nulos a cadenas vacías sólo donde corresponda. El SQL local de clientes/vehículos ya documenta esta convención.
2. **Identificadores:** sustituir IDs demo `client-001` y UUID-like locales por UUID devueltos por PostgreSQL. No calcular números de orden, IDs ni negocio en cliente.
3. **Tenant scope:** derivar `business_id` desde membresía activa; filtrar consultas por tenant por claridad, pero depender de RLS para enforcement. Nunca trasladar el `BUSINESS_ID` demo.
4. **Roles:** respetar los roles de membresía `ADMIN`/`EMPLOYEE` que AuthContext ya mapea; alinear enums/capitalización en la frontera API.
5. **Entidades relacionadas:** hacer que el cliente API resuelva la relación cliente-vehículo, categoría-servicio-receta, orden-items/pagos/historial y que maneje constraints/FK del schema.
6. **Operaciones atómicas:** usar función SQL/RPC o Edge Function autenticada para completar orden, registrar snapshot, descontar inventario una vez, registrar movimiento y guardar historial dentro de una transacción. Confirmación de pago también necesita idempotencia.
7. **Fotos:** reemplazar IndexedDB por subida al bucket privado con path tenant/vehicle/order, validar tipo/tamaño en servidor, almacenar metadata y usar URL firmada sólo tras autorizar.
8. **Consulta pública:** mecanismo público específico con business slug/identificador, placa normalizada y código; limitar columnas expuestas, intentos y respuesta. No abrir RLS general de tablas a `anon`.
9. **Caja/reportes:** conectar `cash_registers`, `cash_movements`, `payments` y agregaciones confiables; definir la semántica real de abrir/cerrar caja y fechas de contabilización.
10. **Edge Functions:** inspeccionar/crear el código fuente desplegable de `create-business` y cualquier función adicional; el frontend no permite comprobar sus autorizaciones, idempotencia o validación.

El único SQL de migración local observado implementa `clients`/`vehicles`, FK compuesta de vehículo a cliente del mismo negocio, placa normalizada única, triggers `updated_at`, políticas y grants. El resto de tablas/contexto proviene de la base informada por el usuario; no se ejecutó ni validó contra el proyecto remoto.

## 12. Problemas críticos

### C1 — No se habilita el espacio de trabajo tras autenticar

- **Nivel:** CRÍTICO (bloqueo de producción).
- **Archivo:** `src/app/AppRouter.jsx`, `BusinessAccessGate` aprox. líneas 33-106.
- **Problema:** para `status === 'ready'` renderiza un `AuthStatus` informativo, no el `Outlet` que contiene las páginas privadas.
- **Consecuencia:** la autenticación puede funcionar, pero no hay acceso a operación/dashboard en el flujo actual.
- **Recomendación:** habilitar el layout privado sólo después de conectar y verificar los módulos con datos del negocio seleccionado y RLS.

### C2 — Los datos operativos no son multitenant ni persistentes en el servidor

- **Nivel:** CRÍTICO (aislamiento y continuidad de datos).
- **Archivos:** `src/services/businessService.js:7,182-240`; `src/hooks/BusinessDataProvider.jsx:8-17`.
- **Problema:** estado único local, negocio demo fijo, sin API operacional.
- **Consecuencia:** no hay aislamiento entre negocios ni usuarios/dispositivos, no hay persistencia central confiable y la sesión real puede no coincidir con `business_id` local.
- **Recomendación:** implementar capa de repositorios Supabase y políticas RLS como frontera; eliminar el uso productivo del agregado demo sólo al completar migración y pruebas.

## 13. Problemas importantes e inventario de hallazgos

| ID | Nivel | Archivo(s)/función | Hallazgo, consecuencia y recomendación |
|---|---|---|---|
| I1 | ALTO | `src/features/auth/AuthContext.jsx:269-305`; `supabase/functions/` | Alta de negocio depende de `create-business`, cuya implementación no aparece localmente. No puede auditarse autorización/idempotencia; inspeccionar fuente y despliegue. |
| I2 | ALTO | `src/pages/Employees/index.jsx`; `src/features/auth/authService.js` | Empleados se crean sólo localmente y su hash se guarda en el objeto del negocio; no se crean cuentas Auth. Conectar con invitación/membresía backend y retirar camino demo. |
| I3 | ALTO | `src/services/businessService.js:636-697` | Consumo de stock y pagos son mutaciones del browser; riesgo de duplicidad/inconsistencia multiusuario. Hacer atómico/idempotente en PostgreSQL. |
| I4 | ALTO | `src/pages/PublicVehicle/index.jsx`; `src/services/businessService.js:825-860` | Consulta no identifica negocio y usa código de cuatro dígitos sin rate limiting. Endpoint público separado y limitado. |
| I5 | ALTO | `src/pages/Orders/index.jsx`; `src/services/photoStorage.js` | Fotos locales, aunque el sistema informado tiene bucket privado; no sobreviven a cambio de dispositivo y no heredan seguridad RLS/Storage. Integrar bucket. |
| I6 | MEDIO | `src/services/businessService.js:606-625`; `pages/Clients/index.jsx` | Orden pendiente/en curso puede cambiar campos de origen y cliente/vehículo/servicio antes del consumo; no existe audit log de cambios. Definir campos inmutables/corrección trazable y usar `audit_logs`. |
| I7 | MEDIO | `src/pages/Clients/index.jsx`; `src/hooks/BusinessDataProvider.jsx` | No hay acción UI de borrar cliente/vehículo; servicio exporta funciones pero UI no las ofrece. Confirmar retención/soft-delete prevista y mantener restricciones referenciales. |
| I8 | MEDIO | `src/pages/Cash/index.jsx`; `src/services/businessService.js:875-890` | Caja no implementa apertura/cierre ni vínculo a `cash_registers`; su control admin es sólo cliente. Definir flujo y aplicar enforcement en servidor/RLS. |
| I9 | MEDIO | `src/features/auth/AuthContext.jsx`; `src/features/auth/authService.js`; `src/features/auth/accessControl.js` | Dos caminos auth/roles, uno Supabase y uno legado/demo; riesgo de regresión o confusión de acceso. Aislar/eliminar el legacy sólo durante una transición probada. |
| I10 | MEDIO | `src/lib/supabase.js:20-49` | “Recordarme” puede preferir almacenamiento local existente aunque se seleccione sesión temporal. Corregir semántica y probar persistencia con diferentes navegadores. |
| I11 | MEDIO | `src/services/businessService.js:499-576`; `src/pages/Agenda/index.jsx` | Citas se validan por empleado/horario, pero no se valida contra horarios de negocio; `orderId` permanece null y cita y orden no se sincronizan. Definir y probar reglas de agenda sin mezclar entidades. |
| I12 | MEDIO | `src/components/shared/Modal.jsx:4-20` | Diálogo carece de manejo completo de foco y navegación accesible. Mejorar con foco inicial/trampa/restauración y probar teclado. |
| I13 | BAJO | `src/App.jsx`, `src/App.css`, `src/theme/*` | Plantilla Vite y tokens sin uso aparente. Mantener fuera del flujo y retirar sólo cuando se confirme que no se necesitan. |
| I14 | BAJO | `index.html` | `lang="en"` y título de plantilla. Ajustar idioma/metadatos. |
| I15 | MEDIO | `src/services/businessService.js` | Servicio de dominio monolítico mezcla migración local, validaciones, persistencia, reporting helper, fotos, cash y orden. Dificulta sustituir localStorage por Supabase sin regresiones. Extraer repositorios por dominio conservando interfaces y reglas probadas. |
| I16 | MEDIO | Raíz del proyecto | No hay pruebas unitarias/integración detectadas; lint no valida reglas ni RLS. Añadir pruebas focalizadas antes de migrar operaciones y habilitar rutas. |

## 14. Mejoras recomendadas

1. Mantener las páginas/componentes y extraer límites de persistencia; migrar primero las funciones llamadas por cada pantalla.
2. Documentar un contrato de datos por tabla, enums/status y relaciones basado en el esquema existente real; añadir mapeadores UUID/fecha/NULL.
3. Inyectar el tenant seleccionado en un contexto tipado por validaciones (el proyecto es JS) y evitar cualquier fallback a negocio demo en sesión real.
4. Separar lecturas/escrituras de repositorios; toda mutación crítica debe revisar errores PostgREST y devolver estado consistente.
5. Llevar validación y autorización críticas a RLS/constraints/RPC/Edge Function. La validación del navegador queda como UX.
6. Preservar el snapshot de servicio/receta/precio y trazabilidad de orden; para correcciones, mantener historial, no reescribir auditoría.
7. Usar almacenamiento privado para fotos; evitar almacenar el binario durable en IndexedDB.
8. Añadir pruebas de módulo y contratos API; evitar cambios masivos sin pruebas de regresión de la lógica local.
9. Corregir accesibilidad de modales, `lang`, errores de red, estados de carga y expiración/reintento de sesión.
10. Ejecutar revisión de advisories en pipeline/entorno autorizado antes de producción; esta auditoría no verificó CVE online.

## 15. Archivos que necesitan revisión/modificación para la integración

La lista identifica puntos de intervención futura, **no se modificó ninguno durante esta auditoría**:

### Base / acceso y tenant

- `src/app/AppRouter.jsx` — gate y rutas privadas (mantener bloqueo mientras no haya integración).
- `src/features/auth/AuthContext.jsx`, `src/features/auth/accessControl.js`, `src/features/auth/authService.js`, `src/features/auth/authConstants.js` — unificar contrato Supabase y retirar dependencia demo en fase segura.
- `src/lib/supabase.js` — configuración y persistencia de sesión.
- `src/hooks/BusinessDataProvider.jsx`, `src/hooks/businessDataContext.js`, `src/hooks/useBusinessData.js` — adaptar provider a carga por usuario/negocio y estados asíncronos.
- `src/services/businessService.js` — dividir responsabilidades y eliminar almacén demo del camino productivo.
- `supabase/functions/create-business` — fuente local faltante a localizar/añadir si ésta es la función desplegada.

### Dominios y UI a conservar

- `src/pages/Clients/index.jsx`, `src/pages/Orders/index.jsx`, `src/pages/Services/index.jsx`, `src/pages/Inventory/index.jsx`, `src/pages/Agenda/index.jsx`.
- `src/pages/Cash/index.jsx`, `src/pages/Reports/index.jsx`, `src/pages/Reports/reportFinancials.js`, `src/pages/Settings/index.jsx`, `src/pages/Employees/index.jsx`.
- `src/pages/PublicVehicle/index.jsx`, `src/lib/vehicleConsultation.js`, `src/lib/search.js`.
- `src/services/photoStorage.js`, `src/components/photos/PhotoGallery.jsx`.

### Configuración/calidad

- `index.html` — localización/metadatos.
- `src/components/shared/Modal.jsx` — foco accesible.
- `package.json` — sólo evaluar Node/CI/tests/auditoría de dependencia; sin necesidad de cambiar stack por esta revisión.
- `supabase/migrations/20261026120000_create_clients_and_vehicles.sql` — comparar con el esquema remoto antes de cualquier migración; no ejecutar a ciegas.

## 16. Plan de integración por fases

### Fase 0 — Congelar contrato y validar entorno

- Inventariar esquema remoto y políticas con responsables autorizados (fuera de esta auditoría).
- Obtener la implementación fuente de `create-business`; validar su contrato y permisos.
- Definir DTOs, enums, columnas y política de errores entre pantalla y repositorio.
- Mantener intactos datos demo y rutas protegidas hasta disponer de pruebas.

### Fase 1 — Repositorio y tenancy

- Crear clientes/repositories Supabase por dominio con IDs reales, `business_id` de membresía activa, filtros explícitos y errores visibles.
- Probar que ADMIN y EMPLOYEE no pueden leer/escribir otro tenant incluso manipulando requests; RLS debe ser la autoridad.
- Resolver carga/cambio/selección de negocio, limpiando caché en cambio de tenant y logout.

### Fase 2 — Clientes, vehículos y fotografías

- CRUD clientes/vehículos y búsqueda usando `normalized_plate`.
- Mapear NULL/fechas/UUID, validar FK compuesta y permisos.
- Subir fotos al bucket privado con políticas de ruta y metadatos; probar URLs firmadas y aislamiento.

### Fase 3 — Catálogo, recetas e inventario

- Conectar categorías/servicios/recetas/insumos; persistir stock/movimientos.
- Congelar precio y recipe snapshot por orden.
- Implementar movimiento de entrada y deducción por orden de forma atómica e idempotente.

### Fase 4 — Órdenes y flujo operativo

- Guardar orden, order items, historial y código de consulta en transacciones/funciones seguras.
- Aplicar asignación/self-assignment de empleado según rol de membresía.
- Mantener cierre de campos originales y registrar toda corrección en historial/audit log.

### Fase 5 — Pagos y caja

- Conectar confirmación de pago y caja; definir apertura/cierre, turnos, efectivo esperado y diferencia.
- Proteger movimientos manuales a nivel servidor/RLS; reconciliar Caja con pagos confirmados.

### Fase 6 — Agenda, reportes y configuración

- Persistir citas separadas y definir cuándo (si corresponde) se convierten en orden.
- Migrar configuración a `business_settings`; definir carga de logo.
- Mover reportes a consultas/agregados tenant-scoped y cotejar cálculos.

### Fase 7 — Consulta pública y rollout

- Endpoint público dedicado con negocio + placa + código, respuesta mínima, rate limit y logs sin datos sensibles.
- Habilitar rutas en etapas; mantener fallback de lectura demo sólo en entorno de desarrollo y sin mezclarlo con cuentas reales.

## 17. Orden recomendado de implementación

1. Contrato del esquema y fuente de Edge Functions; validar RLS existente sin tocarla a ciegas.
2. Cliente Supabase, mapeadores, tenant scope y estados de datos asincrónicos.
3. Clientes/vehículos/fotos (base de relaciones).
4. Servicios/recetas/inventario (base del cálculo de orden).
5. Orden + historial + consumo atómico.
6. Pagos + caja, incluyendo apertura/cierre que hoy falta.
7. Agenda y configuración.
8. Reportes basados en datos confirmados.
9. Consulta pública limitada.
10. Con pruebas de rol/tenant superadas, cambiar `BusinessAccessGate` para entregar `DashboardLayout`/`Outlet`; migrar onboarding de empleados y eliminar demo del flujo productivo.

Este orden conserva las interfaces y minimiza el riesgo de que módulos financieros consuman datos parciales.

## 18. Pruebas necesarias antes de producción

### Funcionales y de autorización

- ADMIN/EMPLOYEE con membresía activa, inactiva, ausente, perfil inexistente, negocio suspendido y usuario en múltiples negocios.
- Intentos de leer/crear/editar/borrar entidades de otro `business_id` por API directa, no sólo desde UI.
- Empleado crea orden y se autoasigna; no asigna otro empleado ni confirma pago/caja; sólo opera órdenes/citas permitidas.
- CRUD, búsqueda/normalización de placas, relación vehículo-cliente y restricciones FK.
- Receta/precio snapshots sobreviven cambio de catálogo; consumo exactamente una vez con requests concurrentes/reintentos.
- Orden completada/cancelada no admite corrección prohibida; cada transición queda en historial.
- Pagos duplicados idempotentes, movimientos manuales sólo admin, apertura/cierre y conciliación.
- Citas con solapamiento, horas comerciales, cambios de estado y vínculo con órdenes según regla acordada.

### Seguridad y privacidad

- Inspeccionar RLS, grants, funciones SECURITY DEFINER/search_path y Storage policies con pruebas anon/authenticated.
- Pruebas de enumeración/fuerza bruta para consulta pública, errores uniformes, rate limit y respuesta sin datos internos/financieros.
- Fotos privadas: acceso cross-tenant negado, URL expirada, tipo real/archivo corrupto/tamaño superior rechazados.
- Confirmar que no se expone service role ni secretos en bundle, logs, errores o source maps.
- Probar “recordarme” true/false con estado previo en ambos almacenamientos, logout, token expirado y refresh.
- Validar que entrada de texto se renderiza escapada y URLs externas se validan antes de convertirse en enlaces.

### Calidad, resiliencia y UX

- Pruebas unitarias de validadores, normalización, cálculos financieros y transiciones.
- Integración de repositories con fixtures y entorno Supabase de prueba; test de políticas con dos tenants.
- Build de producción, lint, type/contract checks si se incorporan, tests y auditoría de dependencias en CI.
- Reintentos, desconexión, errores PostgREST, cambios concurrentes, doble submit y rollback transaccional.
- Prueba visual/responsive en móvil/tablet/escritorio; teclado, lector de pantalla, foco de diálogos y contraste.
- Backups/recuperación y plan de migración/corte, sin cargar datos demo como si fueran datos reales.

---

**Resumen de la línea base:** el frontend tenía una base visual y reglas locales aprovechables. El seguimiento actual de Clientes/Vehículos se consigna a continuación; no se han aplicado migraciones ni se ha consultado una instancia remota de Supabase.

## 19. Seguimiento — Clientes y vehículos (9 de diciembre de 2026)

- Producción usa repositorios Supabase con `business_id`; la vista Clientes obtiene páginas de 25 registros y filtra nombre, apellidos, teléfono, WhatsApp y placas con normalización de mayúsculas, tildes y separadores.
- El alta del cliente y todos sus vehículos pasa por `create_client_with_vehicles`, una RPC `SECURITY INVOKER` que verifica `auth.uid()` y la membresía activa mediante `private.has_business_role`. La función inserta cliente y vehículos en la misma transacción; la FK compuesta y la restricción única por `business_id, normalized_plate` mantienen la integridad y revierten el alta completa ante errores.
- `search_clients_page` valida igualmente la membresía y pagina resultados. Las políticas INSERT impiden que empleados creen clientes/vehículos inactivos; la modificación y la desactivación siguen siendo exclusivas de administradores. Los caminos de eliminación de la aplicación desactivan en vez de ejecutar DELETE.
- La migración `20261210004000_integrate_client_vehicle_workflows.sql` es aditiva respecto a datos: crea dos funciones y reemplaza las políticas de inserción por políticas equivalentes con la regla de estado. **No se ha aplicado**; hace falta desplegarla antes de usar las nuevas llamadas RPC. El repositorio utiliza `private.has_business_role` en las políticas y migraciones posteriores, pero no contiene su definición; se debe confirmar en el proyecto remoto que exige membresía activa y roles correctos antes de desplegar. Tampoco se verificó remotamente RLS ni las restricciones actuales; la migración presupone la estructura establecida por `20261026120000_create_clients_and_vehicles.sql`.
- No se cargan datos ficticios a Supabase. El modo demo/local sigue limitado a desarrollo y las operaciones de clientes/vehículos en modo producción llaman servicios Supabase.

### Fotografías: fase independiente

Las fotos actuales se guardan, leen y eliminan en `IndexedDB` mediante `services/photoStorage.js`, orquestadas por `BusinessDataProvider`; esos métodos están disponibles sólo en modo demo. No se migraron ni copiaron archivos.

Para Storage se requiere una fase separada que incluya: bucket privado; rutas con prefijo `business_id` y referencias estables a vehículo/orden; políticas Storage que verifiquen membresía activa y tenant sin confiar en el path enviado por el navegador; URLs firmadas cortas emitidas después de autorizar; validación del MIME real (no sólo `File.type`), tamaño y formato; eliminación autorizada que coordine objeto y metadatos evitando objetos huérfanos; y una decisión explícita sobre migrar o descartar fotos que sólo existan en IndexedDB de cada dispositivo.
