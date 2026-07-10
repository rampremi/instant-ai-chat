import { createFileRoute } from "@tanstack/react-router";

type RateState = { lastAt: number; dayStart: number; dayCount: number };
const RATE = new Map<string, RateState>();
const COOLDOWN_MS = 30_000;
const DAILY_LIMIT = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

function getIp(request: Request): string {
  const h = request.headers;
  return (
    h.get("cf-connecting-ip") ||
    h.get("x-real-ip") ||
    (h.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
    "unknown"
  );
}

function checkRate(ip: string): { ok: true } | { ok: false; status: number; message: string } {
  const now = Date.now();
  const st = RATE.get(ip) ?? { lastAt: 0, dayStart: now, dayCount: 0 };
  if (now - st.dayStart >= DAY_MS) {
    st.dayStart = now;
    st.dayCount = 0;
  }
  if (st.dayCount >= DAILY_LIMIT) {
    const hrs = Math.ceil((DAY_MS - (now - st.dayStart)) / (60 * 60 * 1000));
    return {
      ok: false,
      status: 429,
      message: `Daily limit reached (100 messages). Try again in ~${hrs}h.`,
    };
  }
  const wait = COOLDOWN_MS - (now - st.lastAt);
  if (wait > 0) {
    return {
      ok: false,
      status: 429,
      message: `Please wait ${Math.ceil(wait / 1000)}s before sending another message.`,
    };
  }
  st.lastAt = now;
  st.dayCount += 1;
  RATE.set(ip, st);
  return { ok: true };
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.NVIDIA_API_KEY;
        if (!key) {
          return Response.json({ error: "Server misconfigured" }, { status: 500 });
        }

        let body: { model?: string; messages?: Array<{ role: string; content: string }> };
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        if (!body.model || !Array.isArray(body.messages) || body.messages.length === 0) {
          return Response.json({ error: "Missing model or messages" }, { status: 400 });
        }

        const ip = getIp(request);
        const rate = checkRate(ip);
        if (!rate.ok) {
          return Response.json({ error: rate.message }, { status: rate.status });
        }

        try {
          const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${key}`,
            },
            body: JSON.stringify({
              model: body.model,
              messages: body.messages,
              temperature: 0.7,
              max_tokens: 1024,
              stream: false,
            }),
          });

          if (!res.ok) {
            const text = await res.text();
            return Response.json(
              { error: `Model error (${res.status}): ${text.slice(0, 300)}` },
              { status: res.status },
            );
          }

          const json = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const content = json.choices?.[0]?.message?.content ?? "";
          return Response.json({ content });
        } catch (err) {
          return Response.json(
            { error: err instanceof Error ? err.message : "Upstream request failed" },
            { status: 502 },
          );
        }
      },
    },
  },
});