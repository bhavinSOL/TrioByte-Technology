import type { Plugin } from "vite";
import submit from "../api/submit";

// Vite's frontend server does not run Vercel functions automatically.
export function localFormApi(): Plugin {
  return {
    name: "local-form-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.split("?")[0] !== "/api/submit") return next();
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");
        const address = req.socket.remoteAddress;
        if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address || "")) {
          res.statusCode = 403;
          return res.end(JSON.stringify({ error: "The development form API accepts local requests only." }));
        }
        const origin = req.headers.origin;
        if (origin) {
          try {
            if (new URL(origin).host !== req.headers.host) throw new Error("Origin mismatch");
          } catch {
            res.statusCode = 403;
            return res.end(JSON.stringify({ error: "Invalid request origin." }));
          }
        }
        try {
          const chunks: Buffer[] = [];
          let size = 0;
          for await (const chunk of req) {
            const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            size += bytes.length;
            if (size > 3 * 1024 * 1024) {
              res.statusCode = 413;
              return res.end(JSON.stringify({ error: "Upload a resume smaller than 2 MB." }));
            }
            chunks.push(bytes);
          }
          const response = {
            setHeader(name: string, value: string) { res.setHeader(name, value); },
            status(code: number) { res.statusCode = code; return this; },
            json(body: unknown) { res.end(JSON.stringify(body)); },
          };
          await submit({ method: req.method, headers: req.headers, body: Buffer.concat(chunks).toString("utf8") }, response);
        } catch {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: "Local form API failed. Check your development server configuration." }));
        }
      });
    },
  };
}
