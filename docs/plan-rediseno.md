# Plan de rediseño del frontend (v2)

## Composición

| Pantalla | 1280 px | 375 px |
|---|---|---|
| Portal, Inicio | Sesión en curso (si no hay, la última con acuerdos y acta); tabla numerada 8 col. y quórum 4 col.; decisiones recientes; próximas; archivo | Sesión, acceso, quórum, tabla, decisiones, archivo |
| Portal, resto | Listas y tablas sin color por pestaña | Igual, sin desborde |
| Login | Formulario con marca sobria | Igual |
| Miembro, panel | Tarea pendiente 8 col., asistencia y ponderación 4 col.; palabra; tabla; nómina | Tarea, palabra, tabla, nómina, retiro aparte |
| Miembro, boleta | Columna de 680 px: moción, opciones, resumen, emitir; escrutinio separado | Igual, opciones a todo el ancho |
| Admin, sesión | Franja fija con quórum, fase y conexión; actividad dominante 8 col.; cola 4 col.; tabla; administración plegada | Quórum, actividad, cola, mociones, tabla, administración |
| Admin, resto | Tablas y formularios | Igual, sin desborde |

## Comportamiento que cambia

- Conducción por fase: con moción abierta manda la moción; con orador, el orador y su reloj; si no, quórum y tabla. Lo demás sigue accesible.
- Código de asistencia oculto por defecto. "Mostrar código" y "Proyectar quórum" son diálogos distintos; el segundo nunca muestra el código.
- Cerrar sesión del pleno pide confirmación y avisa si hay mociones abiertas. "Salir" es solo de la cuenta.
- Panel del miembro: estados distintos para cargando, error, sin sesión, pendiente, presente y retirado. "Votar" solo si está presente.
- Boleta: radios nativos en moción y candidatura única; casillas en múltiple, con votos restantes y abstenciones implícitas. Si la moción se cierra, la elección se descarta.

## Fases (cada una termina con typecheck, tests y build)

0. Seguridad: `sessionCode` solo para admin, caché por rol, caché del cliente vacía al salir. Excepción autorizada al contrato: el campo pasa a opcional en las respuestas.
1. Base: tokens, primitivas `ui/*` en uso, `lib/groups.ts` como única definición de estamentos, layout, login.
2. En paralelo: (A, Sol) portal público, dividido por pestaña en `pages/public/`; (B, Sonnet) `pages/member/*`, `pages/admin/*` y sus componentes.
3. Limpieza: borrar `version-20`, animaciones, `ui/*` y dependencias sin uso.
4. Revisión cruzada: Sol revisa B, Sonnet revisa A. Después, recorrido en navegador a 375, 768 y 1280 px con teclado.

## Límites

- No cambian rutas, reglas de voto ni textos institucionales. No se agregan dependencias.
