# Quick Deployment Guide

## One-Command Deployment (Recommended)

**Prerequisites:** Docker Desktop installed and running (required for voice features)

Deploy **EVERYTHING** (all infrastructure, demos, functions, voice integration):

```powershell
.\scripts\deploy.ps1 -SubscriptionId "<your-sub-id>" -SupportEmail "support@yourdomain.com"
```

This handles:
- ✅ Infrastructure (OpenAI, Search, Speech Services, Storage, etc.)
- ✅ Demo 01 - AI Triage (UI + backend endpoint)
- ✅ Demo 02 - RAG Search with Voice 🎤 (Python RAG function + voice-enabled UI)
- ✅ Demo 03 - Agent with Tools (tool functions + agent + UI)
- ✅ Demo 04 - Email System (Azure Functions - event-driven)
- ✅ Demo 05 - Copilot Plugin (triage & answer endpoints)
- ✅ Demo 06 - Agentic Retrieval (UI + backend endpoint)
- ✅ Demo 07 - Multi-Agent Orchestration (multi-agent + UI)
- ✅ Container Apps (Docker with FFmpeg for voice)
- ✅ Graph webhook setup
- ✅ Knowledge base ingestion

**Time:** ~60-75 minutes (full infrastructure + code deployment)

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

| Demo | Component                                     | Deployed To                      | Script                                      |
| ---- | --------------------------------------------- | -------------------------------- | ------------------------------------------- |
| 01   | Triage Backend Endpoint                       | ca-demos-ui-* (Container App)    | `deploy.ps1` or `redeploy-demo02-voice.ps1` |
| 01   | Triage UI                                     | ca-demos-ui-* (Container App)    | `deploy.ps1` or `redeploy-demo02-voice.ps1` |
| 02   | RAG Function (Python)                         | func-rag-*                       | `deploy.ps1`                                |
| 02   | RAG UI with Voice 🎤                          | ca-demos-ui-* (Container App)    | `deploy.ps1` or `redeploy-demo02-voice.ps1` |
| 03   | Tool Functions (GetOrderStatus, CreateTicket) | func-agents-*                    | `deploy.ps1`                                |
| 03   | Agent Logic                                   | ca-demos-ui-*/demos (Container)  | `deploy.ps1` or `redeploy-demo02-voice.ps1` |
| 03   | Agent UI                                      | ca-demos-ui-* (Container App)    | `deploy.ps1` or `redeploy-demo02-voice.ps1` |
| 04   | Email System Functions                        | func-agents-*                    | `deploy.ps1`                                |
| 05   | Triage Endpoint (for Copilot)                 | func-agents-*                    | `deploy.ps1`                                |
| 05   | Answer Endpoint (for Copilot)                 | func-agents-*                    | `deploy.ps1`                                |
| 06   | Agentic Retrieval Backend                     | ca-demos-ui-* (Container App)    | `deploy.ps1` or `redeploy-demo02-voice.ps1` |
| 06   | Agentic Retrieval UI                          | ca-demos-ui-* (Container App)    | `deploy.ps1` or `redeploy-demo02-voice.ps1` |
| 07   | Multi-Agent Logic                             | ca-demos-ui-*/demos (Container)  | `deploy.ps1` or `redeploy-demo02-voice.ps1` |
| 07   | Multi-Agent UI                                | ca-demos-ui-* (Container App)    | `deploy.ps1` or `redeploy-demo02-voice.ps1` |

---

## Troubleshooting

### "Demo XX not working after deployment"

**Solution:** Use `deploy-all.ps1` instead of partial scripts. It ensures everything is built and deployed correctly.

### "Deployment succeeded but app shows old code"

**Solution:** Container App may be using cached image. Force revision update:

```powershell
# Get container app name
$containerAppName = az containerapp list --resource-group rg-smart-agents-dev --query "[?contains(name, 'ca-demos-ui')].name" -o tsv

# Force new revision
az containerapp revision restart --name $containerAppName --resource-group rg-smart-agents-dev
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
└── ca-demos-ui-* (Docker Container - Node.js + FFmpeg)
    ├── Container Image: node:20-alpine + FFmpeg
    ├── Auto-scaling: 1-3 replicas
    ├── Managed Identity with RBAC roles
    │
    ├── Frontend (React + Fluent UI)
    │   ├── Demo 01: Triage UI
    │   ├── Demo 02: RAG UI with Voice 🎤
    │   ├── Demo 03: Agent UI
    │   ├── Demo 06: Agentic Retrieval UI
    │   └── Demo 07: Multi-Agent UI
    │
    └── Backend (Express.js)
        ├── API endpoints for all demos
        │   ├── /api/triage (Demo 01)
        │   ├── /api/rag (Demo 02)
        │   ├── /api/voice-search (Demo 02 - STT/TTS)
        │   ├── /api/agent-tools (Demo 03)
        │   ├── /api/agentic-retrieval (Demo 06)
        │   └── /api/multi-agent (Demo 07)
        ├── demos/ folder
        │   ├── 03-agent-with-tools/agent (TypeScript agent logic)
        │   └── 07-multi-agent-orchestration (orchestrator logic)
        └── FFmpeg binary (audio conversion for voice)
```

**Key Points:**
- **Demo 04 & 05**: Azure Functions only - no UI, event-driven (webhooks)
- **Demos 01, 02, 03, 06, 07**: Full-stack (React UI + Express backend) in Container App
- **Demo 02 Voice**: Requires Docker container for FFmpeg support
- **Container Apps**: Auto-scaling, managed identity, HTTPS ingress

---

## Common Development Workflow

1. **Make changes** to code
2. **Test locally with Docker** (recommended):
   ```powershell
   cd demos-ui
   docker-compose up --build  # Full environment on port 3000
   ```
   OR test without Docker:
   ```powershell
   cd demos-ui/backend
   npm run dev  # Backend on port 3000 (no voice support)
   
   # In another terminal:
   cd demos-ui/frontend
   npm run dev  # Frontend on port 5173
   ```
3. **Deploy to Azure**:
   ```powershell
   .\scripts\redeploy-demo02-voice.ps1 -SubscriptionId "<your-sub-id>"
   ```
4. **Wait 3-5 minutes** for Container App to rebuild and deploy
5. **Test** at `https://ca-demos-ui-<uniqueid>.<region>.azurecontainerapps.io`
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
