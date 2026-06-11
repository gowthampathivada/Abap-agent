import express from "express";
import { streamResponse } from "./copilot.js";
import { verifyGitHubSignature } from "./auth.js";

const app = express();
app.use(express.json());

// Health check — Railway uses this to confirm the app is alive
app.get("/", (req, res) => {
  res.send("Sagar ABAP Agent is running ✅");
});

// GitHub Copilot Extension webhook endpoint
app.post("/", verifyGitHubSignature, async (req, res) => {
  try {
    const messages = req.body.messages ?? [];
    const userMessage = messages.findLast((m) => m.role === "user")?.content ?? "";

    if (!userMessage) {
      res.setHeader("Content-Type", "text/event-stream");
      res.write(`data: ${JSON.stringify({ type: "content", body: "No message received." })}\n\n`);
      res.write("data: [DONE]\n\n");
      return res.end();
    }

    // GitHub passes a short-lived Copilot token in the Authorization header
    // We forward this token to the Copilot LLM API — no extra API key needed!
    const copilotToken = req.headers["x-github-token"];
    if (!copilotToken) {
      return res.status(401).json({ error: "Missing GitHub Copilot token" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    await streamResponse(userMessage, messages, copilotToken, res);
  } catch (err) {
    console.error("Server error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Sagar ABAP Agent listening on port ${PORT}`);
});
