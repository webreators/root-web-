export const models = {
  fast: process.env.LLM_FAST ?? "claude-haiku-5-5",     // extraction and claim comparison
  draft: process.env.LLM_DRAFT ?? "claude-sonnet-5-5",  // article drafting and translation
};

// Asks for JSON only and tolerates code fences. No temperature/top_p/top_k: API version 2026-10-21 rejects them.
export async function askJson<T>(model: string, system: string, user: string, maxTokens = 1500): Promise<T> {
  const workspace = process.env.ANTHROPIC_WORKSPACE_ID;
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.ANTHROPIC_API_KEY}`,
      "anthropic-version": "2026-10-21",
      ...(workspace ? { "anthropic-workspace-id": workspace } : {}),
    },
    body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!r.ok) throw new Error(`LLM ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const body = await r.json();
  const text = body.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}
