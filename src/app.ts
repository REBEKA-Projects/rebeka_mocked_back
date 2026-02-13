import Fastify, {
  type FastifyInstance,
  type FastifyServerOptions,
} from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyRequestLogger from "@mgcrea/fastify-request-logger";
import { getEnv } from "./config/env";
import { AppError } from "./domain/errors";
import { usersRoutes } from "./routes/users.routes";
import { webhooksRoutes } from "./routes/webhooks.routes";
import { checkoutRoutes } from "./routes/checkout.routes";
import { dashboardRoutes } from "./routes/dashboard.routes";
import { mockRoutes } from "./routes/mock.routes";
import { internalRoutes } from "./routes/internal.routes";

/**
 * Build and configure the Fastify application.
 * Routes and plugins will be registered from separate modules.
 */
export function buildApp(options: FastifyServerOptions = {}): FastifyInstance {
  const app = Fastify({
    logger:
      process.env.NODE_ENV === "production"
        ? true
        : {
            level: "debug",
            transport: {
              target: "@mgcrea/pino-pretty-compact",
              options: {
                translateTime: "HH:MM:ss Z",
                ignore: "pid,hostname",
              },
            },
          },
    ...options,
  });

  // Map AppError (and subclasses) to HTTP response
  app.setErrorHandler((err, _request, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({
        code: err.code,
        message: err.message,
        ...(err.details !== undefined && { details: err.details }),
      });
    }
    throw err;
  });

  // CORS: allow frontend on different origin. In dev all origins; in prod use ALLOWED_ORIGINS.
  const { MODE, ALLOWED_ORIGINS } = getEnv();
  const corsOrigin =
    MODE === "dev"
      ? true
      : ALLOWED_ORIGINS
        ? ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

  app.register(fastifyCors, {
    origin: corsOrigin,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Mock-User-Id",
      "X-Mock-Wallet",
      "X-API-Key",
      "Idempotency-Key",
      "Stripe-Signature",
    ],
    credentials: true,
  });

  // Compact, colored request logs in development
  app.register(fastifyRequestLogger);

  // Healthcheck endpoint (useful for uptime checks and local testing)
  app.get("/health", async () => {
    return { status: "ok" };
  });

  // Routes
  app.register(usersRoutes);
  app.register(webhooksRoutes, { prefix: "/webhooks" });
  app.register(checkoutRoutes);
  app.register(dashboardRoutes);
  app.register(mockRoutes, { prefix: "/mock" });
  app.register(internalRoutes, { prefix: "/internal" });

  return app;
}

// Allow running the server directly with `node dist/app.js` (once compiled)
if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const host = "0.0.0.0";

  const app = buildApp();

  app
    .listen({ port, host })
    .then(() => {
      app.log.info(`Server listening on http://${host}:${port}`);
    })
    .catch((err) => {
      app.log.error(err, "Error starting server");
      process.exit(1);
    });
}

