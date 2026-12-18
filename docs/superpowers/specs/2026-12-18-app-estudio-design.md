# App de estudio: diseño

Fecha: 2026-12-18
Estado: borrador pendiente de aprobación

> Las decisiones marcadas como **[decisión de Claude]** las propuso Claude y el usuario todavía no las ha confirmado explícitamente.

## 1. Intención y por qué

El usuario quiere una app móvil que ayude a estudiar, publicada en Google Play. Su propósito principal es **servir de pieza de portafolio**, así que tiene que:

- Funcionar de verdad y estar publicada (enlace real a Play Store).
- Mostrar habilidades técnicas visibles: un algoritmo real (repetición espaciada), base de datos local, notificaciones, gráficas, buen diseño y tests.
- Ser abarcable por una sola persona.

Idea elegida por el usuario: app de estudio "todo en uno" ligera que combina **asignaturas con apuntes, flashcards con repetición espaciada, temporizador Pomodoro y estadísticas**.

Público: **estudiantes en general** (instituto/universidad, cualquier asignatura). **[decisión de Claude]**: el usuario no ha concretado; si fuera para idiomas u oposiciones, habría que revisar las prioridades.

**[decisión de Claude]** En Play Console se declara como público objetivo **13 años o más**. Así la app no entra en la política de Familias de Google (para menores de 13), que exige requisitos más estrictos.

## 2. Objetivos

- El usuario organiza su estudio por **asignaturas**.
- Cada asignatura tiene **apuntes** (texto) y **flashcards** (anverso/reverso).
- Un **modo repaso** diario muestra las tarjetas que tocan hoy según un algoritmo de repetición espaciada.
- Un **Pomodoro** vinculado a una asignatura registra el tiempo estudiado.
- Las **estadísticas** muestran la racha de días, los minutos por asignatura y las tarjetas dominadas.
- Una **notificación diaria** recuerda las tarjetas pendientes.
- **Funciona sin conexión**: todo se guarda en el dispositivo.
- Queda **publicada en Google Play** (Android).

## 3. No objetivos (fuera de esta versión)

- Cuentas de usuario, inicio de sesión o sincronización en la nube.
- Generación de contenido con IA.
- Publicación en la App Store de Apple. El código será compatible con iOS, pero publicar ahí cuesta 99 USD al año y requiere un Mac o un servicio de compilación en la nube.
- Anuncios, compras dentro de la app o suscripciones.
- Compartir mazos entre usuarios.
- Imágenes, audio o formato enriquecido en las flashcards.

## 4. Anti-objetivos (sería un fracaso aunque "funcione")

- **Que el usuario pierda sus datos** (tarjetas, apuntes, historial).
- Que necesite internet para lo básico.
- Que recoja datos personales: complicaría la política de privacidad y el formulario de seguridad de datos de Google Play.
- Que parezca una plantilla genérica: para un portafolio, el diseño cuenta.
- Que el Pomodoro marque mal el tiempo si se bloquea la pantalla o se cambia de app.

## 5. Restricciones

- **Entorno**: Windows 11, con Node 24, npm, Java 21 y Git. No hay Android Studio ni SDK de Android. El desarrollo debe funcionar sin ellos: se prueba en un móvil real con Expo Go o una build de desarrollo, y se compila en la nube con EAS Build.
- **Google Play**:
  - Pago único de 25 USD por la cuenta de desarrollador.
  - Las cuentas personales nuevas deben pasar una **prueba cerrada con 12 testers como mínimo durante 14 días seguidos** antes de publicar en producción. Esto condiciona el calendario.
  - Se exige una **URL de política de privacidad**, aunque la app no recoja datos.
  - Hay que rellenar el formulario de seguridad de datos y la clasificación de contenido.
  - Recursos de la ficha: icono de 512×512, imagen destacada de 1024×500 y capturas de pantalla.
  - Hay que cumplir el nivel de API de destino que exija Google en ese momento; Expo lo gestiona con su SDK actual.
- **Coste cero aparte de los 25 USD**: sin servidores. EAS Build tiene plan gratuito (con cola).

## 6. Enfoques considerados

| Enfoque | Ventajas | Inconvenientes |
|---|---|---|
| **React Native + Expo (TypeScript)** ✅ elegido | Arranca ya con Node; se prueba en el móvil por QR; compila en la nube (sin Android Studio); multiplataforma; TypeScript sirve también para web | Algo menos de rendimiento que Flutter en animaciones intensas (irrelevante aquí) |
| Flutter (Dart) | Rendimiento y UI excelentes; multiplataforma | Hay que instalar Flutter y Android Studio; Dart casi solo se usa en Flutter |
| Kotlin + Jetpack Compose | Nativo y oficial de Google | Solo Android; necesita Android Studio; el camino más lento |

**Elegido por el usuario: React Native + Expo**, por el entorno que ya tiene, la rapidez para empezar y el valor de TypeScript en el portafolio.

## 7. Diseño del producto

### 7.1 Navegación (pestañas inferiores)

```
[ Inicio ]  [ Asignaturas ]  [ Pomodoro ]  [ Estadísticas ]
```

Los ajustes se abren desde un icono en la cabecera de Inicio.

### 7.2 Pantallas

**Inicio (hoy)**
```
¡Hola! 🔥 Racha: 5 días
┌──────────────────────────────┐
│ 23 tarjetas para repasar hoy │
│        [ Empezar repaso ]    │
└──────────────────────────────┘
Hoy has estudiado: 50 min
Asignaturas con repaso pendiente:
 ● Historia (12)   ● Biología (11)
```

**Asignaturas**: lista con nombre, color e icono, junto al número de tarjetas pendientes. Botón "+" para crear.

**Detalle de asignatura**, con dos pestañas:
- *Apuntes*: lista de notas (título y texto plano; se puede buscar). Se pueden crear, editar y borrar.
- *Tarjetas*: lista de flashcards (anverso/reverso). Se pueden crear, editar y borrar. Tiene un botón "Repasar esta asignatura".

**Repaso**
```
        Historia · 4 / 23
┌──────────────────────────────┐
│  ¿En qué año empezó la       │
│  Revolución Francesa?        │
└──────────────────────────────┘
        [ Mostrar respuesta ]
 → tras mostrar:
   1789
[Otra vez] [Difícil] [Bien] [Fácil]
  <1 min     2 d      4 d     9 d
```
Debajo de cada botón se ve el próximo intervalo. Al terminar aparece un resumen de la sesión.

**Pomodoro**
- Selector de asignatura y un temporizador grande (por defecto 25 min de trabajo y 5 de descanso, configurable en Ajustes).
- Botones de iniciar, pausar y saltar.
- Al terminar un bloque de trabajo se guarda una *sesión de estudio* (asignatura, inicio y duración real).
- El tiempo se calcula con marcas de tiempo, no contando "ticks", y se programa una notificación local para el final. Así funciona aunque se bloquee la pantalla.
- **[decisión de Claude]** La notificación de fin es *no exacta*: en segundo plano, Android puede retrasarla un poco. No se piden permisos de alarma exacta (`SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM`) ni se usa un servicio en primer plano, para evitar declaraciones extra ante Google Play. El tiempo registrado es correcto de todos modos. Con la app abierta, el aviso es inmediato (sonido y vibración dentro de la app).

**Estadísticas**
- Racha actual y racha máxima. Un día cuenta si se ha hecho al menos un repaso o una sesión de Pomodoro.
- Gráfica de barras con los minutos estudiados en los últimos 7 días, apilados por asignatura.
- Tarjetas por estado: nuevas, aprendiendo y dominadas (intervalo de 21 días o más).
- Calendario de actividad del último mes, tipo mapa de calor.

**Ajustes**
- Hora del recordatorio diario (activar o desactivar).
- Duraciones del Pomodoro.
- Tema claro, oscuro o automático.
- **Exportar e importar copia de seguridad (JSON)**, para proteger contra la pérdida de datos.
- Enlace a la política de privacidad y versión de la app.

### 7.3 Repetición espaciada

**[decisión de Claude]** Se usa una variante de **SM-2** (el algoritmo clásico de Anki), con 4 respuestas: *Otra vez*, *Difícil*, *Bien* y *Fácil*.

Cada tarjeta guarda: `factor de facilidad` (empieza en 2,5), `intervalo` (en días), `repeticiones`, `fecha del próximo repaso` y `estado` (nueva, aprendiendo o repaso).

- *Otra vez*: la tarjeta vuelve a salir en la misma sesión y las repeticiones se reinician.
- Límite de **20 tarjetas nuevas al día** por defecto (configurable).
- El algoritmo va en un módulo **puro y con tests unitarios**: es la pieza técnica más llamativa del portafolio.

FSRS (el algoritmo más moderno de Anki) queda como posible mejora futura.

### 7.4 Datos (SQLite local)

Entidades:
- `subjects`: id, nombre, color, icono, creado.
- `notes`: id, subject_id, título, cuerpo, creado, actualizado.
- `cards`: id, subject_id, anverso, reverso, campos SM-2, creado.
- `reviews`: id, card_id, fecha, respuesta, intervalo previo, intervalo nuevo. Sirve para el historial y las estadísticas.
- `study_sessions`: id, subject_id, inicio, duración en segundos.
- `settings`: pares clave/valor.

Al borrar una asignatura se borran en cascada sus apuntes, tarjetas, repasos y sesiones, después de pedir confirmación en la interfaz. Las migraciones de esquema deben estar versionadas desde el principio para no romper los datos al actualizar la app.

### 7.5 Idioma y diseño

- Interfaz en **español** **[decisión de Claude]**, con los textos centralizados para poder traducirla al inglés más adelante. Una versión en inglés ayuda en un portafolio internacional.
- Tema claro y oscuro **[decisión de Claude]**.
- Identidad propia: nombre provisional **"Repaso"** **[decisión de Claude, pendiente de que el usuario elija el definitivo]**, paleta de colores e icono propios.

## 8. Tecnología (decidida)

- **Expo** (SDK estable más reciente) con **TypeScript** y **Expo Router** para la navegación.
- **expo-sqlite** para la base de datos local.
- **expo-notifications** para el recordatorio diario y el fin del Pomodoro (solo notificaciones locales, sin servidor push).
- **EAS Build** para generar el `.aab` de Google Play.
- **Jest** para los tests, como mínimo del algoritmo SM-2, del cálculo de rachas y de las estadísticas.
- **Git + GitHub** (repositorio público para el portafolio), con un README que incluya capturas, GIF, arquitectura y enlace a Play Store.

## 9. Fases

0. **Preparación**: fijar el **nombre de la app y el ID de paquete** (por ejemplo `com.<usuario>.repaso`). El ID de paquete **no se puede cambiar** después de subir la primera build a Play, así que va aquí y no en la fase de pulido. Después: crear el proyecto Expo, Git, estructura de carpetas, base de datos y migraciones, tema y navegación por pestañas.
1. **Asignaturas y apuntes**: crear, editar y borrar.
2. **Flashcards y repaso**: algoritmo SM-2 con tests, pantalla de repaso y tarjetas pendientes en Inicio.
3. **Pomodoro**: temporizador fiable, registro de sesiones y notificación de fin.
4. **Estadísticas y recordatorio diario**.
5. **Pulido**: ajustes, copia de seguridad, modo oscuro, icono, pantalla de carga y estados vacíos.
6. **Publicación**:
   - Cuenta de Play Console.
   - Política de privacidad (por ejemplo, en GitHub Pages).
   - Ficha de la tienda.
   - Prueba cerrada con 12 testers durante 14 días.
   - Producción.
   - README del portafolio.

Consejo de calendario: **empezar la prueba cerrada en cuanto la fase 2 esté estable**. Los 14 días corren mientras se terminan las fases 3 a 5, que se suben como actualizaciones a la misma prueba.

## 10. Lo que se deja al criterio de quien lo construya

- Librería de gráficas, gestión de estado (contexto, Zustand…) y si usar un ORM (por ejemplo Drizzle) o SQL directo.
- Estructura exacta de carpetas y componentes.
- Detalles visuales: tipografía, animaciones y paleta concreta, siempre que no parezca una plantilla genérica.
- Valores secundarios del SM-2 (por ejemplo, los pasos de aprendizaje de las tarjetas nuevas), siempre que estén documentados y testeados.
