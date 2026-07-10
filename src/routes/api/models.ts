import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/models")({
  server: {
    handlers: {
      GET: async () => {
        const key = process.env.NVIDIA_API_KEY;
        if (!key) {
          return Response.json({ error: "Server misconfigured" }, { status: 500 });
        }
        try {
          const res = await fetch("https://integrate.api.nvidia.com/v1/models", {
            headers: { Authorization: `Bearer ${key}` },
          });
          if (!res.ok) {
            return Response.json({ models: [] }, { status: 200 });
          }
          const json = (await res.json()) as { data?: Array<{ id: string }> };
          const models = (json.data ?? [])
            .map((m) => m.id)
            .filter((id) => typeof id === "string")
            .sort();
          return Response.json({ models });
        } catch {
          return Response.json({ models: [] });
        }
      },
    },
  },
});