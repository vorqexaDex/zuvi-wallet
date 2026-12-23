import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { handleFonbnk, type Env } from "./server/fonbnk";
import { handleSolanaRpc } from "./server/solana-rpc";

// Serves /api/fonbnk-url during `npm run dev`, using secrets from .env.local.
function fonbnkDevApi(env: Env): Plugin {
  return {
    name: "fonbnk-dev-api",
    configureServer(server) {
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

function solanaDevApi(env: Env): Plugin {
  return {
    name: "solana-dev-api",
    configureServer(server) {
      server.middlewares.use("/api/solana-rpc", async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const headers = new Headers();
        for (const name of ["host", "origin", "sec-fetch-site", "x-forwarded-host"]) {
          const value = req.headers[name];
          if (typeof value === "string") headers.set(name, value);
        }
        const response = await handleSolanaRpc(new Request("http://localhost/api/solana-rpc", {
          method: req.method, headers, body: req.method === "POST" ? Buffer.concat(chunks).toString() : undefined
        }), env);
        res.statusCode = response.status;
        res.setHeader("Content-Type", "application/json");
        res.end(await response.text());
      });
    }
  };
}

export default defineConfig(({ mode }) => ({ plugins: [react(), fonbnkDevApi(loadEnv(mode, process.cwd(), "")), solanaDevApi(loadEnv(mode, process.cwd(), ""))] }));
