import { createFileRoute } from "@tanstack/react-router";
import { runHybridLegalAgent, type SdkMode } from "@/lib/legal-agent.server";
import type { Caso } from "@/lib/lexia-data";

export const Route = createFileRoute("/api/legal-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as {
            prompt?: unknown;
            urls?: unknown;
            enableSearch?: unknown;
            sdkMode?: unknown;
            activeCase?: unknown;
          };

          const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
          if (!prompt) {
            return Response.json(
              { error: "Debe ingresar una consulta jurídica o URL oficial." },
              { status: 400 },
            );
          }

          const urls = Array.isArray(body.urls)
            ? body.urls.filter((u): u is string => typeof u === "string")
            : [];
          const enableSearch = typeof body.enableSearch === "boolean" ? body.enableSearch : true;
          const sdkMode: SdkMode =
            body.sdkMode === "firebase-ai-logic" || body.sdkMode === "google-genai"
              ? body.sdkMode
              : "auto";
          const activeCase =
            body.activeCase && typeof body.activeCase === "object"
              ? (body.activeCase as Caso)
              : null;

          const result = await runHybridLegalAgent({
            prompt,
            urls,
            enableSearch,
            sdkMode,
            activeCase,
          });

          return Response.json(result);
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Error interno en consulta jurídica.";
          return Response.json({ error: message }, { status: 500 });
        }
      },
    },
  },
});
