# NominaFlow — Mi Administrativo

Aplicación de gestión administrativa para autónomos y freelancers, dividida en:

- `server/` — Backend API en **Next.js (App Router) + Prisma + MySQL (XAMPP)**
- `client/` — App móvil y web en **React Native (Expo + TypeScript)**
- `designs/` — Diseños de referencia de las pantallas

> **Nota para Windows PowerShell:** si `npm` o `npx` muestra un error de política de ejecución de scripts (`npm.ps1`), usa `npm.cmd` y `npx.cmd` en su lugar.

---

## 1. Requisitos previos

1. **Node.js** instalado.
2. **XAMPP** con el servicio **MySQL** iniciado desde el *XAMPP Control Panel*.

---

## 2. Levantar el Backend (`server/`)

```powershell
cd server
```

1. **Instalar dependencias** (solo la primera vez):
   ```powershell
   npm.cmd install
   ```
2. **Configurar variables de entorno**: revisa `server/.env` (por defecto usa MySQL de XAMPP `mysql://root:@localhost:3306/nominaflow`).
3. **Generar cliente de Prisma y crear las tablas en MySQL**:
   ```powershell
   npm.cmd run db:generate
   npm.cmd run db:push
   ```
4. **Arrancar el servidor en desarrollo**:
   ```powershell
   npm.cmd run dev
   ```

- API disponible en: `http://localhost:3000/api`
- Comprobación de estado y conexión a MySQL: `http://localhost:3000/api/health`
- Panel visual de la base de datos (Prisma Studio):
  ```powershell
  npm.cmd run db:studio
  ```

---

## 3. Levantar el Cliente (`client/`)

En una **segunda terminal**:

```powershell
cd client
```

1. **Instalar dependencias** (solo la primera vez):
   ```powershell
   npm.cmd install
   ```
2. **Configurar la URL del backend** en `client/.env`:
   - Navegador web / iOS Simulator: `EXPO_PUBLIC_API_URL=http://localhost:3000/api`
   - Emulador Android: `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api`
   - Móvil físico con Expo Go: `EXPO_PUBLIC_API_URL=http://<TU_IP_LOCAL>:3000/api`
3. **Arrancar Expo**:
   ```powershell
   npm.cmd start
   ```

También puedes abrir una plataforma directamente:

```powershell
npm.cmd run web       # Abrir en navegador
npm.cmd run android   # Abrir en emulador Android
npm.cmd run ios       # Abrir en simulador iOS (requiere macOS)
```
