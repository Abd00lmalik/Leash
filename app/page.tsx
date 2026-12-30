const styles = `
  :root { color-scheme: dark; }
  body { margin: 0; }
  .wrap {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 18px;
    padding: 40px 24px;
    box-sizing: border-box;
    background: #0a0c10;
    color: #e6edf3;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    text-align: center;
  }
  .leash {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-size: 30px;
    font-weight: 700;
    letter-spacing: -0.5px;
  }
  .leash .dot {
    width: 12px;
    height: 12px;
    border-radius: 999px;
    background: #22d39a;
    box-shadow: 0 0 14px #22d39a99;
  }
  p { margin: 0; max-width: 560px; line-height: 1.6; color: #9aa7b4; }
  .status {
    margin-top: 8px;
    padding: 8px 14px;
    border: 1px solid #1f2630;
    border-radius: 999px;
    background: #11151b;
    font-size: 13px;
    color: #9aa7b4;
  }
  .status code { color: #22d39a; }
  a { color: #4cc2ff; text-decoration: none; }
  a:hover { text-decoration: underline; }
  .muted { font-size: 12px; color: #5c6773; }
`;

export default function Home() {
  return (
    <main className="wrap">
      <style dangerouslySetInnerHTML={{ __html: styles }} />
      <span className="leash">
        <span className="dot" />
        Leash
      </span>
      <p>
        An AI agent spending firewall on virtual cards (Vibed white-label Cards API). Deterministic rules vet
        every agent purchase — lookalike merchants, prompt injection, spend caps — before a dollar moves.
      </p>
      <p className="muted">
        Backend-first build: API, database schema, firewall engine and webhooks are live. The dashboard UI is
        the next phase.
      </p>
      <span className="status">
        API status: <a href="/api/health">GET /api/health</a> → <code>{'{ ok: true, service: "leash-api" }'}</code>
      </span>
    </main>
  );
}
