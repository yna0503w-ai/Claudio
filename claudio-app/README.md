# Claudio App

Claudio is a local PWA demo for a Japanese-speaking personal AI radio.

## Run

```powershell
cd E:\claudio\claudio-app
npm install
npm run dev
```

- Web: `http://localhost:5174`
- API: `http://localhost:8765`

To open the local frontend in a desktop window while keeping backend logs in the terminal:

```powershell
npm run desktop:dev
```

- Terminal: shows `server`, `web`, and `desktop` process logs.
- Desktop: opens the Claudio window after the local API and Vite server are ready.

Secrets stay in `.env` at the workspace root. The web app never receives provider keys.
