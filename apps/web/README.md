# Ìlera web

The patient app for Ìlera, a hospital system built for Nigerian hospitals.
This first slice covers sign in, home, booking a visit (department, doctor,
time) and the confirmation.

Built with Vite, React 19, TypeScript, Tailwind CSS 4, React Router and
TanStack Query. The shared design system (colours, type, the Adire pattern)
is in `packages/ui`.

## Run it

```bash
pnpm install        # from the repo root
pnpm dev            # http://localhost:5180
```

By default it runs in **demo mode**: the data lives in the browser and you can
sign in with the "Use the demo patient" button. No backend needed.

### Against the Spring Boot API

```bash
cp .env.example .env   # set VITE_API_MODE=live
pnpm dev
```

The dev server forwards `/api` to `API_TARGET` (default `http://localhost:8080`),
so the backend needs no CORS setup.

Sign in with the test patient from the API's dev seed (see the root README).

## Layout

```text
src/
  app/          router, not found
  components/   app-only layout (Screen)
  features/     auth, home, booking: screens and their data hooks
  lib/          config, Lagos time helpers, API client (demo and live)
```
