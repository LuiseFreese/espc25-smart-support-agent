# Quick Deployment Guide

## One-Command Deployment (Recommended)

Deploy **EVERYTHING** (all demos, all functions, all UI):

```powershell
.\scripts\deploy-all.ps1
```

This handles:
- ✅ Demo 01 - AI Triage (UI + backend endpoint)
- ✅ Demo 02 - RAG Search (Python RAG function + UI)
- ✅ Demo 03 - Agent with Tools (tool functions + agent + UI)
- ✅ Demo 04 - Email System (Azure Functions - event-driven, no local server needed)
- ✅ Demo 05 - Copilot Plugin (triage & answer endpoints in func-agents, no local server needed)
- ✅ Demo 06 - Agentic Retrieval (UI + backend endpoint)
- ✅ Demo 07 - Multi-Agent Orchestration (multi-agent + UI)

**Time:** ~3-5 minutes

---

## Partial Deployments (When You Only Changed One Thing)

### Frontend/UI Changes Only
If you only changed React/UI code in `demos-ui/frontend`:

```powershell
.\scripts\redeploy-ui.ps1
```

Deploys: Demos 01, 02, 03, 06, 07 UI

---

### Backend Logic Changes Only
If you changed backend TypeScript in `demos-ui/backend/src`:

```powershell
.\scripts\redeploy-ui.ps1
```

Same script - rebuilds both frontend and backend

---

### RAG Function Changes
If you changed Python code in `demos/02-rag-search/rag-function`:

```powershell
cd demos/02-rag-search/rag-function
func azure functionapp publish func-rag-<uniqueid>
```

---

### Demo 04 Email System Changes
If you changed `demos/04-real-ticket-creation/function`:

```powershell
cd demos/04-real-ticket-creation/function
npm run build
func azure functionapp publish func-agents-<uniqueid>
```

---

### Demo 03 Tool Functions Changes
If you changed `demos/03-agent-with-tools/function-tool`:

```powershell
cd demos/03-agent-with-tools/function-tool
npm run build
func azure functionapp publish func-agents-<uniqueid>
```

---

## What Gets Deployed Where

| Demo | Component                                     | Deployed To             | Script                                |
| ---- | --------------------------------------------- | ----------------------- | ------------------------------------- |
| 01   | Triage Backend Endpoint                       | app-demos-backend       | `deploy-all.ps1` or `redeploy-ui.ps1` |
| 01   | Triage UI                                     | app-demos-backend       | `deploy-all.ps1` or `redeploy-ui.ps1` |
| 02   | RAG Function (Python)                         | func-rag-*              | `deploy-all.ps1`                      |
| 02   | RAG UI                                        | app-demos-backend       | `deploy-all.ps1` or `redeploy-ui.ps1` |
| 03   | Tool Functions (GetOrderStatus, CreateTicket) | func-agents-*           | `deploy-all.ps1`                      |
| 03   | Agent Logic                                   | app-demos-backend/demos | `deploy-all.ps1` or `redeploy-ui.ps1` |
| 03   | Agent UI                                      | app-demos-backend       | `deploy-all.ps1` or `redeploy-ui.ps1` |
| 04   | Email System Functions                        | func-agents-*           | `deploy-all.ps1`                      |
| 05   | Triage Endpoint (for Copilot)                 | func-agents-*           | `deploy-all.ps1`                      |
| 05   | Answer Endpoint (for Copilot)                 | func-agents-*           | `deploy-all.ps1`                      |
| 06   | Agentic Retrieval Backend                     | app-demos-backend       | `deploy-all.ps1` or `redeploy-ui.ps1` |
| 06   | Agentic Retrieval UI                          | app-demos-backend       | `deploy-all.ps1` or `redeploy-ui.ps1` |
| 07   | Multi-Agent Logic                             | app-demos-backend/demos | `deploy-all.ps1` or `redeploy-ui.ps1` |
| 07   | Multi-Agent UI                                | app-demos-backend       | `deploy-all.ps1` or `redeploy-ui.ps1` |

---

## Troubleshooting

### "Demo XX not working after deployment"

**Solution:** Use `deploy-all.ps1` instead of partial scripts. It ensures everything is built and deployed correctly.

### "Deployment succeeded but app shows old code"

**Solution:** Azure App Service may be caching. Wait 60 seconds or restart the app:

```powershell
az webapp restart --name app-demos-backend-<uniqueid> --resource-group rg-smart-agents-dev
```

### "Demo 03 or 07 shows 503 error"

**Solution:** The `demos` folder is missing. Run `deploy-all.ps1` which includes it.

### "Rate limit errors / Demos 6 & 7 are slow"

**Cause:** Azure OpenAI quota limits (tokens per minute)

**Solutions:**
1. Wait 60 seconds between requests
2. Request quota increase in Azure Portal
3. The retry delay is now 2 seconds (optimized from 10s)

---

## Architecture Quick Reference

```
Azure Resources:
├── func-rag-* (Python)
│   └── Demo 02: RAG Search endpoint
│
├── func-agents-* (Node.js)
│   ├── Demo 03: GetOrderStatus, CreateTicket
│   ├── Demo 04: GraphWebhook, triage, ticket, answer
│   └── Demo 05: triage, answer (for Copilot Studio)
│
└── app-demos-backend-* (Node.js + Static Frontend)
    ├── Frontend (React + Fluent UI)
    │   ├── Demo 01: Triage UI
    │   ├── Demo 02: RAG UI
    │   ├── Demo 03: Agent UI
    │   ├── Demo 06: Agentic Retrieval UI
    │   └── Demo 07: Multi-Agent UI
    │
    └── Backend (Express.js)
        ├── API endpoints for all demos
        │   ├── /api/triage (Demo 01)
        │   ├── /api/rag (Demo 02)
        │   ├── /api/agent-tools (Demo 03)
        │   ├── /api/agentic-retrieval (Demo 06)
        │   └── /api/multi-agent (Demo 07)
        └── demos/ folder
            ├── 03-agent-with-tools/agent (TypeScript agent logic)
            └── 07-multi-agent-orchestration (orchestrator logic)
```

**Key Points:**
- **Demo 04 & 05**: Azure Functions only - no UI, event-driven (webhooks), no local server needed
- **Demos 01, 02, 03, 06, 07**: Full-stack (React UI + Express backend)
- **Demo 08**: Not deployed (was removed - Foundry cloud agent is cloud-only)

---

## Common Development Workflow

1. **Make changes** to code
2. **Test locally** (optional):
   ```powershell
   cd demos-ui/backend
   npm run dev  # Backend on port 3000
   
   # In another terminal:
   cd demos-ui/frontend
   npm run dev  # Frontend on port 5173
   ```
3. **Deploy to Azure**:
   ```powershell
   .\scripts\deploy-all.ps1
   ```
4. **Wait 30-60 seconds** for Azure to restart
5. **Test** at `https://app-demos-backend-<uniqueid>.azurewebsites.net`
6. **Commit changes**:
   ```powershell
   git add -A
   git commit -m "Your change description"
   git push
   ```

---

## Emergency: Full Redeploy from Scratch

If everything is broken and you need to start fresh:

```powershell
# 1. Redeploy infrastructure
cd infra
az deployment sub create --location westeurope --template-file main.bicep --parameters @parameters.dev.json

# 2. Deploy everything
cd ..
.\scripts\deploy-all.ps1

# 3. Reconfigure email (if using Demo 04)
.\scripts\setup-graph-webhook.ps1 -ResourceGroup rg-smart-agents-dev -SupportEmail support@yourdomain.com
```

**Time:** ~15-20 minutes for full infrastructure + code deployment
