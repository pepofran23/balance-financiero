# Balance financiero

Aplicación web de una sola página para planificar ingresos, egresos, cuotas y ahorros, y comparar el plan con lo que realmente pasó.

## Qué hace

- **Balance:** proyecta ingresos, gastos, ahorro y lo que queda libre mes a mes, con un selector de meses.
- **Ingresos y egresos:** cargás cada movimiento con su primera cuota y la cantidad de cuotas, y la app lo reparte en los meses siguientes. Los que se repiten todos los meses se pueden editar desde un mes en adelante.
- **Categorías propias:** de ingresos y de egresos, con marcas de «fija» y «ahorro».
- **Ahorros:** el ahorro es un egreso que va a tu fondo. Ves lo planificado y lo obtenido.
- **Plan vs real:** todo es un plan hasta que lo confirmás mes a mes con el monto real.
- **Metas:** comparás cada meta con tu ahorro proyectado.

## Cuentas y privacidad

- La app arranca vacía, sin datos ni categorías cargadas.
- Para entrar se crea una cuenta con usuario y clave. Las cuentas viven **solo en el navegador** donde se crean.
- Los datos se cifran con AES-GCM (llave derivada de la clave con PBKDF2) antes de guardarse en el almacenamiento del navegador. No se envían a ningún servidor.
- La clave no se guarda. Si se olvida, los datos no se pueden recuperar.
- En Ajustes se puede descargar una copia cifrada y restaurarla en la pantalla de acceso.

## Uso

Abrí `index.html` en un navegador actualizado, o servilo desde cualquier hosting estático con HTTPS (por ejemplo GitHub Pages). No tiene dependencias ni paso de compilación; solo carga tipografías desde Google Fonts.
