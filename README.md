# ServiTime 1.0

**Cada hora cuenta, cada servicio transforma.**

Sistema web de administración y control personal del servicio social, diseñado para facilitar el registro de jornadas, actividades, evidencias fotográficas y seguimiento de una meta de 480 horas.

---

## Información general

- Nombre: ServiTime
- Versión: 1.0.0
- Desarrollador: Miguel Ángel Ortega Pérez
- Idioma: Español de México
- Tipo: Progressive Web App (PWA)
- Plataforma: Computadoras, tabletas y teléfonos
- Estado: En desarrollo y pruebas de integración

---

## Objetivo

ServiTime permite organizar y administrar la información relacionada con el servicio social desde una plataforma centralizada, moderna, adaptable y fácil de utilizar.

El sistema permite registrar actividades anteriores, consultar el progreso acumulado, organizar jornadas y generar reportes para revisión institucional.

---

## Módulos del sistema

### 01. Inicio

- Panel principal.
- Resumen de horas registradas.
- Horas acreditadas.
- Horas pendientes.
- Horas restantes.
- Porcentaje de cumplimiento.
- Gráfica semanal.
- Actividad reciente.
- Estado de la jornada actual.

### 02. Checador

- Registro de entrada.
- Registro de salida.
- Cronómetro en tiempo real.
- Pausar y reanudar jornadas.
- Registro de descansos.
- Descripción de actividades.
- Cálculo de duración efectiva.
- Persistencia de jornadas activas.

### 03. Asistencias

- Registro manual de jornadas.
- Registro de fechas anteriores.
- Edición de asistencias.
- Eliminación de registros.
- Acreditación personal de horas.
- Búsqueda y filtros.
- Prevención de horarios superpuestos.
- Consulta de detalles.

### 04. Bitácora

- Registro de actividades.
- Categorías.
- Descripciones.
- Resultados obtenidos.
- Observaciones.
- Búsqueda por texto.
- Filtros mensuales.
- Edición y eliminación.

### 05. Calendario

- Navegación mensual.
- Selección de mes y año.
- Consulta de asistencias.
- Consulta de actividades.
- Registro de eventos.
- Registro de días festivos.
- Registro de inasistencias.
- Fechas importantes.
- Accesos rápidos a registros manuales.

### 06. Institución

- Nombre de la institución receptora.
- Área asignada.
- Programa de servicio social.
- Domicilio.
- Responsable.
- Cargo.
- Teléfono.
- Correo electrónico.
- Observaciones.

### 07. Mi expediente

- Nombre del estudiante.
- Matrícula.
- Plantel.
- Grupo.
- Especialidad.
- Semestre.
- Fecha de inicio.
- Fecha límite.
- Meta de 480 horas.

Las fechas del servicio social se establecen manualmente.

### 08. Estadísticas

- Estadísticas semanales.
- Estadísticas mensuales.
- Estadísticas históricas.
- Distribución de horas.
- Promedio diario.
- Promedio por jornada.
- Proyección de finalización.
- Porcentaje de cumplimiento.

Las proyecciones son estimaciones y no constituyen fechas oficiales.

### 09. Reportes

- Reporte de asistencias.
- Reporte de actividades.
- Resumen general.
- Periodos personalizados.
- Exportación CSV.
- Impresión.
- Guardado como PDF mediante el navegador.
- Espacios para firmas.
- Espacio para sello institucional.

### 10. Evidencias

- Galería fotográfica.
- Carga de imágenes.
- Compresión automática.
- Títulos y descripciones.
- Organización por fecha.
- Búsqueda.
- Edición.
- Descarga.
- Eliminación.

Las fotografías se almacenan localmente mediante IndexedDB.

### 11. Notificaciones

- Recordatorios de entrada y salida.
- Avisos de asistencias pendientes.
- Alertas de fecha límite.
- Avisos de jornadas prolongadas.
- Contador de notificaciones sin leer.
- Logros de progreso.

Los recordatorios requieren que la aplicación permanezca activa y que el módulo de notificaciones esté inicializado.

### 12. Configuración

- Tema claro.
- Tema oscuro.
- Tema automático.
- Horarios habituales.
- Días de servicio.
- Preferencias de recordatorios.
- Información de sesión.

### 13. Respaldos

- Exportación de registros.
- Exportación de fotografías.
- Archivos JSON.
- Validación de respaldos.
- Restauración de información.
- Respaldo preventivo antes de importar.
- Consulta de última exportación.

---

## Tecnologías utilizadas

### Frontend

- HTML5.
- CSS3.
- JavaScript ES Modules.
- SVG.
- Web App Manifest.
- Service Worker.

### Servicios de Firebase

- Firebase Authentication.
- Cloud Firestore.
- Firebase Hosting opcional.

### Almacenamiento local

- IndexedDB.
- LocalStorage.
- Cache Storage.

No se requiere Firebase Storage para guardar fotografías.

---

## Estructura del proyecto

Todos los archivos se encuentran en la raíz.

    ServiTime/
    |
    |-- index.html
    |-- styles.css
    |-- responsive.css
    |
    |-- app.js
    |-- config.js
    |-- utils.js
    |-- ui.js
    |
    |-- firebase.js
    |-- auth.js
    |-- database.js
    |
    |-- inicio.js
    |-- checador.js
    |-- asistencias.js
    |-- bitacora.js
    |-- calendario.js
    |-- institucion.js
    |-- expediente.js
    |-- estadisticas.js
    |-- reportes.js
    |-- evidencias.js
    |-- notificaciones.js
    |-- configuracion.js
    |-- respaldos.js
    |
    |-- manifest.json
    |-- sw.js
    |
    |-- firestore.rules
    |-- firestore.indexes.json
    |-- firebase.json
    |
    |-- README.md
    |-- .gitignore
    |
    |-- logo.png
    |-- logo-dark.png
    |-- favicon.png
    |-- icon-192.png
    |-- icon-512.png

---

## Configuración de Firebase

Proyecto:

    servitime-d437a

Servicios requeridos:

1. Firebase Authentication.
2. Autenticación anónima habilitada.
3. Cloud Firestore.
4. Reglas de seguridad publicadas.
5. Aplicación web registrada.

La configuración del SDK se encuentra en firebase.js.

No se deben incluir credenciales de cuentas de servicio, claves privadas ni archivos administrativos en el repositorio.

---

## Estructura de Cloud Firestore

    usuarios/
        {uid}/
            expediente/
                principal

            institucion/
                principal

            configuracion/
                general

            jornadas/
                activa

            asistencias/
                {id}

            bitacora/
                {id}

            calendario/
                {id}

            notificaciones/
                {id}

Cada usuario autenticado dispone de un espacio personal identificado mediante su UID.

---

## Autenticación

ServiTime utiliza autenticación anónima de Firebase.

No requiere:

- Correo electrónico.
- Contraseña.
- Formulario de registro.
- Pantalla de inicio de sesión.

La sesión se conserva mediante la persistencia local del navegador.

IMPORTANTE:

Una sesión anónima no constituye una cuenta recuperable mediante correo electrónico.

Si se eliminan los datos del navegador, se cambia de dispositivo o se pierde la sesión, puede generarse un UID diferente.

Se recomienda exportar respaldos periódicamente.

---

## Instalación para desarrollo

### Requisitos

- Computadora con navegador moderno.
- Editor de código.
- Servidor HTTP local.
- Conexión a Internet para la primera ejecución.
- Proyecto Firebase configurado.

### Visual Studio Code

1. Abrir la carpeta ServiTime.
2. Instalar la extensión Live Server.
3. Abrir index.html.
4. Seleccionar Open with Live Server.
5. Esperar la inicialización de Firebase.
6. Verificar el funcionamiento de los módulos.

No abrir index.html directamente mediante file://, ya que los módulos JavaScript y el Service Worker requieren un entorno web adecuado.

---

## Publicación mediante GitHub Pages

1. Crear un repositorio de GitHub.
2. Subir los archivos públicos del proyecto.
3. Abrir Settings.
4. Seleccionar Pages.
5. Elegir Deploy from a branch.
6. Seleccionar la rama main.
7. Seleccionar la carpeta raíz.
8. Guardar la configuración.
9. Esperar la publicación.
10. Abrir la dirección HTTPS generada.

No subir respaldos, fotografías personales, credenciales privadas ni documentos del servicio social.

La configuración firebase.json no se aplica automáticamente en GitHub Pages.

---

## Firebase Hosting opcional

El proyecto incluye firebase.json para permitir su publicación mediante Firebase Hosting.

Esta modalidad requiere configurar las herramientas de despliegue correspondientes.

Firebase Hosting no es obligatorio para utilizar ServiTime.

---

## Instalación como aplicación

### Computadora

1. Abrir ServiTime desde un navegador compatible.
2. Buscar la opción Instalar aplicación.
3. Confirmar la instalación.
4. Abrir ServiTime desde el escritorio o menú de aplicaciones.

### Android

1. Abrir ServiTime desde Chrome.
2. Abrir el menú del navegador.
3. Seleccionar Instalar aplicación o Agregar a pantalla de inicio.
4. Confirmar.

### iPhone o iPad

1. Abrir ServiTime desde Safari.
2. Seleccionar Compartir.
3. Elegir Agregar a pantalla de inicio.
4. Confirmar.

Las opciones pueden variar según el navegador y el sistema operativo.

La instalación requiere los recursos gráficos y el manifiesto correspondientes.

---

## Funcionamiento sin conexión

ServiTime utiliza un Service Worker para conservar los recursos de la interfaz.

Cloud Firestore administra su propia persistencia local.

IndexedDB permite almacenar fotografías en el dispositivo.

Después de una primera ejecución correcta, algunas funciones pueden estar disponibles sin Internet.

Las operaciones que requieren transacciones, autenticación inicial o sincronización pueden necesitar conexión.

El registro de entrada y salida, la restauración de respaldos y otras operaciones protegidas requieren Internet en esta versión.

La disponibilidad sin conexión debe verificarse durante las pruebas.

---

## Control de horas

Meta:

    480 horas

Unidad interna:

    Segundos

Equivalencia:

    480 horas = 28,800 minutos
    480 horas = 1,728,000 segundos

Estados de asistencia:

- Pendiente.
- Acreditada.
- No acreditada.

Únicamente las horas marcadas como acreditadas contribuyen al porcentaje de cumplimiento.

Las acreditaciones realizadas en ServiTime son registros personales y requieren validación institucional para tener carácter oficial.

---

## Sistema de logros

| Porcentaje | Horas | Logro |
|------------|-------|-------|
| 10% | 48 | Primer avance |
| 25% | 120 | Un cuarto del camino |
| 50% | 240 | Mitad del servicio social |
| 75% | 360 | Recta final |
| 90% | 432 | Casi lo logras |
| 100% | 480 | Servicio social completado |

---

## Identidad visual

Paleta principal:

- Verde institucional: #064E3B
- Verde esmeralda: #10B981
- Fondo claro: #F1F5F9
- Fondo oscuro: #0F172A

Características:

- Diseño adaptable.
- Navegación lateral.
- Navegación móvil.
- Tarjetas informativas.
- Gráficas.
- Tema claro y oscuro.
- Iconografía SVG.
- Interfaz en español.

---

## Evidencias fotográficas

Formatos admitidos:

- JPEG.
- PNG.
- WEBP.

Configuración:

- Tamaño máximo de entrada: 10 MB.
- Ancho máximo optimizado: 1920 px.
- Alto máximo optimizado: 1920 px.
- Calidad JPEG: 82%.

Las imágenes se comprimen antes de almacenarse.

Las fotografías no se sincronizan automáticamente entre dispositivos.

El almacenamiento disponible depende del navegador y del dispositivo.

Evitar almacenar imágenes de documentos confidenciales o personas sin autorización.

---

## Seguridad y privacidad

ServiTime implementa:

- Autenticación anónima.
- Separación de datos mediante UID.
- Reglas de seguridad de Firestore.
- Validación de formularios.
- Validación de archivos JSON.
- Protección de textos dinámicos.
- Confirmaciones antes de eliminar información.
- Protección contra fórmulas introducidas en archivos CSV.

Las reglas de Firestore permiten que cada usuario gestione sus propios registros.

El sistema no sustituye un mecanismo institucional de auditoría o acreditación.

---

## Respaldos

Formato:

    JSON

Identificador:

    servitime-backup

Versión del formato:

    1

Tamaño máximo admitido:

    100 MB

Los respaldos incluyen:

- Expediente.
- Institución.
- Asistencias.
- Actividades.
- Eventos.
- Notificaciones.
- Configuración.
- Evidencias fotográficas.

La restauración combina registros por identificador.

Las jornadas activas antiguas no se restauran.

La restauración no es atómica y puede quedar incompleta si ocurre una interrupción.

Los respaldos contienen información personal y no están cifrados.

---

## Mantenimiento

Antes de publicar una nueva versión:

1. Revisar los cambios realizados.
2. Verificar los módulos JavaScript.
3. Comprobar las reglas de Firestore.
4. Actualizar la versión de APP_CONFIG.
5. Actualizar APP_VERSION en sw.js.
6. Revisar los nombres de caché.
7. Verificar el manifiesto.
8. Probar la interfaz móvil.
9. Probar exportación y restauración.
10. Generar un respaldo de seguridad.

---

## Solución de problemas

### La aplicación no carga

- Verificar la conexión a Internet.
- Abrir mediante Live Server o HTTPS.
- Revisar la consola del navegador.
- Comprobar las importaciones JavaScript.
- Verificar la configuración de Firebase.
- Revisar la autenticación anónima.

### Error de permisos

- Comprobar que exista una sesión autenticada.
- Revisar el UID.
- Verificar las reglas publicadas en Firestore.

### Los cambios no aparecen

- Guardar todos los archivos.
- Recargar la página.
- Revisar la versión del Service Worker.
- Comprobar si existe una actualización pendiente.
- Revisar la caché sin eliminar los datos personales.

### Las fotografías no aparecen

- Verificar que se utiliza el mismo navegador.
- Verificar el origen web y el UID.
- Comprobar IndexedDB.
- Restaurar un respaldo si es necesario.

### Se perdió la sesión

- No eliminar otros datos del navegador.
- Verificar si existe un respaldo.
- Restaurar la información en la nueva sesión.

---

## Pruebas antes de liberar la versión 1.0

- [ ] Inicialización correcta de Firebase.
- [ ] Persistencia de autenticación.
- [ ] Navegación entre módulos.
- [ ] Registro de entrada y salida.
- [ ] Registro de descansos.
- [ ] Asistencias manuales.
- [ ] Acreditación de horas.
- [ ] Edición y eliminación.
- [ ] Bitácora de actividades.
- [ ] Calendario.
- [ ] Expediente.
- [ ] Información institucional.
- [ ] Estadísticas.
- [ ] Reportes CSV.
- [ ] Impresión y PDF.
- [ ] Carga de fotografías.
- [ ] Compresión de imágenes.
- [ ] Notificaciones automáticas.
- [ ] Configuración de horarios.
- [ ] Tema claro y oscuro.
- [ ] Exportación de respaldos.
- [ ] Restauración de respaldos.
- [ ] Diseño adaptable.
- [ ] Instalación PWA.
- [ ] Funcionamiento sin conexión.
- [ ] Seguridad entre usuarios.

---

## Limitaciones

ServiTime es una herramienta de control personal.

No representa una plataforma oficial de ninguna institución educativa.

Los reportes y las horas registradas requieren revisión y validación de los responsables correspondientes.

La disponibilidad de los servicios depende de Firebase, del navegador y de las condiciones de conectividad.

---

## Créditos

Proyecto: ServiTime

Desarrollador: Miguel Ángel Ortega Pérez

Versión inicial: 1.0.0

Año: 2026

---

## Derechos de autor

Copyright 2026 Miguel Ángel Ortega Pérez.

Todos los derechos reservados.

No se concede una licencia de distribución o modificación a terceros mediante este documento.

---

**ServiTime**

**Cada hora cuenta, cada servicio transforma.**
