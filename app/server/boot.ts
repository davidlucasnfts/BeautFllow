import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { rateLimiter } from "hono-rate-limiter";
import * as Sentry from "@sentry/node";
import type { HttpBindings } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router";
import { createContext } from "./context";
import { env } from "./lib/env";
import { getDb } from "./queries/connection";
import { getTheme } from "@contracts/segment-palettes";
import { isAbusiveBatch } from "./lib/batch-guard";

// Sentry — error tracking (só em produção)
if (env.isProduction && process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    tracesSampleRate: 0.1,
  });
}

const app = new Hono<{ Bindings: HttpBindings }>();

// Headers de seguranca
app.use(
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
    },
    xFrameOptions: "DENY",
    xContentTypeOptions: "nosniff",
    referrerPolicy: "strict-origin-when-cross-origin",
  })
);

// CORS — permite apenas origens conhecidas
const productionOrigin = env.corsOrigin
  ? [env.corsOrigin]
  : ["https://studioflow.vercel.app"];

app.use(
  cors({
    origin: env.isProduction
      ? productionOrigin
      : ["http://localhost:3000", "http://localhost:5173"],
    credentials: true,
  })
);

// O app não tem upload de arquivo: 2 MB sobra para qualquer formulário e
// impede requisições gigantes (antes 50 MB levavam milhares de tentativas)
app.use(bodyLimit({ maxSize: 2 * 1024 * 1024 }));

// IP do cliente: na Vercel o x-forwarded-for é definido pela plataforma
// (primeiro valor = cliente). Usa só o primeiro item da lista.
const clientIp = (c: { req: { header: (n: string) => string | undefined } }) =>
  (c.req.header("x-forwarded-for") || "").split(",")[0].trim() ||
  c.req.header("x-real-ip") ||
  "unknown";

// Rate limiting — por IP (100 req/min) e por usuário autenticado (300 req/min)
const ipLimiter = rateLimiter({
  windowMs: 60 * 1000, // 1 minuto
  limit: 100,
  standardHeaders: "draft-6",
  keyGenerator: clientIp,
});

// Resposta em formato de erro tRPC (batch) para o cliente exibir a mensagem
// amigável em vez de "Unexpected token... is not valid JSON"
// (rotas sensíveis chegam sem lote — httpLink — e esperam objeto único)
const trpcError = (
  c: {
    json: (body: unknown, status?: number) => Response;
    req: { query: (k: string) => string | undefined };
  },
  message: string,
  code: "TOO_MANY_REQUESTS" | "BAD_REQUEST",
  httpStatus: 429 | 400
) => {
  const item = {
    error: {
      json: { message, code: -32000, data: { code, httpStatus } },
    },
  };
  return c.json(c.req.query("batch") ? [item] : item, httpStatus);
};

const tooManyRequests = (c: Parameters<typeof trpcError>[0]) =>
  trpcError(
    c,
    "Muitas tentativas. Aguarde 1 minuto e tente novamente.",
    "TOO_MANY_REQUESTS",
    429
  );

// Cada rota sensível tem o PRÓPRIO contador (20/min por IP), para que
// tentativas de login não esgotem o limite do agendamento público e vice-versa.
const strictLimiter = (limit = 20) =>
  rateLimiter({
    windowMs: 60 * 1000,
    limit,
    standardHeaders: "draft-6",
    handler: tooManyRequests,
    // Chave = IP. Nunca o header Authorization (controlado por quem ataca).
    keyGenerator: clientIp,
  });

// Rota sensível só vai SOZINHA: sem isso, um único POST em lote
// (/api/trpc/localAuth.login,localAuth.login,...) levava centenas de
// tentativas e o limite por IP contava como 1.
app.use("/api/trpc/*", async (c, next) => {
  if (isAbusiveBatch(new URL(c.req.url).pathname)) {
    return trpcError(
      c,
      "Requisição inválida. Envie uma tentativa por vez.",
      "BAD_REQUEST",
      400
    );
  }
  await next();
});

app.use("/api/trpc/*", ipLimiter);
app.use("/api/trpc/localAuth.*", strictLimiter());
app.use("/api/trpc/invite.acceptInvite", strictLimiter());
app.use("/api/trpc/public.findClientByPhone", strictLimiter());
// Agendamento público: cada reserva cria agendamento/cliente e dispara push
app.use("/api/trpc/public.book", strictLimiter(5));

// Health check
app.get("/health", async c => {
  try {
    const db = getDb();
    await db.query.users.findFirst({ columns: { id: true } });
    return c.json({ status: "ok", db: "connected", ts: Date.now() }, 200);
  } catch {
    return c.json({ status: "error", db: "disconnected", ts: Date.now() }, 503);
  }
});

// Diagnóstico de notificações push (não expõe chaves, apenas status).
// SÓ em desenvolvimento: em produção é informação desnecessária exposta
// (comprimento/validade das chaves VAPID) sem autenticação.
app.get("/api/push-debug", c => {
  if (env.isProduction) return c.json({ error: "Not Found" }, 404);
  const publicKey = process.env.VAPID_PUBLIC_KEY ?? "";
  const privateKey = process.env.VAPID_PRIVATE_KEY ?? "";
  const subject = process.env.VAPID_SUBJECT ?? "";

  function checkKey(key: string) {
    const cleaned = key.replace(/\s/g, "").replace(/^["']|["']$/g, "").trim();
    try {
      const buffer = Buffer.from(
        cleaned.replace(/-/g, "+").replace(/_/g, "/"),
        "base64"
      );
      return {
        present: true,
        originalLength: key.length,
        cleanedLength: cleaned.length,
        bytes: buffer.length,
        firstByte: buffer[0] ?? null,
        valid: buffer.length === 65 && buffer[0] === 4,
      };
    } catch {
      return {
        present: true,
        originalLength: key.length,
        cleanedLength: cleaned.length,
        bytes: null,
        firstByte: null,
        valid: false,
      };
    }
  }

  return c.json({
    vapidPublicKey: checkKey(publicKey),
    vapidPrivateKey: {
      present: privateKey.length > 0,
      length: privateKey.length,
    },
    vapidSubject: {
      present: subject.length > 0,
      length: subject.length,
      startsWithMailto: subject.startsWith("mailto:"),
    },
    env: env.isProduction ? "production" : "development",
  });
});

// Manifest PWA — ícones são o SÍMBOLO PADRÃO DA MARCA em todos os temas
// (regra: logo não muda por estabelecimento); só o theme_color (tinta do
// navegador) segue o tema. Fica em /api/* porque o rewrite da Vercel só
// encaminha /api/* ao servidor (qualquer outra rota cai no index.html da SPA).
app.get("/api/pwa-manifest", c => {
  const themeParam = c.req.query("theme");
  const theme = themeParam ? getTheme(themeParam) : undefined;
  return c.json({
    name: "StudioFlow",
    short_name: "StudioFlow",
    description:
      "Gestão completa para salões de beleza, barbearias e clínicas de estética",
    lang: "pt-BR",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: theme ? theme.palette.primary : "#eeb014",
    background_color: "#141210",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  });
});

// tRPC handler
app.use("/api/trpc/*", async c => {
  let reported = false;
  const response = await fetchRequestHandler({
    endpoint: "/api/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext,
    // erros de validação e permissão são esperados; só falha do servidor vai
    // para o Sentry (sem dados do usuário, só a rota e a mensagem)
    onError({ error, path }) {
      if (error.code !== "INTERNAL_SERVER_ERROR") return;
      console.error(`[trpc] ${path ?? "?"}:`, error.cause ?? error);
      if (process.env.SENTRY_DSN) {
        Sentry.captureException(error.cause ?? error, {
          tags: { trpcPath: path ?? "unknown" },
        });
        reported = true;
      }
    },
  });
  // na Vercel a função pode congelar logo após responder: envia antes
  if (reported) await Sentry.flush(2000);
  return response;
});

app.all("/api/*", c => c.json({ error: "Not Found" }, 404));

export default app;

if (env.isProduction) {
  const { serve } = await import("@hono/node-server");
  const { serveStaticFiles } = await import("./lib/vite");
  serveStaticFiles(app);

  const port = parseInt(process.env.PORT || "3000");
  serve({ fetch: app.fetch, port }, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}
