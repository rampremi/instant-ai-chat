import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/pro-unlock")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: { password?: string };
        try {
          body = await request.json();
        } catch {
          return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
        }
        const { PRO_PASSWORD, SUPER_KEY, PRO_COOLDOWN_MS, FREE_COOLDOWN_MS } = await import(
          "../../../config/pro-password"
        );
        if (typeof body.password === "string" && body.password === SUPER_KEY) {
          return Response.json({ ok: true, cooldownMs: 0, tier: "admin" });
        }
        if (typeof body.password !== "string" || body.password !== PRO_PASSWORD) {
          return Response.json(
            {
              ok: false,
              error: "Incorrect password. Continuing on the free plan.",
              cooldownMs: FREE_COOLDOWN_MS,
            },
            { status: 401 },
          );
        }
        return Response.json({ ok: true, cooldownMs: PRO_COOLDOWN_MS, tier: "pro" });
      },
    },
  },
});
