# 🎬 Cine Recuperatorio — TP1 Programación IV (2026)

Aplicación web completa para un complejo de cine: venta de entradas con **PDF + QR**, selección de butacas en tiempo real, candy bar, combos, fidelización, reseñas, lista de espera, propuestas de películas, roles configurables, reportes y panel de administración.

**Stack:** Angular 19 (standalone + Signals), Supabase (Auth / Postgres / Storage / Realtime), PWA (Service Worker), jsPDF + qrcode.

**Aplicación:** [GitHub Pages](https://lucas-iacobellis.github.io/Recuperatorio-TP1-Programacion-IV/)

**Repositorio:** https://github.com/Lucas-Iacobellis/Recuperatorio-TP1-Programacion-IV

> El proyecto funciona **sin configurar nada** en *modo demo* (localStorage, con datos semilla y cuentas de prueba). Al cargar la URL y la anon key de Supabase, pasa a *modo Supabase* automáticamente.

---

## 1. Puesta en marcha

```bash
npm install
npm start          # http://localhost:4200
npm run build      # genera dist/ + service worker (PWA)
```

### Cuentas de prueba (modo demo)

| Rol                  | Email                 | Contraseña     |
| -------------------- | --------------------- | --------------- |
| Administrador        | `admin@cine.com`    | `admin123`    |
| Empleado (valida QR) | `empleado@cine.com` | `empleado123` |
| Cliente              | `cliente@cine.com`  | `cliente123`  |

En modo demo también se puede **comprar sin cuenta**. Con Supabase se requiere iniciar sesión para asociar cada compra a su propietario según las políticas RLS.

### Activar Supabase

1. Abrir el proyecto de Supabase configurado en `src/environments/environment.ts`.
2. Ejecutar [`supabase/schema.sql`](supabase/schema.sql) en **SQL Editor**. Si ya se había intentado y falló, vuelve a ejecutar el script completo: crea las tablas, activa RLS y configura Storage y Realtime. Elimina `blood_type`, `eye_color` y `vacation_days` de `profiles` si existían, junto con sus datos.
3. Registrarse desde la app. Para habilitar la primera cuenta administradora, ejecutar en SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'tu-correo@example.com';
   ```
4. Cerrar sesión y volver a ingresar para cargar el rol de administrador.
5. Ingresar como administrador y cargar películas, funciones y productos desde el panel.

La app usa la clave pública `publishable` del proyecto; nunca agregar una `service_role` al frontend. Esta configuración es para la presentación académica y no procesa pagos reales.

---

## 2. Cobertura de las consignas

### Consigna base (`TP1 - Programacion IV - 2026.pdf`)

| Requisito                                                                                                                                                                                    | Dónde está implementado                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| PDF con datos de entrada + QR; mismo QR para candy; se inutiliza al usar                                                                                                                     | `TicketService`, `CheckoutComponent`, `ValidationComponent`    |
| Nombres de archivo en mayúsculas: `ENTRADA_ID_FECHA.pdf` y `REPORTE_ID_FECHA.pdf` / `.xls`                                                                                            | `ticket.service.ts`, `reports.component.ts`                      |
| 20 filas A–T, 3 columnas 4/20/4                                                                                                                                                             | `StoreService.buildSeats()`                                        |
| Filas J y K adaptadas como accesibles (2/10/2 butacas)                                                                                                                                       | `SeatMapComponent`, `styles.css`                                 |
| Filas R, S y T VIP con precio ×1,5 y aviso antes de pagar                                                                                                                                   | `buildSeats()`, `SeatMapComponent`, `CheckoutComponent`        |
| Ocupación de butacas en tiempo real + reservas con TTL de 10'                                                                                                                               | Realtime de Supabase, `storage` entre pestañas, `expireHolds()` |
| Control de películas, horarios, 2D/3D/4D/5D, castellano/subtitulada                                                                                                                         | `AdminMoviesComponent`, `AdminFunctionsComponent`                |
| Formatos e idiomas asignados por película (seed): La Nueva Focker 2D Castellano, Hechizo Bienvenidos a Hexe 3D Castellano, Los Juegos del Hambre 4D Castellano, Yo Soy Rocky 3D Subtitulada | `StoreService.seedDemo()`                                          |
| 30 min entre funciones y asignación automática de sala sin solapes                                                                                                                         | `StoreService.assignRoom()`                                        |
| Restricción +13/+18 y aviso "debe ir un adulto"                                                                                                                                             | `createPurchase()`, PDF y detalle de entrada                       |
| Personal de cine (admin/empleado) puede comprar entradas +13 sin restricción de edad                                                                                                        | `StoreService.createPurchase()` (bypass isStaff)                   |
| Registro con mail, nombre, apellido, nacimiento, sangre, ojos, vacaciones                                                                                                                    | `RegisterComponent`, `profiles`                                  |
| Cupón 20% primera compra configurable + cupones +50                                                                                                                                         | `AdminProductsComponent`, `applyCoupon()`                        |
| Reseñas con estrellas, comentario y promedio                                                                                                                                                | `MovieDetailComponent`                                             |
| Top 3 más vendidas y buscador con filtro por género                                                                                                                                        | `HomeComponent`, `MovieListComponent`                            |
| Candy con categorías, imágenes locales (05.jpg–08.jpg), compra conjunta y mismo QR                                                                                                        | `CandyComponent`, `CartService`                                  |
| Combos destacados a precio configurable                                                                                                                                                      | `HomeComponent`, `AdminProductsComponent`                        |
| Botón "Vaciar carrito" en Candy Bar y en Checkout (elimina butacas y candy)                                                                                                                 | `CartService.clear()`, `CandyComponent`, `CheckoutComponent`   |
| Contador de cantidad al lado del botón "+" de cada producto del candy                                                                                                                       | `CandyComponent.productCount()`                                    |
| Admin de salas/funciones/butacas/productos; empleados escanean QR (o código a mano)                                                                                                         | `features/admin/*`, `ValidationComponent`                        |
| Mapa del cine por sala                                                                                                                                                                       | `CinemaMapComponent`                                               |
| Formularios simples, fechas rápidas (datetime-local), poco scroll                                                                                                                           | `styles.css`, formularios                                          |
| Reporte diario, facturación, gráficos y export PDF/Excel                                                                                                                                   | `AdminReportsComponent`                                            |
| Puntos 1 por peso, canjes configurables, sin transferencia                                                                                                                                   | `ProfileComponent`, `AdminProductsComponent`                     |
| Preventa 7 días antes con precio especial por película                                                                                                                                     | `StoreService.priceFor()`                                          |
| Próximamente + alerta de disponibilidad                                                                                                                                                     | `UpcomingComponent`, `checkUpcomingAlerts()`                     |
| "Mis películas" con póster, fecha y calificación                                                                                                                                          | `MyMoviesComponent`                                                |
| Cancelar hasta 2 h antes → crédito, no dinero                                                                                                                                              | `cancelPurchase()`                                                 |
| Log de actividad con fecha y hora                                                                                                                                                            | `log()`, `AdminLogsComponent`                                    |

### Consigna del recuperatorio (`Recuperatorio TP1 - Programacion IV - 2026.pdf`)

| Requisito                                                                                                          | Dónde está implementado                                                                                           |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Propuestas de películas (1 a la vez), alta/rechazo en admin y alta precargada                                     | `ProposeComponent`, `AdminProposalsComponent`                                                                   |
| Roles configurables por permisos y asignación a usuarios                                                          | `AdminRolesComponent`, `permissionsFor()`, `permissionGuard`                                                  |
| Roles en español en select de asignación: "Empleado" y "Cliente"                                                 | `AdminRolesComponent`                                                                                             |
| Botón de cámara en Validar QR simplificado a "Usar cámara"                                                      | `ValidationComponent`                                                                                             |
| Lista de espera con posición, push al primero y 15' de plazo                                                      | `joinWaitlist()`, `promoteWaitlist()`, `expireWaitlistOffers()`                                               |
| Perfil muestra listas y posición; admin ve cantidad por función                                                  | `ProfileComponent`, `AdminWaitlistComponent`                                                                    |
| Cancelación de función por cine: crédito total (incluye candy), butacas liberadas, notificación y reubicación | `cancelFunctionByCinema()` + RPC `cancel_function_atomic`                                                       |
| Todo atómico                                                                                                      | Una sola transacción en memoria; RPC SQL en Supabase                                                               |
| Perfil: solo Nombre, Apellido y Cargo o Función editables; solo Admin edita Cargo y guarda cambios                | `ProfileComponent`, `auth.updateProfile()`                                                                      |
| Admin puede Agregar, Modificar y Eliminar Películas, Funciones y productos de Candy                               | `catalog.component.ts`, `store.service.ts` (updateMovie/updateFunction/updateProduct/deleteMovie/deleteProduct) |
| Eliminado botón "Desactivar"/"Activar" de productos del candy en admin (solo Modificar y Eliminar)                | `catalog.component.ts`                                                                                            |
| Pie de entrada PDF: "Recuperatorio TP1 Programacion IV"                                                            | `ticket.service.ts`                                                                                               |
| Select "Todos los formatos" y "Todas las salas" sin cortarse (ancho ajustado)                                      | `movies.component.ts`                                                                                             |

---

## 3. Arquitectura y decisiones técnicas

```
src/
  environments/           Config Supabase (placeholders → modo demo)
  app/
    core/
      models.ts           Entidades y permisos del dominio
      guards.ts           authGuard / permissionGuard / employeeGuard
      services/
        store.service.ts     Estado con Signals + lógica de negocio + sincronía Supabase
        auth.service.ts      Auth (Supabase o demo), roles y permisos
        cart.service.ts      Carrito compartido (butacas + candy + combos)
        ticket.service.ts    Generación de PDF y QR
        notification.service.ts  Notificaciones in-app + Web Push del navegador
    features/            Componentes standalone lazy-load por ruta
      home, auth, movies, showtimes, candy, tickets, profile, admin
  styles.css             Sistema visual "cartelera noir" (tinta + ámbar)
supabase/schema.sql      Tablas, RLS y función atómica de cancelación
ngsw-config.json         Caché offline de app, assets y pósters
```

**Decisiones principales**

1. **Un único `StoreService` con Signals.** Todas las reglas de negocio viven en un solo lugar y las vistas reaccionan a `state()`. Evita lógica duplicada entre componentes y hace trivial el modo demo.
2. **Modo demo como primer ciudadano.** Permite probar y defender el TP sin credenciales ni red: el mismo código usa `localStorage` cuando no hay URL de Supabase. Esto también hace que la PWA funcione offline.
3. **Supabase como persistencia.** El cliente escribe en tablas sujetas a RLS y los cambios se reflejan por **Realtime**. La cancelación atómica se delega a un RPC de PostgreSQL para que no quede a medias.
4. **Reservas temporales.** Al seleccionar butaca se guarda `hold` con `hold_until` (10'). Un temporizador libera las vencidas y, al cancelar una compra, se promueve al primero de la lista de espera con una oferta de 15'.
5. **Asignación automática de sala.** Se busca la primera sala donde `[inicio, fin]` no se solape con otra función y respete 30' de limpieza en ambos sentidos.
6. **Permisos, no roles rígidos.** `admin` tiene todo, `employee` valida QR y cualquier rol personalizado define su conjunto de permisos; las rutas y el menú se filtran con `permissionGuard`.
7. **PDF y QR en el cliente** con `jsPDF` + `qrcode`: no hace falta un backend para emitir entradas. El QR contiene el código de compra y se valida por uso (ingreso / candy por separado).
8. **Sin librerías de gráficos.** Las barras se dibujan con CSS y las exportaciones se generan con jsPDF (PDF) y SpreadsheetML (Excel), manteniendo el bundle bajo control.
9. **Estilo propio.** Paleta azul tinta + ámbar de proyector, tipografía y componentes consistentes; se priorizó evitar scroll innecesario y que empleados y clientes entiendan las pantallas a simple vista.
10. **Imágenes locales del candy.** Los productos del candy usan imágenes de `public/images` (05.jpg pochoclo grande, 06.jpg pochoclo mediano, 07.jpg bebidas, 08.jpg nachos con queso) con reconciliación automática de datos ya existentes en localStorage.

---

## 4. Despliegue

El despliegue a GitHub Pages se ejecuta automáticamente al hacer push a `main`, mediante [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). El workflow compila Angular con el subdirectorio del repositorio como `base-href` y publica `dist/cine-recuperatorio-final/browser`.

1. Abrir [Settings → Pages](https://github.com/Lucas-Iacobellis/Recuperatorio-TP1-Programacion-IV/settings/pages) y elegir **GitHub Actions** como fuente.
2. Desde la pestaña **Actions**, volver a ejecutar el workflow **Deploy Angular to GitHub Pages** más reciente.
3. Cuando finalice correctamente, la aplicación estará en el enlace de GitHub Pages indicado arriba.

El workflow publica el cliente configurado para Supabase. La URL y la clave pública `publishable` pueden incluirse en el cliente; nunca se debe usar una clave `service_role` en el frontend. La seguridad de los datos depende de políticas RLS correctas en Supabase (ver [`supabase/schema.sql`](supabase/schema.sql)). El backend es para uso académico: antes de operar con clientes o pagos reales, las compras, créditos y reservas deben validarse en funciones transaccionales del servidor y conectarse a un proveedor de pagos.

---

## 5. Scripts

| Script            | Acción                                     |
| ----------------- | ------------------------------------------- |
| `npm start`     | Servidor de desarrollo                      |
| `npm run build` | Build de producción + service worker       |
| `npm run watch` | Build en modo desarrollo observando cambios |
| `npm test`      | Tests (Karma/Jasmine)                       |

---

## 6. Cambios aplicados al recuperatorio

| Área           | Cambio                                                                                                                                 |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Candy bar       | Imágenes locales (05.jpg–08.jpg), contador al lado de "+", botón "Vaciar carrito"                                                   |
| Películas      | Formatos e idiomas asignados por película en el seed; select de filtros sin texto cortado                                             |
| Compra +13      | Admin/empleado bypass de restricción de edad                                                                                          |
| Checkout        | Botón "Cambiar" en Detalle de compra y botón "Vaciar carrito"                                                                        |
| Perfil          | Solo Nombre, Apellido y Cargo/Función; solo Admin edita Cargo y guarda cambios                                                        |
| Roles           | "Empleado" y "Cliente" en español; filtro sin paréntesis; Validar QR con texto "Usar cámara"                                        |
| Admin catálogo | Botones "Modificar" en Películas, Funciones y Candy; eliminado "Desactivar" de productos del candy                                    |
| PDF/Excel       | Nombres en mayúsculas: `ENTRADA_ID_FECHA.pdf`, `REPORTE_ID_FECHA.pdf`, `REPORTE_ID_FECHA.xls`; pie de entrada sin año ni guion |

Proyecto realizado para el Recuperatorio del Trabajo Práctico 1 — Programación IV, 2026.
