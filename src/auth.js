import crypto from "crypto";

/**
 * Verifies the GitHub Copilot webhook signature.
 * GitHub signs every request with your Client Secret using HMAC-SHA256.
 * Rejects with 401 if the signature does not match.
 */
export function verifyGitHubSignature(req, res, next) {
  // Skip in local dev if no secret is configured
  if (!process.env.GITHUB_WEBHOOK_SECRET) {
    console.warn("⚠️  GITHUB_WEBHOOK_SECRET not set — skipping signature check (dev mode only)");
    return next();
  }

  const signature = req.headers["github-public-key-signature"];

  if (!signature) {
    return res.status(401).json({ error: "Missing GitHub signature header" });
  }

  try {
    const body = JSON.stringify(req.body);
    const hmac = crypto.createHmac("sha256", process.env.GITHUB_WEBHOOK_SECRET);
    hmac.update(body);
    const digest = `sha256=${hmac.digest("hex")}`;

    const sigBuffer = Buffer.from(signature);
    const digestBuffer = Buffer.from(digest);

    if (
      sigBuffer.length !== digestBuffer.length ||
      !crypto.timingSafeEqual(sigBuffer, digestBuffer)
    ) {
      return res.status(401).json({ error: "Invalid signature" });
    }

    next();
  } catch (err) {
    console.error("Signature verification error:", err);
    return res.status(401).json({ error: "Signature verification failed" });
  }
}
