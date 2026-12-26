import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import { handleFonbnk, type Env } from "./server/fonbnk";
import { handleHistory } from "./server/history";
import { handleProfile } from "./server/profile";

// Serves /api/fonbnk-url during `npm run dev`, using secrets from .env.local.
function fonbnkDevApi(env: Env): Plugin {
  return {
    name: "fonbnk-dev-api",
    configureServer(server) {
      server.middlewares.use("/api/profile", async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const response = await handleProfile(new Request("http://localhost/api/profile", {
          method: req.method,
          headers: { authorization: req.headers.authorization ?? "" },
          body: req.method === "POST" ? Buffer.concat(chunks).toString() : undefined
        }), env);
        res.statusCode = response.status;
        res.setHeader("Content-Type", "application/json");
        res.end(await response.text());
      });

      server.middlewares.use("/api/history", async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const response = await handleHistory(new Request("http://localhost/api/history", {
          method: req.method,
          headers: { authorization: req.headers.authorization ?? "" },
          body: req.method === "POST" ? Buffer.concat(chunks).toString() : undefined
        }), env);
        res.statusCode = response.status;
        res.setHeader("Content-Type", "application/json");
        res.end(await response.text());
      });

      server.middlewares.use("/api/fonbnk-url", async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const response = await handleFonbnk(new Request("http://localhost/api/fonbnk-url", {
          method: req.method,
          headers: { authorization: req.headers.authorization ?? "" },
          body: req.method === "POST" ? Buffer.concat(chunks).toString() : undefined
        }), env);
        res.statusCode = response.status;
        res.setHeader("Content-Type", "application/json");
        res.end(await response.text());
      });
    }
  };
}

export default defineConfig(({ mode }) => ({ plugins: [react(), nodePolyfills({ include: ["buffer", "crypto", "stream", "util"] }), fonbnkDevApi(loadEnv(mode, process.cwd(), ""))] }));
