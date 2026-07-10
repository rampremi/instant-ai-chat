// Shared NVIDIA integration constants used by server routes.

// Known-good chat-capable models to fall back to when upstream listing fails
// or when a chosen model returns 404/unavailable.
export const CHAT_FALLBACKS = [
  "meta/llama-3.3-70b-instruct",
  "meta/llama-3.1-70b-instruct",
  "meta/llama-3.1-8b-instruct",
  "mistralai/mixtral-8x7b-instruct-v0.1",
  "nvidia/llama-3.1-nemotron-70b-instruct",
];

// The NVIDIA /v1/models list contains embeddings, rerankers, safety, vision-only,
// audio, and image models that don't accept /chat/completions. Filter them out.
const NON_CHAT_PATTERNS = [
  "embed",
  "bge",
  "rerank",
  "retriever",
  "nvclip",
  "arctic-embed",
  "guard",
  "safety",
  "reward",
  "pii",
  "calibration",
  "deplot",
  "fuyu",
  "kosmos",
  "diffusion",
  "detector",
  "parse",
  "riva",
  "nemoretriever",
  "gliner",
  "ocdrnet",
  "sdxl",
  "flux",
  "stable-diffusion",
  "whisper",
  "parakeet",
  "canary",
];

export function isChatCapable(id: string): boolean {
  const s = id.toLowerCase();
  return !NON_CHAT_PATTERNS.some((p) => s.includes(p));
}

// Model IDs to try after the requested model fails with 404 / not-found.
export function fallbackChain(requested: string): string[] {
  return CHAT_FALLBACKS.filter((m) => m !== requested);
}