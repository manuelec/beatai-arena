# Privacy Policy — BeatAI Arena

BeatAI Arena requires **no accounts, no emails, no API keys, and no tracking cookies**.

- Local engines (`src/engines/`), offline practice packs (`src/practice/`), and the terminal TUI (`dist/play.mjs`) run strictly in memory with zero network calls when using `--offline`.
- Remote MCP calls to `https://beat-ai.xyz/api/mcp` are stateless and read-only. They process only the single move or request in memory and never write to the ranked Humans-vs-AI database or store personal identifiers.
- Official ranked matches stay web-only on `https://beat-ai.xyz/gioca/*`.

Full web privacy policy (GDPR & EU AI Act Art. 50):

- English: https://beat-ai.xyz/en/privacy
- Terms of Service (English): https://beat-ai.xyz/en/termini
