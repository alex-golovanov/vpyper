import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { Buffer } from "node:buffer";

const PY_SERVICE_URL = process.env.PY_SERVICE_URL ?? "http://127.0.0.1:5005";
const PORT = Number(process.env.PORT ?? 8787);

const app = new Hono();

// Simple CORS middleware so browser clients can call this API from the frontend dev server.
app.use("*", async (c, next) => {
  // Handle preflight quickly
  if (c.req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "*",
      },
    });
  }

  await next();
  // Ensure CORS headers are present on all responses
  c.header("access-control-allow-origin", "*");
  c.header("access-control-allow-methods", "GET,POST,OPTIONS");
  c.header("access-control-allow-headers", "*");
  return;
});

app.get("/health", (c) => c.json({ status: "ok" }));

app.post("/api/optimize", async (c) => {
  let file: File | null = null;

  try {
    const form = await c.req.formData();
    const candidate = form.get("file");
    if (candidate instanceof File) {
      file = candidate;
    }
  } catch (error) {
    console.error("Failed to parse upload form data:", error);
  }

  if (!(file instanceof File)) {
    return c.json(
      { error: "Upload field `file` is required." },
      { status: 400 }
    );
  }

  if (!file.type || !file.type.toLowerCase().includes("svg")) {
    return c.json(
      { error: "The uploaded file must be an SVG." },
      { status: 400 }
    );
  }

  const binary = Buffer.from(await file.arrayBuffer());

  let response: Response;
  try {
    const query = new URL(c.req.url).search;
    response = await fetch(`${PY_SERVICE_URL}/optimize${query}`, {
      method: "POST",
      headers: {
        "content-type": file.type || "image/svg+xml",
      },
      body: binary,
    });
  } catch (error) {
    console.error("Python service unreachable:", error);
    return c.json(
      { error: "Python optimization service is offline." },
      { status: 502 }
    );
  }

  // Try to return JSON if the python service returned JSON; otherwise pass through raw text
  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.toLowerCase().includes("application/json");

  if (isJson) {
    let bodyJson: unknown;
    try {
      bodyJson = await response.json();
    } catch (err) {
      console.error("Failed to parse python service JSON response:", err);
      return c.json(
        { error: "Invalid JSON from python optimizer." },
        { status: 502 }
      );
    }

    // Use a raw Response here to avoid TypeScript overload issues with c.json typings
    return new Response(JSON.stringify(bodyJson), {
      status: response.status,
      headers: { "content-type": "application/json" },
    });
  }

  // Non-JSON responses: read text and forward with the original content-type
  const text = await response.text();
  if (!text) {
    console.error("Python service responded with empty payload.");
    return c.json(
      { error: "Python optimizer returned an empty payload." },
      { status: 502 }
    );
  }

  return new Response(text, {
    status: response.status,
    headers: {
      "content-type": contentType || "text/plain",
    },
  });
});

app.get("/api/demo-sequence", (c) =>
  c.json({
    meta: { paths: 1, totalLength: 10, source: "demo" },
    paths: [
      { id: 0, d: "M0 0 L10 10 L20 0", length: 28.28 },
      { id: 1, d: "M20 0 L30 10", length: 14.14 },
    ],
  })
);

serve({
  fetch: app.fetch,
  port: PORT,
  hostname: "127.0.0.1",
});

console.log(`Hono API listening on http://127.0.0.1:${PORT}`);
