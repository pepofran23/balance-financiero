# Balance financiero

Aplicación web de una sola página para planificar ingresos, egresos, cuotas y ahorros, y comparar el plan con lo que realmente pasó. Sin dependencias ni paso de compilación: se sirve tal cual desde GitHub Pages.

## Secciones

| Sección | Qué hace |
|---|---|
| **Inicio** | Saldo disponible, ingresos y egresos del mes, ahorros acumulados, evolución, distribución por categoría, presupuesto, próximos vencimientos, cuotas pendientes y últimos movimientos. Selector de mes y año. |
| **Movimientos** | Lista del mes, del año o de todo el período con filtros por tipo, categoría, medio de pago («solo efectivo», «solo homebanking») y texto. Alta, edición y borrado. Cada ingreso y egreso se carga como **Efectivo**, **Homebanking** o **Repartido** (una parte en efectivo y el resto en homebanking, por ejemplo $100.000 en efectivo de un gasto de $300.000), y se puede cambiar al editarlo. Sin medio de pago, o con transferencia, débito o tarjeta, cuenta como homebanking; los movimientos ya cargados con medio «Efectivo» quedan en efectivo solos. Vista «por categoría» **por meses**: elegís desde y hasta qué mes querés ver (o un atajo: este mes, 3, 6, 12 meses o todo el año; hasta 24 meses) y cada categoría muestra su monto mes a mes con el total del período, sección por sección (gastos, ahorros, ingresos) y una fila de «Queda libre». Tocá una categoría para ver cada movimiento mes a mes. Cada mes muestra lo real si ya lo confirmaste y lo planificado si no. Queda también el «Detalle de cuotas» (cuota actual, cuándo termina, cuánto resta). **Arranca desde el mes en curso**: los meses anteriores y las cuotas ya terminadas no se muestran, salvo que marques «Ver meses anteriores (para editar)». Y administrador de categorías (fijas y de ahorro). |
| **Cuotas** | Control de financiaciones: cuota actual, pagadas, pendientes, saldo, total, primera y última cuota, comprometido por mes. Cargás «cuota 2 de 3» y los meses futuros se completan solos, sin duplicar. |
| **Gastos fijos** | Calendario de vencimientos (alquiler, servicios, seguros, suscripciones, telefonía…), alertas de vencidos y próximos, y «marcar pagado». |
| **Balance** | Proyección mes a mes con detalle desplegable y descarga CSV. Separa **efectivo** y **homebanking**: un cuadro con ingresos, gastos, ahorro, egresos y lo que queda libre en general, en efectivo y en homebanking; una columna de «Libre efectivo» y otra de «Libre homebanking» en cada mes; y un selector «Ver el balance en: General / Efectivo / Homebanking» que recalcula todo (totales, gráficos, categorías y detalle de cada mes) con solo ese canal. Avisa si en efectivo o en homebanking los egresos superan a los ingresos. |
| **Plan vs real** | Todo es un plan hasta que se confirma con el monto real. Incluye **presupuesto** mensual, límites por categoría, % de ejecución y avisos de exceso. |
| **Ahorros** | Cada categoría de ahorro es un ahorro aparte (dólares, vacaciones…) con su saldo inicial, sus aportes (planificado contra obtenido) y sus **retiros**: «Sacar plata de un ahorro» registra cuánto sacaste, en qué mes y para qué, y muestra lo que queda en ese ahorro. Un retiro baja el fondo y el avance de la meta vinculada, pero **no cuenta como gasto del mes**. El «disponible hoy» cuenta el saldo inicial más los aportes confirmados, menos los retiros hasta hoy. |
| **Colchón** | Calculadora de **colchón de emergencia**. Elegís cuántos meses de gastos esenciales querés cubrir (3 a 6 con ingresos estables, 6 a 12 con variables) y qué gastos cuentan como esenciales (por defecto los fijos y las cuotas a Macro, Bancor, Mercado Pago y Préstamos; los ahorros nunca cuentan), tomando el promedio de los últimos 3 meses reales, de los próximos 3 o de los próximos 12 planificados, más un monto extra opcional. El colchón cuenta **solo** la categoría de ahorro «Colchón de emergencia» (un botón la crea): los demás ahorros y el ahorro sin asignar no se suman. Compara la meta con lo que hay en esa categoría (saldo inicial, editable ahí mismo, más aportes confirmados, menos retiros) y muestra cuántos meses cubrís, cuánto te falta, **en qué mes llegás** con lo que ya planificás ahorrar (o con el aporte que escribas) y **cuánto tenés que guardar por mes** para lograrlo en el plazo elegido. Incluye una tabla para comparar 3, 6, 9 y 12 meses. Las elecciones se guardan con la cuenta. |
| **Metas** | Objetivo, acumulado, aportes, ritmo mensual, fecha estimada, % de avance y gráfico de evolución. Pueden vincularse a una categoría de ahorro. |
| **Informes** | Ingresos y egresos por mes, evolución del ahorro, egresos por categoría, comparación entre dos meses, deudas y **exportación a CSV y Excel**. |
| **Ajustes y datos** | Parámetros de cálculo, copias de seguridad, importación/exportación, traer datos desde Google Sheets. |

## Resúmenes de tarjeta (PDF)

Botón **Resumen de tarjeta** en *Movimientos* y en *Cuotas*. Elegís (o arrastrás) uno o varios PDF y la app los lee **en tu navegador**: el archivo no se sube a ningún lado. Probado con resúmenes de **Bancor (Mastercard)** y **Macro (Visa)**.

- Lee cierre, vencimiento, saldo, pago mínimo, cada consumo (fecha, comercio, monto y cuota «6/12»), impuestos e intereses, y el cuadro «Cuotas a vencer».
- Antes de cargar muestra todo para revisar y **controla** que los consumos sumen lo que dice el resumen y que las cuotas que siguen coincidan con «Cuotas a vencer».
- **Mes:** por defecto cada egreso va al mes del *vencimiento* (cuando lo pagás); podés elegir el mes de cierre.
- **Cómo se carga:** *Detalle por consumo* (cada compra en cuotas queda como financiación que empezó en su cuota 1, así aparece en «Cuotas» y el resumen del mes siguiente **no se duplica**) o *Un solo egreso* con el saldo.
- Impuestos e intereses se juntan en un egreso. Los consumos en dólares y los créditos no se cargan y se avisan.
- **Sin duplicar:** lo ya cargado se marca «Ya cargado» y no se vuelve a agregar; si hay una cuota parecida cargada a mano se avisa y no se tilda sola.
- **Sin duplicar la deuda:** el resumen trae lo que realmente cobra el banco, así que lo que ya tenías **planificado de esa tarjeta en el mes del resumen** se quita al cargarlo (se muestra antes, tildado, y podés destildar lo que quieras conservar). Un movimiento de un solo mes se borra; uno que se repite o tiene varias cuotas pierde solo ese mes y sigue en los demás; una serie parecida que sí cargás se reemplaza entera. Lo que ya confirmaste con monto real no se toca.
- **Categorías propias:** cada banco se carga en su propia categoría (**Macro**, **Bancor**…; se puede cambiar por resumen). **Mercado Pago** y **Préstamos** también son categorías propias (no son tarjetas, pero se pagan en cuotas y se filtran igual en «Cuotas», campo «Tarjeta o entidad»). La primera vez que se abre una cuenta, lo que estaba en «Tarjeta» y dice Macro, Bancor o Mercado Pago (en el campo tarjeta o en la descripción) pasa a su categoría; antes se guarda una copia (`bf-data-v1-<usuario>-preentidades`). Lo que no se puede identificar se queda en «Tarjeta».
- La tabla de revisión muestra, por compra: cantidad de cuotas, monto, primera y última cuota.
- Si el PDF tiene clave (muchos bancos usan el DNI) la pide al abrirlo; no se guarda.
- Para leer PDF usa [pdf.js](https://mozilla.github.io/pdf.js/) 3.11.174 (Mozilla, Apache-2.0) incluido en `vendor/pdfjs/`; se descarga solo al abrir este panel.

## Cuentas y privacidad

- La app arranca vacía, sin datos ni categorías cargadas.
- Para entrar se crea una cuenta con usuario y clave. Las cuentas viven en el navegador donde se crean; para usarlas en otro dispositivo hay que activar la sincronización (ver abajo).
- Los datos se cifran con AES-GCM (llave derivada de la clave con PBKDF2, 250.000 iteraciones) antes de guardarse en `localStorage`. Sin la sincronización activada no se envían a ningún servidor.
- La clave no se guarda. Si se olvida, los datos no se pueden recuperar.

## Sincronización entre dispositivos (opcional)

Sirve para usar la misma cuenta en la computadora y en el celular. Usa un proyecto gratuito de [Supabase](https://supabase.com) (`js/sync.js`).

- **Activar**: en Ajustes y datos → «Sincronizar entre dispositivos», solo con la clave de la cuenta. **En el otro dispositivo**: pantalla de acceso → «Desde la nube» con el mismo usuario y clave; crea ahí la cuenta con tus datos. No se usa email: el servicio exige uno, así que se genera solo a partir del usuario (huella SHA-256 + dominio inexistente `bf-sync.local`), y nunca recibe correos. Consecuencia: el nombre de usuario es único en la nube; si ya está tomado con otra clave, la app avisa.
- **Qué se sube**: el mismo paquete cifrado (AES-GCM) que ya se guarda en el navegador, más la sal y el comprobante de clave. El servicio no puede leerlo. La clave que se usa para entrar al servicio es un derivado distinto (PBKDF2 con otra sal, ligada al usuario): ni tu clave ni la llave de cifrado salen del dispositivo.
- **Acceso**: la tabla `bf_datos` tiene seguridad por fila; cada usuario solo ve y modifica su fila. La clave `anon` que está en `js/sync.js` es pública por diseño (no es la de servicio).
- **Cuándo sincroniza**: unos segundos después de cada cambio, al volver a abrir la pestaña y cada minuto mientras está abierta. Si no hay conexión, queda pendiente y se envía al volver.
- **Choques**: cada subida lleva un número de versión. Si dos dispositivos cambiaron lo mismo, la app pregunta si combinar (agrega lo que falta sin duplicar), usar la nube o usar este dispositivo, y antes guarda una copia descargable de lo local.
- **Limitaciones**: el plan gratuito pausa el proyecto tras una semana sin uso (se reactiva desde el panel). Si olvidás la clave no hay recuperación. «Combinar» no borra nada: un movimiento borrado en un dispositivo puede reaparecer si el otro todavía lo tiene.
- **Montar el tuyo**: crear un proyecto, ejecutar el SQL de la tabla `bf_datos` con sus políticas RLS (usuario dueño de su fila), desactivar «Confirm email» en Authentication → Sign In / Providers, y poner la URL y la clave `anon` en `js/sync.js`.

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
js/engine.js        motor de cálculo (sin DOM): meses, cuotas, vencimientos, presupuesto, ahorros, colchón, metas
js/charts.js        gráficos SVG propios
js/views-a.js       inicio y movimientos (con el formulario)
js/views-b.js       cuotas y gastos fijos
js/views-c.js       balance, ahorros, plan vs real y metas
js/views-d.js       informes, exportación y ajustes
js/resumenes.js     lectura de resúmenes de tarjeta en PDF (extracción, interpretación, propuesta)
js/resumenes-ui.js  pantalla para revisar y cargar los resúmenes
js/colchon.js       pantalla del colchón de emergencia (el cálculo está en engine.js)
js/sync.js          sincronización cifrada entre dispositivos (Supabase)
js/app.js           navegación y eventos
vendor/pdfjs/       pdf.js 3.11.174 (lector de PDF, solo se carga al usarlo)
tests/calc-tests.html   pruebas del motor de cálculo
```

## Pruebas

Abrí `tests/calc-tests.html` en el navegador (servido por HTTP, por ejemplo con GitHub Pages: `/tests/calc-tests.html`). Verifica cuotas (incluido el caso cuota 2/3 de $83.029,17), balance, real contra plan, deuda, presupuesto, metas, edición de series recurrentes, migración v3 → v4, importación sin duplicados, lectura de montos y **lectura de resúmenes de tarjeta** (con datos inventados en el mismo formato de Bancor y Macro: cabecera, cuotas k/n, columnas de pesos y dólares, controles, mes de imputación, no duplicar al mes siguiente). El título de la pestaña indica `TESTS OK n/n`.

## Uso local

Servilo con cualquier servidor estático (los scripts son archivos separados):

```powershell
python -m http.server 8000
```

y abrí <http://localhost:8000>. El cifrado necesita `https` o `localhost`.
