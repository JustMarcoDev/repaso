# Repaso 📚

App móvil para estudiar: organiza tus asignaturas, guarda apuntes, memoriza con **flashcards de repetición espaciada**, concéntrate con un **Pomodoro** y sigue tu progreso con estadísticas y rachas. Funciona sin conexión: todos los datos se guardan en el dispositivo.

> Nombre provisional. Proyecto de portafolio hecho con React Native + Expo.

## Funciones

- **Asignaturas** con icono (más de 50) y color (24) a elegir.
- **Temas o bloques** opcionales dentro de cada asignatura, cada uno con sus **PDFs**, **notas** y **tarjetas**, y repaso por tema. Lo que no tiene tema queda en «General».
- **PDFs** guardados dentro de la app y abiertos con el visor del móvil.
- **Notas** con búsqueda.
- **Flashcards** con un algoritmo de repetición espaciada (variante de SM-2, como Anki): cada respuesta (*Otra vez / Difícil / Bien / Fácil*) decide cuándo vuelve la tarjeta.
- **Repaso** diario, por asignatura o por tema, con límite configurable de tarjetas nuevas al día.
- **Enfoque** en tres modos:
  - **Pomodoro** (cuenta atrás) con estudio y descanso.
  - **Cronómetro**: al pausar, pregunta si vas a descansar, solo pausas o terminas la sesión.
  - **Tiempo**: la hora local siempre a la vista (reloj analógico, digital o minimalista) y un contador desde que empiezas hasta que detienes, con un aviso del tipo «Has estudiado 3 h 52 min». Se puede poner a pantalla completa y girar en horizontal.
  El tiempo se calcula con marcas de tiempo, así que es correcto aunque se bloquee la pantalla, y el estado sobrevive al cierre de la app.
- **Progreso**: racha actual y mejor racha, minutos por asignatura (últimos 7 días), estado de las tarjetas y calendario de actividad.
- **Perfil** con nombre y avatar, resumen de estadísticas y 15 **logros** con progreso.
- **Recordatorio diario** con notificaciones locales.
- Modo claro y oscuro automático, transiciones animadas y pestañas nativas.

## Tecnología

| | |
|---|---|
| Framework | Expo SDK 58 · React Native 0.88 · React 19 (React Compiler) |
| Lenguaje | TypeScript (estricto) |
| Navegación | Expo Router (pestañas nativas + stack) |
| Datos | SQLite local (`expo-sqlite`) con migraciones versionadas |
| Archivos | `expo-file-system`, `expo-document-picker`, `expo-sharing` |
| Notificaciones | `expo-notifications` (solo locales) |
| Iconos | Material Community Icons (`@expo/vector-icons`) |
| Tests | Jest (`jest-expo`) |

## Estructura

```
src/
  app/            Pantallas (Expo Router: cada archivo es una ruta)
    (tabs)/       Hoy · Asignaturas · Enfoque · Progreso · Perfil
    subject/      Detalle y edición de asignatura
    topic/        Detalle y edición de tema
    note/ card/   Edición de notas y tarjetas
    profile/      Edición del perfil
    review.tsx    Sesión de repaso
    settings.tsx  Ajustes
  components/     Componentes de interfaz reutilizables
  constants/      Tema (colores, espaciados) y catálogos de iconos
  db/             Migraciones y consultas SQLite
  lib/            Lógica pura y testeada: srs (SM-2), pomodoro, logros, fechas/rachas
```

La lógica importante (algoritmo de repaso, temporizador, logros y rachas) está en funciones puras dentro de `src/lib`, separadas de la interfaz y cubiertas por tests.

## Desarrollo

```bash
npm install
npm start          # abre Expo; escanea el QR con la app Expo Go en tu móvil Android
npm test           # tests unitarios
npm run typecheck  # comprobación de tipos
npm run lint
```

También puedes abrir una vista previa en el navegador con `npx expo start --web` (pulsando `w`).

## Publicación (Google Play)

Las builds se generan en la nube con EAS, sin necesidad de Android Studio:

```bash
npx eas-cli@latest build --platform android --profile production
```

Antes de la primera subida hay que confirmar el ID de paquete (`android.package` en `app.json`, ahora `com.repaso.estudio`), porque **no se puede cambiar después**.
