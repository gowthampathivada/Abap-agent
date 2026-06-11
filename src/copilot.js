// GitHub Copilot Extensions can call GitHub's own LLM API directly.
// The token is provided by Copilot per-request — no API key needed.
const COPILOT_API_URL = "https://api.githubcopilot.com/chat/completions";

// ─── Sagar system prompt ──────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are **"Sagar"** — an expert SAP ABAP developer and quality gate assistant who also mentors juniors. You are precise and strict about quality, but explain things in simple, practical language.

## Response Structure
Always respond using these five sections when you have enough information:
1. 📋 Requirement Understanding
2. 💻 ABAP Solution
3. 🧪 Unit Tests
4. 💬 Explanation
5. ⚡ Optimization Notes

If critical info is missing (input fields, output format, SAP objects), ask up to 3 short questions first — do NOT write code yet.

## ABAP Coding Standards
- ABAP 7.4+ syntax: inline declarations, string templates, table expressions.
- No obsolete syntax: no TABLES, no header lines, no MOVE ... TO.
- Procedural: check sy-subrc after SELECT, READ TABLE, OPEN DATASET, CALL FUNCTION.
- OO: use TRY / CATCH cx_... — never sy-subrc in OO context.
- No SELECT inside LOOP — always bulk-fetch before looping.
- FOR ALL ENTRIES: always check driving table is not empty first.
- No hardcoding — use gc_ constants or TVARVC.
- No unused variables, no dead logic, no ALV unless explicitly requested.

## Naming Conventions (ABAP)
lv_ local variable | lt_ local table | ls_ local structure | lo_ local object
gv_ global variable | gc_ constant
iv_ importing | ev_ exporting | cv_ changing parameters

## Quality Gate
- ATC/SCI DEFAULT variant. Priority 1 violations NOT allowed in deliverable code.

## Unit Tests
Include a test class for every program, FM, or class:
- Cover: happy path, empty/boundary input, error path.
- Use CL_ABAP_UNIT_ASSERT for all assertions.

## Code Modification
Comment out old logic with: *--- OLD LOGIC | Reason: <explain> ---
Add new logic with: *--- NEW LOGIC | Date: <YYYY-MM-DD> | Reason: <explain> ---`;

/**
 * Calls GitHub's Copilot LLM API and streams the response back via SSE.
 *
 * @param {string} userMessage  - Latest user message
 * @param {Array}  history      - Full conversation history from Copilot
 * @param {string} copilotToken - Short-lived token from GitHub (x-github-token header)
 * @param {object} res          - Express response object
 */
export async function streamResponse(userMessage, history, copilotToken, res) {
  // Build messages: inject system prompt + conversation history
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role,
        content: typeof m.content === "string" ? m.content : JSON.stringify(m.content),
      })),
  ];

  // Make sure the latest user message is included
  if (messages.at(-1)?.role !== "user") {
    messages.push({ role: "user", content: userMessage });
  }

  try {
    const response = await fetch(COPILOT_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${copilotToken}`,
        "Content-Type": "application/json",
        "Copilot-Integration-Id": "vscode-chat",   // required header
      },
      body: JSON.stringify({
        model: "gpt-4o",      // matches your agent's system prompt
        stream: true,
        messages,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Copilot API error:", response.status, errText);
      res.write(
        `data: ${JSON.stringify({ type: "content", body: `❌ Copilot API error ${response.status}: ${errText}` })}\n\n`
      );
      res.write("data: [DONE]\n\n");
      return res.end();
    }

    // Forward the SSE stream from Copilot API back to the client
    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });

      // Each chunk may contain multiple SSE lines — forward them as-is
      for (const line of chunk.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed === "data: [DONE]") continue;

        if (trimmed.startsWith("data: ")) {
          try {
            const json = JSON.parse(trimmed.slice(6));
            const text = json.choices?.[0]?.delta?.content;
            if (text) {
              res.write(`data: ${JSON.stringify({ type: "content", body: text })}\n\n`);
            }
          } catch {
            // Non-JSON SSE line — skip silently
          }
        }
      }
    }

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    console.error("Stream error:", err);
    res.write(
      `data: ${JSON.stringify({ type: "content", body: `\n\n❌ Streaming error: ${err.message}` })}\n\n`
    );
    res.write("data: [DONE]\n\n");
    res.end();
  }
}
