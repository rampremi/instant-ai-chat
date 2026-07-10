import { createFileRoute } from "@tanstack/react-router";
import { CHAT_FALLBACKS, isChatCapable } from "@/lib/nvidia";

export const Route = createFileRoute("/api/models")({
  server: {
    handlers: {
      GET: async () => {
        const key = process.env.NVIDIA_API_KEY;
        if (!key || key.length < 10) {
          return Response.json(
            { models: CHAT_FALLBACKS, warning: "API key not configured; showing defaults." },
            { status: 200 },
          );
        }
        try {
          const res = await fetch("https://integrate.api.nvidia.com/v1/models", {
            headers: { Authorization: `Bearer ${key}` },
          });
          if (!res.ok) {
            console.error("[models] upstream", res.status, await res.text().catch(() => ""));
            return Response.json({ models: CHAT_FALLBACKS });
          }
          const json = (await res.json()) as { data?: Array<{ id: string }> };
          const all = (json.data ?? [])
            .map((m) => m.id)
            .filter((id): id is string => typeof id === "string");
          const chat = all.filter(isChatCapable).sort();
          const models = chat.length > 0 ? chat : CHAT_FALLBACKS;
          return Response.json({ models });
        } catch (err) {
          console.error("[models] error", err);
          return Response.json({ models: CHAT_FALLBACKS });
        }
      },
    },
  },
});