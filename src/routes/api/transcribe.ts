import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.LOVABLE_API_KEY;
        if (!key) {
          console.error("[transcribe] LOVABLE_API_KEY missing");
          return Response.json(
            { error: "Voice input is not configured. Please try again later." },
            { status: 503 },
          );
        }

        let inbound: FormData;
        try {
          inbound = await request.formData();
        } catch (err) {
          console.error("[transcribe] bad form data", err);
          return Response.json({ error: "Something went wrong. Please try again later." }, { status: 400 });
        }

        const file = inbound.get("file");
        if (!(file instanceof File) || file.size === 0) {
          return Response.json({ error: "No audio received. Please try again." }, { status: 400 });
        }
        if (file.size > 20 * 1024 * 1024) {
          return Response.json({ error: "Recording is too long. Please keep it under 60 seconds." }, { status: 413 });
        }

        const mime = (file.type || "").split(";")[0];
        const extMap: Record<string, string> = {
          "audio/webm": "webm",
          "audio/ogg": "ogg",
          "audio/mp4": "mp4",
          "audio/mpeg": "mp3",
          "audio/mp3": "mp3",
          "audio/wav": "wav",
          "audio/x-wav": "wav",
          "audio/wave": "wav",
        };
        const ext = extMap[mime] ?? "webm";

        const upstream = new FormData();
        upstream.append("file", file, `recording.${ext}`);
        upstream.append("model", "openai/gpt-4o-mini-transcribe");

        try {
          const res = await fetch("https://ai.gateway.lovable.dev/v1/audio/transcriptions", {
            method: "POST",
            headers: { Authorization: `Bearer ${key}` },
            body: upstream,
          });
          if (!res.ok) {
            const detail = await res.text().catch(() => "");
            console.error("[transcribe] gateway", res.status, detail.slice(0, 400));
            return Response.json(
              { error: "Something went wrong. Please try again later." },
              { status: 502 },
            );
          }
          const json = (await res.json()) as { text?: string };
          return Response.json({ text: (json.text ?? "").trim() });
        } catch (err) {
          console.error("[transcribe] network", err);
          return Response.json(
            { error: "Something went wrong. Please try again later." },
            { status: 502 },
          );
        }
      },
    },
  },
});