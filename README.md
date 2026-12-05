# Balance financiero

Aplicación web de una sola página para planificar ingresos, egresos, cuotas y ahorros, y comparar el plan con lo que realmente pasó. Sin dependencias ni paso de compilación: se sirve tal cual desde GitHub Pages.

## Secciones

| Sección | Qué hace |
|---|---|
| **Inicio** | Saldo disponible, ingresos y egresos del mes, ahorros acumulados, evolución, distribución por categoría, presupuesto, próximos vencimientos, cuotas pendientes y últimos movimientos. Selector de mes y año. |
| **Movimientos** | Lista del mes, del año o de todo el período con filtros por tipo, categoría, medio de pago y texto. Alta, edición y borrado. Vista «por categoría» y administrador de categorías (fijas y de ahorro). |
| **Cuotas** | Control de financiaciones: cuota actual, pagadas, pendientes, saldo, total, primera y última cuota, comprometido por mes. Cargás «cuota 2 de 3» y los meses futuros se completan solos, sin duplicar. |
| **Gastos fijos** | Calendario de vencimientos (alquiler, servicios, seguros, suscripciones, telefonía…), alertas de vencidos y próximos, y «marcar pagado». |
| **Balance** | Proyección mes a mes con detalle desplegable y descarga CSV. |
| **Plan vs real** | Todo es un plan hasta que se confirma con el monto real. Incluye **presupuesto** mensual, límites por categoría, % de ejecución y avisos de exceso. |
| **Ahorros** | El ahorro es un egreso que va a tu fondo: planificado contra obtenido. |
| **Metas** | Objetivo, acumulado, aportes, ritmo mensual, fecha estimada, % de avance y gráfico de evolución. Pueden vincularse a una categoría de ahorro. |
| **Informes** | Ingresos y egresos por mes, evolución del ahorro, egresos por categoría, comparación entre dos meses, deudas y **exportación a CSV y Excel**. |
| **Ajustes y datos** | Parámetros de cálculo, copias de seguridad, importación/exportación, traer datos desde Google Sheets. |

## Cuentas y privacidad

- La app arranca vacía, sin datos ni categorías cargadas.
- Para entrar se crea una cuenta con usuario y clave. Las cuentas viven **solo en el navegador** donde se crean.
- Los datos se cifran con AES-GCM (llave derivada de la clave con PBKDF2, 250.000 iteraciones) antes de guardarse en `localStorage`. No se envían a ningún servidor.
- La clave no se guarda. Si se olvida, los datos no se pueden recuperar.

## Copias y actualizaciones sin perder datos

- Las claves de almacenamiento (`bf-users-v1`, `bf-data-v1-<usuario>`) **no cambiaron**: las cuentas creadas con versiones anteriores abren igual.
- La primera vez que una cuenta se abre con el formato nuevo (v4), se guarda una copia intacta del estado anterior en `bf-data-v1-<usuario>-pre4` (descargable desde Ajustes). Los campos nuevos son opcionales y se completan solos.
- **Copia cifrada** (Ajustes): se restaura desde la pantalla de acceso o dentro de la misma cuenta.
- **Exportar / importar JSON**: «Combinar» agrega lo que falta sin duplicar; «Reemplazar» guarda antes una copia automática.
- Los formularios validan montos, cuotas (1 a 360), días (1 a 31) y avisan cuando ya existe un movimiento igual.

## Estructura

```
index.html          estructura de la página
css/styles.css      diseño (variables de color, tarjetas, responsive, modo oscuro automático)
js/core.js          utilidades, iconos, estado y migración, cuentas cifradas, copias
js/engine.js        motor de cálculo (sin DOM): meses, cuotas, vencimientos, presupuesto, metas
js/charts.js        gráficos SVG propios
js/views-a.js       inicio y movimientos (con el formulario)
js/views-b.js       cuotas y gastos fijos
js/views-c.js       balance, ahorros, plan vs real y metas
js/views-d.js       informes, exportación y ajustes
js/app.js           navegación y eventos
tests/calc-tests.html   pruebas del motor de cálculo
```

## Pruebas

Abrí `tests/calc-tests.html` en el navegador (servido por HTTP, por ejemplo con GitHub Pages: `/tests/calc-tests.html`). Verifica cuotas (incluido el caso cuota 2/3 de $83.029,17), balance, real contra plan, deuda, presupuesto, metas, edición de series recurrentes, migración v3 → v4, importación sin duplicados y lectura de montos. El título de la pestaña indica `TESTS OK n/n`.

## Uso local

Servilo con cualquier servidor estático (los scripts son archivos separados):

```powershell
python -m http.server 8000
```

y abrí <http://localhost:8000>. El cifrado necesita `https` o `localhost`.
