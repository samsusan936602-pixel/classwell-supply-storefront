# Classwell Supply Co.

Next.js 16 App Router storefront running on the Node.js runtime with dynamic server rendering.

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Node.js server

```bash
npm run build
npm run start
```

`next start` serves the `.next` build and is required in production. The storefront is not configured with `output: "export"` and does not use the former `out/` directory. The `/api/health` route returns a non-cached runtime health response.

The minimum Node.js version for the installed Next.js release is 20.9. Copy `.env.example` to the deployment environment and supply verified legal and support values before running the production launch gate.

## Verification

```bash
npm run verify
npm run test:e2e
```

`npm run test:e2e` first builds the application, starts the production Node.js server on port 4173, and runs the desktop and mobile browser suites.
