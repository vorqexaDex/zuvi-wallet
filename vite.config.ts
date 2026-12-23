import { defineConfig, loadEnv, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { handleFonbnk, type Env } from "./server/fonbnk";
import { handleSolanaRpc } from "./server/solana-rpc";

// Serves /api/solana-rpc during `npm run dev` and `npm run preview`.
function solanaDevApi(env: Env): Plugin {
  const handle: Connect.NextHandleFunction = async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const site = req.headers["sec-fetch-site"];
    const response = await handleSolanaRpc(new Request("http://localhost/api/solana-rpc", {
      method: req.method,
      headers: typeof site === "string" ? { "sec-fetch-site": site } : {},
      body: req.method === "POST" ? Buffer.concat(chunks).toString() : undefined
    }), env);
    res.statusCode = response.status;
    res.setHeader("Content-Type", "application/json");
    res.end(await response.text());
  };
  return {
    name: "solana-dev-api",
    configureServer(server) { server.middlewares.use("/api/solana-rpc", handle); },
    configurePreviewServer(server) { server.middlewares.use("/api/solana-rpc", handle); }
  };
}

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

export default defineConfig(({ mode }) => ({ plugins: [react(), fonbnkDevApi(loadEnv(mode, process.cwd(), "")), solanaDevApi(loadEnv(mode, process.cwd(), ""))] }));
