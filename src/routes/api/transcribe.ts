import { createFileRoute } from "@tanstack/react-router";
import { GoogleGenAI } from "@google/genai";

const MAX_AUDIO_BASE64_BYTES = 10 * 1024 * 1024; // ~7.5MB raw audio

export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env.GEMINI_API_KEY?.trim();
        if (!apiKey) {
          return Response.json(
            {
              error:
                "Tu navegador no admite dictado en vivo (Web Speech API) y GEMINI_API_KEY no está configurada para transcripción de audio en servidor.",
            },
            { status: 503 },
          );
        }

        try {
          const body = (await request.json()) as {
            audioBase64?: unknown;
            mimeType?: unknown;
          };

          const audioBase64 = typeof body.audioBase64 === "string" ? body.audioBase64.trim() : "";
          const mimeType =
            typeof body.mimeType === "string" && body.mimeType.startsWith("audio/")
              ? body.mimeType.split(";")[0]
              : "audio/webm";

          if (!audioBase64 || audioBase64.length > MAX_AUDIO_BASE64_BYTES) {
            return Response.json(
              { error: "Audio vacío o superior al tamaño permitido." },
              { status: 400 },
            );
          }

          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: {
              headers: {
                "User-Agent": "aistudio-build",
              },
            },
          });

          const response = await ai.models.generateContent({
            model: "gemini-3.5-transcribe",
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: audioBase64,
                  },
                },
                {
                  text: "Transcribí exactamente en español jurídico paraguayo este dictado de voz para búsqueda legislativa (ej. artículos de códigos, leyes, acordadas, plazos procesales). Devolvé únicamente el texto transcripto sin comentarios adicionales.",
                },
              ],
            },
          });

          const transcript = (response.text ?? "").trim();
          return Response.json({ transcript });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Error al transcribir el audio.";
          return Response.json({ error: message }, { status: 500 });
        }
      },
    },
  },
});
