# Biblioteca UTR

Aplicación móvil para consultar el catálogo de una biblioteca universitaria, iniciar sesión, registrarse, revisar los detalles de los libros y solicitar préstamos.

Desarrollada con React Native y Expo, e integrada con una API REST mediante autenticación JWT.

Proyecto integrador de Ingeniería en Desarrollo y Gestión de Software (IDGS), 9.º cuatrimestre de la Universidad Tecnológica El Retoño, para las asignaturas Desarrollo para Dispositivos Inteligentes y Desarrollo Web Integral.

<p align="center">
  <img src="./assets/biblioteca-hero.png" alt="Portada de Biblioteca UTR" width="260">
</p>

## Funcionalidades

- Inicio de sesión y registro de usuarios.
- Consulta del catálogo completo de libros.
- Búsqueda de libros por título, autor o ISBN.
- Filtrado por categorías.
- Consulta de información detallada de cada libro.
- Solicitud de préstamos con fecha estimada de devolución.
- Consulta de préstamos activos o pendientes.
- Actualización de listas mediante pull-to-refresh.
- Almacenamiento seguro del token JWT y los datos del usuario.
- Resolución de portadas mediante la información de la API, Open Library y Google Books.

## Tecnologías

- Expo SDK 58
- React Native 0.88
- React 19
- TypeScript
- React Navigation:
  - Stack Navigator
  - Bottom Tabs Navigator
- Expo Secure Store
- Expo Linear Gradient
- Expo Image
- Expo Vector Icons
- EAS Build

## Requisitos

- Node.js 20 o superior recomendado.
- npm.
- Android Studio y un emulador Android, o un dispositivo físico con Expo Go.
- Acceso a la API configurada en las variables de entorno.

## Instalación

1. Clona el repositorio:

```bash
git clone https://github.com/RosarioBrionesVela/sistema-biblioteca-utr-movil.git
cd sistema-biblioteca-utr-movil
```

2. Instala las dependencias:

```bash
npm install
```

3. Crea el archivo de entorno:

```bash
cp .env.example .env
```

En PowerShell puedes usar:

```powershell
Copy-Item .env.example .env
```

4. Configura las variables:

```env
EXPO_PUBLIC_API_URL=https://tu-api.example.com
EXPO_PUBLIC_API_APP_TOKEN=tu_token_de_aplicacion
```

- `EXPO_PUBLIC_API_URL`: URL base de la API REST.
- `EXPO_PUBLIC_API_APP_TOKEN`: token enviado por el encabezado `x-api-token`.

No publiques el archivo `.env` ni sus credenciales reales.

## Ejecución

Iniciar el servidor de desarrollo:

```bash
npm start
```

Iniciar directamente en Android:

```bash
npm run android
```

Iniciar la versión web:

```bash
npm run web
```

Desde la terminal de Expo puedes elegir abrir la aplicación en un emulador, un dispositivo físico o Expo Go.

## Scripts disponibles

| Comando | Descripción |
|---|---|
| `npm start` | Inicia el servidor de desarrollo de Expo. |
| `npm run android` | Compila y ejecuta la aplicación en Android. |
| `npm run web` | Inicia la aplicación web. |
| `npm run lint` | Ejecuta Expo lint. |
| `npm run reset-project` | Ejecuta el script de reinicio incluido por Expo. |

## Integración con la API

El cliente HTTP se encuentra en [src/services/api.ts](./src/services/api.ts). Añade el token JWT, cuando exista, al encabezado `Authorization` y el token de aplicación al encabezado `x-api-token`.

Endpoints utilizados por la aplicación:

| Método | Endpoint | Uso |
|---|---|---|
| `POST` | `/api/auth/login` | Iniciar sesión |
| `POST` | `/api/auth/register` | Registrar una cuenta |
| `GET` | `/api/books` | Obtener el catálogo |
| `GET` | `/api/loans/books` | Obtener préstamos del usuario |
| `POST` | `/api/loans/books` | Registrar una solicitud de préstamo |

El token JWT se conserva con Expo Secure Store en la clave `user_jwt_token`. Los datos básicos del usuario se guardan en `usuario`.

El cliente HTTP envía `x-api-token` y `Authorization: Bearer <user_jwt_token>` en las solicitudes. Ante una respuesta `401`, elimina el token de usuario almacenado y ante `403` muestra el correspondiente mensaje de acceso restringido.

## Navegación

La aplicación utiliza navegación declarativa de React Navigation:

- **Login:** inicio de sesión.
- **Registro:** creación de cuenta.
- **Principal:** navegación por pestañas.
  - **Inicio:** catálogo, categorías y búsqueda.
  - **Préstamos:** préstamos asociados al usuario.
- **Detalle:** información del libro y solicitud de préstamo.

La configuración principal se encuentra en [src/navigation/AppNavigator.tsx](./src/navigation/AppNavigator.tsx).

Las pantallas exclusivas de administración quedaron excluidas del alcance final por autorización del profesor: no forman parte de esta entrega de aplicación móvil.

## Estructura del proyecto

```text
.
├── assets/                 Recursos gráficos e ilustraciones
├── android/                Proyecto nativo generado para Android
├── src/
│   ├── navigation/         Configuración de navegación
│   ├── screens/            Pantallas de la aplicación
│   ├── services/           Cliente de comunicación con la API
│   ├── components/         Componentes reutilizables
│   ├── context/            Contextos de React
│   ├── hooks/              Hooks personalizados
│   └── utils/              Utilidades compartidas
├── App.tsx                 Componente raíz
├── app.json                Configuración de Expo
├── eas.json                Perfiles de compilación EAS
├── index.ts                Punto de entrada
└── package.json            Dependencias y scripts
```

## Compilación con EAS

La configuración de EAS permite desarrollar y generar versiones internas, pero el entregable obligatorio del proyecto debe ser compilado localmente, sin EAS Build en la nube.

## Compilación local del APK

La generación del instalable debe realizarse con Expo CLI y Android Gradle:

1. Instala las dependencias y genera la configuración nativa:

```bash
npm install
npx expo prebuild --platform android
```

2. Con Android SDK configurado, genera el APK desde la carpeta `android`:

```bash
cd android
./gradlew assembleRelease
```

En Windows, PowerShell también puede ejecutar el wrapper con:

```powershell
.\gradlew.bat assembleRelease
```

El APK generado se encontrará normalmente en:

```text
android/app/build/outputs/apk/release/app-release.apk
```

Antes de entregar el archivo instalable, verifica que la API siga disponible desde el dispositivo o emulador y que las variables de entorno de producción estén configuradas.

## Diseño de interfaz

El prototipo móvil compartido en Figma debe incluir las pantallas de inicio de sesión, registro, catálogo, detalle de préstamo y préstamos del usuario.

Figma: https://www.figma.com/design/B8C6pU0ua12ZREYrh9W2i7/PROTOTIPOS_BIBLIOTECA?t=henyfKbsA5DonluP-1

## GitFlow

El historial del repositorio debe organizarse con las siguientes ramas:

- `main`: versión estable entregada.
- `develop`: integración de funcionalidades.
- `feature/*`: desarrollo de nuevas funciones.
- `fix/*`: correcciones.

Los cambios deben integrarse mediante Pull Requests revisables y commits atomizados.

## Validación

Antes de entregar cambios, ejecuta:

```bash
npm run lint
npx tsc --noEmit
```

## Licencia

Este proyecto incluye un archivo [LICENSE](./LICENSE). Consulta ese archivo para conocer los términos aplicables.
