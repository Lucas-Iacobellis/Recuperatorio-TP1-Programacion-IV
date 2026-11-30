# RESUMEN DE REQUERIMIENTOS — Recuperatorio TP1 Programación IV (2026)

**Sistema:** Aplicación web completa para un establecimiento de cine (venta de entradas, candy bar, administración y fidelización).
**Tecnologías requeridas:** Angular, Supabase, PWA, despliegue con URL funcional, código en GitHub, README con arquitectura y decisiones técnicas.
**Entregables:**
1. Documento que resuma todos los requerimientos (este archivo).
2. La aplicación desarrollada con todos los temas vistos en clase.
3. Defensa oral de las decisiones el día de la entrega.
4. Aplicación DESPLEGADA, URL funcional, código en GitHub, README con arquitectura y decisiones técnicas.

---

## 1. Alcance general del negocio

Es un **único edificio de cine con varias salas**. Los clientes deben poder comprar entradas y generar un **PDF con los datos de la entrada y un QR** para presentar al entrar a la película. El nombre del archivo del PDF es `ENTRADA_ID_FECHA.pdf` (todo en mayúsculas).

Cada sala tiene siempre la misma forma base:
- **20 filas** numeradas con letras (A–T).
- **3 columnas** con **4, 20 y 4 butacas** (total 28 butacas por sala en la configuración original).

---

## 2. Películas y catálogo

### 2.1 Datos de una película
Cada película tiene:
- Nombre
- Sinopsis
- Imagen (póster)
- Duración (minutos)

### 2.2 Formato e idioma
El administrador debe poder definir, para cada función:
- Formato: **2D, 3D, 4D o 5D**
- Idioma: **castellano o subtitulada**

Asignaciones por defecto en el seed de datos:
- **La Nueva Focker**: 2D · Castellano
- **Hechizo: Bienvenidos a Hexe**: 3D · Castellano
- **Los Juegos del Hambre: Amanecer en la cosecha**: 4D · Castellano
- **Yo Soy Rocky**: 3D · Subtitulada

### 2.3 Géneros
- Cada película puede tener **varios géneros**.
- El buscador de películas debe poder **filtrar por género**.

### 2.4 Restricción de edad
Algunas películas tienen restricción de edad:
- **18 años**, **13 años** o **sin restricción**.
- Usuarios **menores de 18 o 13 años** no pueden comprar esas entradas.
- El personal de cine (admin y empleado) puede comprar estas entradas sin restricción (para pruebas y control de sala).
- Cualquier entrada comprada a una película con restricción debe aclarar que **debe ir un adulto**.

### 2.5 Próximamente
- Sección **"Próximamente"** con películas que se estrenan en las próximas semanas.
- Los usuarios pueden activar una **alerta** para recibir una notificación cuando las entradas de esa película estén disponibles para la venta.

### 2.6 Preventa
- Sistema de preventa configurable **película por película**.
- Venta de entradas abierta **7 días antes del estreno** con **precio especial de preventa**.
- Pasada la fecha de preventa, el precio vuelve al normal.

### 2.7 Mis películas
- Sección **"Mis películas"**: historial visual de todo lo que el usuario vio, con **pósters, fechas y su propia calificación**.

---

## 3. Funciones (showtimes) y salas

### 3.1 Control total sobre funciones
El admin puede elegir:
- Qué películas aparecen al entrar a la página.
- En qué horarios está cada película.
- Si está en 2D/3D/4D/5D.
- Si está en castellano o subtitulada.

### 3.2 Espaciado entre funciones
La duración es importante: **no puede haber funciones antes de que pase media hora de que terminó la función anterior en esa sala.**

### 3.3 Asignación automática de salas
- La asignación de salas debe ser **automática**.
- Bajo ningún término dos funciones en la **misma sala al mismo tiempo**.
- Ejemplo: una película se proyecta lunes, martes y viernes a las 18 hs; el sistema asigna la sala automáticamente sin solapamientos.

### 3.4 Cancelación de funciones (cine)
- Desde el admin se puede **cancelar una función completa** (problemas técnicos).
- Todas las entradas vendidas pasan a **crédito en la cuenta de cada usuario** (monto total, incluyendo candy si lo hubo).
- Las butacas se liberan.
- Cada comprador afectado recibe una **notificación**.
- Se le ofrece al usuario **reubicarse en otra función de la misma película usando su crédito**.
- Todo debe ser **atómico**: o se acredita a todos o a nadie, no puede quedar a medias.

### 3.5 Admin: Agregar, Modificar y Eliminar
El administrador desde el Panel de Control puede:
- **Películas**: crear, editar (modificar) y eliminar. Botón "Modificar" cargará los datos en el formulario y "Guardar cambios" los persiste.
- **Funciones y salas**: crear, editar (modificar) y cancelar (eliminar).
- **Candy y productos**: crear, editar (modificar) y eliminar. Se eliminó el botón "Desactivar"/"Activar"; quedan solo "Modificar" y "Eliminar".

---

## 4. Butacas y mapa de sala

### 4.1 Distribución base
20 filas (A–T) y 3 columnas (4, 20, 4 butacas).

### 4.2 Butacas para personas con discapacidad
- Se quitaron las dos filas del medio (**J y K**) para dar espacio a una fila de butacas para personas con discapacidad.
- En cada columna quedaron **2, 10 y 2 butacas** de estilo accesible.
- Las butacas accesibles (filas J y K adaptadas) deben **resaltarse visualmente de forma diferente**.

### 4.3 Butacas VIP
- Últimas **3 filas de cada sala (R, S y T)** son butacas VIP.
- Tienen un **precio más alto**.
- Deben marcarse visualmente de forma diferente en el mapa de butacas.
- El usuario debe saber claramente que está comprando una butaca VIP **antes de pagar**.

### 4.4 Ocupación en tiempo real
- Cuando un usuario está seleccionando butacas, debe ver cuáles **ya están ocupadas por otra compra en ese mismo momento**.

### 4.5 Mapa del cine
- Pantalla con mapa del cine que indique cuál es la sala para la que se compró la entrada.

---

## 5. Candy bar (productos y categorías)

- Crear todos los productos del sector candy (pochoclos, bebidas, etc.).
- Ponerlos en **categorías**.
- Comprar junto con la entrada.
- Mismo QR para retirar los productos del candy.
- **Imágenes locales**: pochoclo grande (05.jpg), pochoclo mediano (06.jpg), bebidas (07.jpg), nachos con queso (08.jpg).
- **Contador de cantidad** al lado del botón "+" de cada producto.
- **Botón "Vaciar carrito"** para eliminar todo lo seleccionado (butacas y candy).

---

## 6. Combos especiales

- Combos: **entrada + pochoclos + bebida** a un **precio fijo configurable desde el admin**.
- Aparecen **destacados en la página de compra**.

---

## 7. Cupones y descuentos

### 7.1 Cupón de primera compra
- Beneficio por registrarse: cupón de **20% de descuento en la primera compra**.
- El admin puede **configurar el porcentaje** y cambiarlo cuando quiera.

### 7.2 Cupones para mayores de 50
- Crear cupones que solo afecten a usuarios con **más de 50 años** (descuentos).

---

## 8. Reseñas y puntuación

- Cada persona puede **calificar con estrellas** cada película y dejar un **comentario corto**.
- Las reseñas se deben poder ver **antes de sacar las entradas**.
- Mostrar la **puntuación promedio** de cada película.

---

## 9. Programa de fidelización

- Cada vez que un usuario registrado haga una compra, **acumula puntos**.
- Por cada **peso gastado gana 1 punto**.
- Los puntos se pueden canjear por **entradas gratis o productos del candy bar**.
- El admin configura cuántos puntos cuesta cada recompensa (ejemplo: entrada = 500 puntos, pochoclo grande = 150 puntos).
- El usuario ve en su perfil puntos acumulados e historial de canjes.
- Los puntos **no se pueden transferir entre usuarios**.

---

## 10. Propuestas de películas (clientes)

- Los clientes pueden **proponer agregar películas que no estén en la cartelera**.
- Cada cliente puede hacer **una propuesta a la vez**, enviando:
  - Título
  - Descripción
  - Explicación de por qué quieren esa película en el cine.
- Desde el admin se pueden ver las propuestas y **aceptarlas o rechazarlas**.
- Al aceptar una propuesta, lleva a la pantalla de **crear una película con los datos enviados**.

---

## 11. Administración y roles

### 11.1 Usuario administrador
Un usuario que controle todo lo relacionado a:
- Salas
- Funciones
- Distribución de butacas
- Productos

### 11.2 Usuarios empleados
Usuarios que usen los empleados para **escanear los QRs** para validar entradas (cine y Candy bar).
- Se puede poner el código a mano si el lector no funciona.
- Una vez validada la entrada o entregada la comida, el QR deja de funcionar.
- Botón de cámara simplificado: "Usar cámara".

### 11.3 Sistema de roles configurable
- Roles que permitan acceder a **ciertas partes del administrador**, configurables.
- Ejemplo: crear un rol que permita acceder **solo a la parte de reportes**, y luego elegir al usuario al que se le da dicho rol.
- En el select de asignación de roles se muestran los nombres en español: **admin**, **Empleado** y **Cliente**.
- Filtro de log sin paréntesis: "Filtrar por acción".

### 11.4 Reportes (admin)
- Reporte de cuánto se facturó por día y cuántas entradas se vendieron.
- Exportar el reporte de facturación a **PDF y a Excel** con nombres en mayúsculas: `REPORTE_FECHA_FECHA.pdf` y `REPORTE_FECHA.xls`.
- Gráfico de **películas más vistas por semana y por mes**.
- Gráfico de **producto del candy bar que más se vende**.

### 11.5 Log de actividad (admin)
- Quién creó qué función.
- Quién modificó un precio.
- Quién validó un QR.
- Todo registrado con **fecha y hora**.

### 11.6 Lista de espera (admin)
- Ver cuánta gente hay en espera por función.

---

## 12. Perfil de usuario ("Mis datos")

- Mostrar **solamente**: Nombre, Apellido y Cargo o Función.
- El campo **Cargo o Función** solo es editable para el **Administrador**.
- El botón **"Guardar cambios"** solo aparece para el Administrador.
- Los roles se muestran en español: **Empleado** (employee) y **Cliente** (client).
- Otros datos del perfil: puntos de fidelización, crédito disponible, listas de espera.

---

## 13. Entradas, QR y PDF

- Al comprar una entrada, se genera un **PDF con los datos de la entrada y un QR** para presentar al ver la película.
- Con el mismo QR se puede retirar lo comprado en el **Candy bar**.
- Una vez que una entrada se valida o se entrega la comida, **el QR deja de funcionar**.
- El nombre del archivo PDF es `ENTRADA_ID_FECHA.pdf` (todo en mayúsculas).
- Pie de la entrada: "Recuperatorio TP1 Programacion IV".
- Botón **"Cambiar"** en el detalle de compra para modificar el pedido del candy.
- Botón **"Vaciar carrito"** en Candy Bar y en Checkout para eliminar todo lo seleccionado.

---

## 14. Cancelación de compras por el usuario

- Puede cancelar una compra hasta **2 horas antes de la función**.
- No se devuelve dinero; se da **crédito en su cuenta** para futuras compras.
- El crédito aparece en su perfil y puede usarse junto con otros métodos de pago.

---

## 15. Notificaciones

- Notificación push al primero de la lista de espera cuando se liberan butacas (tiene 15 minutos para comprar antes de que pase al siguiente).
- Notificación cuando las entradas de una película "Próximamente" estén disponibles (alerta del usuario).
- Notificación al comprador cuando se cancela una función.

---

## 16. Requisitos de calidad y experiencia

- Interfaces **fáciles de navegar y entender** tanto para clientes como empleados.
- **Mejor forma de ingresar fechas y horas** (sin tanto tiempo de búsqueda).
- **Evitar demasiado scroll**.
- **Estilo visual único y producido** (no genérico).
- Butacas accesibles resaltadas visualmente.
- Butacas VIP marcadas visualmente.
- Ocupación de butacas en tiempo real.
- Selects de filtro ("Todos los formatos", "Todas las salas") sin texto cortado.

---

## 17. Requisitos de entrega técnica (puntos de evaluación)

| Punto | Detalle |
|---|---|
| 1 | Uso correcto de Angular, buenas prácticas y técnicas vistas en clase. |
| 2 | Integración con Supabase (auth, base de datos, storage). |
| 3 | Integración de PWA. |
| 4 | Lógica de negocio lograda. |
| 5 | Estilo visual único y producido. |
| 6 | Aplicación desplegada con URL funcional. |
| 7 | Código en GitHub. |
| 8 | README con arquitectura y decisiones técnicas. |
| 9 | Defensa oral (aprobación y promoción dependen de ella). |

---

## 18. Nota sobre el recuperatorio

El archivo `Recuperatorio TP1 - Programacion IV - 2026.pdf` agrega puntos por el retraso del proyecto: propuestas de películas, roles configurables, lista de espera y cancelación de funciones atómica. Todos los puntos anteriores más estos forman el alcance completo del recuperatorio.