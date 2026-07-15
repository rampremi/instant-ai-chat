import { createFileRoute } from "@tanstack/react-router";
import { fallbackChain, isChatCapable } from "@/lib/nvidia";

type RateState = { lastAt: number; dayStart: number; dayCount: number };
const RATE = new Map<string, RateState>();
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

function checkRate(
  ip: string,
  cooldownMs: number,
  dailyLimit: number,
): { ok: true } | { ok: false; status: number; message: string } {
  const now = Date.now();
  const st = RATE.get(ip) ?? { lastAt: 0, dayStart: now, dayCount: 0 };
  if (now - st.dayStart >= DAY_MS) {
    st.dayStart = now;
    st.dayCount = 0;
  }
  if (st.dayCount >= dailyLimit) {
    const hrs = Math.ceil((DAY_MS - (now - st.dayStart)) / (60 * 60 * 1000));
    return {
      ok: false,
      status: 429,
      message: `Daily limit reached (${dailyLimit} messages). Try again in ~${hrs}h.`,
    };
  }
  const wait = cooldownMs - (now - st.lastAt);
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
        if (!key || key.length < 10) {
          console.error("[chat] NVIDIA_API_KEY missing or invalid");
          return Response.json(
            { error: "AI service is not configured. Please contact the site owner." },
            { status: 503 },
          );
        }

        let body: {
          model?: string;
          messages?: Array<{ role: string; content: string }>;
          proPassword?: string;
          stream?: boolean;
        };
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        if (!body.model || !Array.isArray(body.messages) || body.messages.length === 0) {
          return Response.json({ error: "Missing model or messages" }, { status: 400 });
        }

        const { PRO_PASSWORD, SUPER_KEY, PRO_COOLDOWN_MS, FREE_COOLDOWN_MS, DAILY_LIMIT } =
          await import("../../../config/pro-password");
        const isAdmin =
          typeof body.proPassword === "string" && body.proPassword === SUPER_KEY;
        const isPro =
          !isAdmin &&
          typeof body.proPassword === "string" && body.proPassword === PRO_PASSWORD;
        const cooldownMs = isAdmin ? 0 : isPro ? PRO_COOLDOWN_MS : FREE_COOLDOWN_MS;

        if (!isAdmin) {
          const ip = getIp(request);
          const rate = checkRate(ip, cooldownMs, DAILY_LIMIT);
          if (!rate.ok) {
            return Response.json(
              { error: rate.message, cooldownMs, isPro },
              { status: rate.status },
            );
          }
        }

        const requested = isChatCapable(body.model) ? body.model : "meta/llama-3.3-70b-instruct";
        const candidates = [requested, ...fallbackChain(requested)];
        const wantStream = body.stream !== false;
        let lastStatus = 0;
        let lastText = "";

        for (const model of candidates) {
          // Retry each model up to 2 times on transient (5xx / network) errors.
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              const res = await fetch(
                "https://integrate.api.nvidia.com/v1/chat/completions",
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${key}`,
                    Accept: wantStream ? "text/event-stream" : "application/json",
                  },
                  body: JSON.stringify({
                    model,
                    messages: body.messages,
                    temperature: 0.7,
                    max_tokens: 1024,
                    stream: wantStream,
                  }),
                },
              );

              if (res.ok && !wantStream) {
                const json = (await res.json()) as {
                  choices?: Array<{ message?: { content?: string } }>;
                };
                const content = json.choices?.[0]?.message?.content ?? "";
                return Response.json({ content, model, cooldownMs, isPro, isAdmin });
              }

              if (res.ok && wantStream && res.body) {
                // Proxy the SSE stream to the client. Meta (model/cooldown) rides in headers.
                return new Response(res.body, {
                  status: 200,
                  headers: {
                    "Content-Type": "text/event-stream; charset=utf-8",
                    "Cache-Control": "no-cache, no-transform",
                    Connection: "keep-alive",
                    "X-Rampremi-Model": model,
                    "X-Rampremi-Cooldown-Ms": String(cooldownMs),
                    "X-Rampremi-Is-Pro": isPro ? "1" : "0",
                    "X-Rampremi-Is-Admin": isAdmin ? "1" : "0",
                  },
                });
              }

              lastStatus = res.status;
              lastText = await res.text().catch(() => "");
              console.error(`[chat] ${model} attempt ${attempt} -> ${res.status}`, lastText.slice(0, 300));

              // 401/403 -> key problem, no point retrying or falling back.
              if (res.status === 401 || res.status === 403) {
                return Response.json(
                  { error: "AI service authentication failed. Please contact the site owner." },
                  { status: 502 },
                );
              }
              // 404 / 400 -> model unavailable, try next candidate.
              if (res.status === 404 || res.status === 400) break;
              // 429 upstream -> try next candidate immediately.
              if (res.status === 429) break;
              // 5xx -> brief backoff then retry same model.
              await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
            } catch (err) {
              lastStatus = 0;
              lastText = err instanceof Error ? err.message : String(err);
              console.error(`[chat] ${model} network error`, lastText);
              await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
            }
          }
        }

        const friendly =
          lastStatus === 429
            ? "The AI service is busy right now. Please try again in a moment."
            : lastStatus === 0
              ? "Couldn't reach the AI service. Please try again."
              : "All models are temporarily unavailable. Please try again shortly.";
        return Response.json({ error: friendly }, { status: 502 });
      },
    },
  },
});