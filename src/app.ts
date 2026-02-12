import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";

/**
 * Build and configure the Fastify application.
 * Routes and plugins will be registered from separate modules.
 */
export function buildApp(options: FastifyServerOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: true,
    ...options,
  });

  // Healthcheck endpoint (useful for uptime checks and local testing)
  app.get("/health", async () => {
    return { status: "ok" };
  });

  // TODO: register routes (users, webhooks, checkout, dashboard) in later tasks.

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

