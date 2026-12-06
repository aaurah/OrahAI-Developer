# OrahAI Developer

Local Ollama + OpenCode coding automation. No paid AI API or Replit.

Run [Local AI developer](https://github.com/aaurah/OrahAI-Developer/actions/workflows/local-ai.yml) manually, choose scan, fix or build, and enter a task. Download the ai-review artifact for the report and proposed patch. Review and test patches before opening a PR. The agent has read-only GitHub permissions and works only on this repository. No private repo access or production deployment. Never enter secrets. CPU inference may be slow and GitHub usage limits apply.

The Validate developer workflow checks configuration and uploads a static dashboard preview. It does not test generated applications or deploy GitHub Pages. The dashboard is a launcher, not an always-on AI server.

## OrahAI Studio (local browser IDE)
Requires Node 22+ and optional running Ollama with qwen2.5-coder:3b. Run npm test, then npm start, then open http://127.0.0.1:3000. The file explorer and editor save flat text files in .orahai-workspace (excluded from Git). Preview runs saved index.html, style.css and app.js in a restricted iframe; no arbitrary shell or external backend is supported. The command console supports help, ls, pwd and JS syntax checks. AI can review the current file and propose code; apply suggestions manually. OpenCode GitHub Actions remains separate. Do not expose the unauthenticated local server publicly. No private repository access or deployment is enabled.
