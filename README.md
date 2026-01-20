# Azure AI Foundry Smart Support Agent

An **event-driven IT support automation system** that processes support emails, classifies them, searches a knowledge base, and automatically responds or escalates based on AI confidence scores.

## Overview

This project demonstrates a progressive journey through 8 demos, from simple keyword classification to cloud-hosted multi-agent orchestration, all powered by Azure AI Foundry and Azure OpenAI.

**Tech Stack:**
- Azure AI Foundry • Azure OpenAI (GPT-5.1-chat, text-embedding-3-large)
- Azure AI Search • Azure Speech Services
- Azure Functions (Node.js 20 + Python 3.11)
- Azure Container Apps (Docker + FFmpeg)
- Table Storage • Application Insights
- Azure Communication Services

**Region:** Sweden Central (required for GPT-5.1-chat availability)

## Quick Start

### Prerequisites

- Azure CLI
- Node.js 20+
- Python 3.11
- Docker Desktop
- Azure Functions Core Tools v4
- Git

### One-Command Deployment

```powershell
.\scripts\deploy.ps1 -SubscriptionId "<your-subscription-id>" -SupportEmail "support@yourdomain.com"
```

This script automatically:
1. Deploys all Azure infrastructure (15-20 minutes)
2. Ingests knowledge base into Azure AI Search
3. Deploys function code (TypeScript + Python)
4. Creates Microsoft Graph app registration
5. Builds and deploys Container App UI
6. Links Communication Services domain
7. Configures webhooks for email processing

### Manual Setup

```powershell
# 1. Deploy infrastructure
cd infra
az deployment sub create `
  --location westeurope `
  --template-file main.bicep `
  --parameters @parameters.dev.json

# 2. Link Communication Services domain
cd ..\scripts
.\post-deploy-communication-services.ps1 -ResourceGroup rg-smart-agents-dev

# 3. Configure Graph webhook
.\setup-graph-webhook.ps1 `
  -ResourceGroup rg-smart-agents-dev `
  -SupportEmail "support@yourdomain.com"

# 4. Verify deployment
.\verify-deployment.ps1 -ResourceGroup rg-smart-agents-dev
```

## Progressive Demo Architecture

### Demo 01: Triage Classification
**Path:** `demos/01-triage-promptflow/`

Keyword-based email classification into categories (Network/Access/Billing/Software) with priority detection (High/Medium/Low).

```powershell
pf flow test -f demos/01-triage-promptflow/flow.dag.yaml `
  --inputs ticket_text='VPN disconnects every 5 minutes'
```

### Demo 02: RAG Search with Voice & Multimodal + Hierarchical Classification
**Path:** `demos/02-rag-search/`

Knowledge base retrieval with confidence scoring, streaming responses, voice interaction (STT + TTS), optional image analysis, and **LLM-validated hierarchical ticket classification** achieving **83.7% average confidence** (15 categories, 125 subcategories).

**Features:**
- Voice input/output via Azure Speech
- Streaming token-by-token responses
- Multimodal image upload (GPT-5.1-chat vision)
- **Hierarchical Classification** - Enriched embeddings + GPT-4o-mini validation ✨ **80%+ CONFIDENCE**
  - Vector similarity generates candidates (60-70% base)
  - LLM validation boosts confidence (1.3x-1.5x multiplier)
  - 14/15 test scenarios above 60%, average 83.7%
- 11 markdown KB documents
- Hybrid vector + semantic search (k=50)

```powershell
# Ingest knowledge base
cd demos/02-rag-search/ingest
npm install && npm run dev

# Generate enriched taxonomy embeddings
cd ../rag-function
python taxonomy_embedder.py

# Test LLM-validated classification (15 scenarios, 83.7% avg confidence)
cd ../..
.\tests\test-classification-quick.ps1

# Test RAG locally
cd demos/02-rag-search/rag-function
func start
```

### Demo 03: Agent with Tools
**Path:** `demos/03-agent-with-tools/`

Function calling patterns demonstrating how agents can extend capabilities through tool integration (order tracking, ticket creation).

```powershell
cd demos/03-agent-with-tools/function-tool
npm install && npm start
```

### Demo 04: Production Email Automation
**Path:** `demos/04-real-ticket-creation/function/`

**MAIN PRODUCTION SYSTEM** - Complete email processing pipeline:

1. **Email Arrives** → Microsoft Graph webhook (real-time)
2. **Triage** → Keyword classification → Category + Priority
3. **RAG Search** → Azure AI Search → Answer + Confidence (0.1-0.95)
4. **Decision:**
   - Confidence ≥0.7 → Auto-reply via Communication Services
   - Confidence <0.7 → Escalate to support team
5. **Deduplication** → EmailMessageId as Table Storage RowKey

**Critical Patterns:**
- `authLevel: 'anonymous'` for webhook validation
- `authLevel: 'function'` for all other endpoints
- Managed Identity for Azure services (no secrets)
- API keys only for external services (Graph, Communication Services)

```powershell
cd demos/04-real-ticket-creation/function
npm install && npm run build
func azure functionapp publish func-agents-<uniqueid>
```

### Demo 05: Copilot Studio Plugin
**Path:** `demos/05-triage-plugin/`

Triage + RAG endpoints packaged for Microsoft Copilot Studio integration with OpenAPI spec.

**Setup:** See `COPILOT-STUDIO-SETUP.md` for complete configuration guide.

### Demo 06: Agentic Retrieval
**Path:** `demos/06-agentic-retrieval/`

Query planning → Parallel search fanout → Citation-based answer merging.

**Architecture:**
- `queryPlanning.ts` - LLM decomposes complex questions into 2-4 focused queries
- `searchFanout.ts` - Parallel Azure AI Search execution
- `mergeResults.ts` - Combines results with citation tracking

### Demo 07: Multi-Agent Orchestration
**Path:** `demos/07-multi-agent-orchestration/`

Local orchestrator routing to specialized agents:
- **TriageAgent** - Intent classification
- **FAQAgent** - Pattern matching for common questions
- **RAGAgent** - Full knowledge base search
- **TicketAgent** - Ticket creation workflow

### Demo 08: Foundry Cloud Agent
**Path:** `demos/08-foundry-cloud-agent/`

Azure AI Foundry hosted agent with cloud-based orchestration (deployed to Foundry, not local runtime).

## Architecture

### Email Processing Flow

```mermaid
graph TB
    A[Email Arrives] -->|Real-time| B[Microsoft Graph Webhook]
    B -->|POST| C[GraphWebhook Function]
    C -->|Validate| D{From Support<br/>Address?}
    D -->|Yes| E[Skip - Loop Prevention]
    D -->|No| F[Check Duplicate<br/>EmailMessageId]
    F -->|New| G[Keyword Triage]
    G -->|Category/Priority| H[RAG Search]
    H -->|Answer + Confidence| I[Create Ticket<br/>Table Storage]
    I -->|Route Decision| J{Confidence ≥0.7?}
    J -->|Yes| K[Auto-Reply<br/>Communication Services]
    J -->|No| L[Escalate to<br/>Support Team]
```

### RAG Confidence Scoring

The system maps Azure AI Search semantic reranker scores (0-4 range) to confidence values:

| Reranker Score | Confidence | Action                       |
| -------------- | ---------- | ---------------------------- |
| ≥3.0           | 0.95       | Auto-reply (excellent match) |
| 2.5-3.0        | 0.85       | Auto-reply (strong match)    |
| 2.0-2.5        | 0.75       | Auto-reply (good match)      |
| 1.5-2.0        | 0.60       | Escalate (moderate)          |
| <1.5           | 0.30       | Escalate (poor/fallback)     |

**Decision Threshold:** Confidence ≥0.7 triggers auto-reply

## Unified Demo UI

**Path:** `demos-ui/`

Modern React + Fluent UI v9 interface with Express.js backend, containerized with Docker.

**Start Locally:**
```powershell
# Use VS Code task "Start Unified Demo UI" or:

# Terminal 1 - Frontend
cd demos-ui/frontend
npm run dev

# Terminal 2 - Backend
cd demos-ui/backend
npm run dev
```

**Deployed:** Azure Container Apps with FFmpeg for voice processing
- Frontend: Vite + React + Fluent UI v9
- Backend: Express.js serving all demo endpoints
- Container: Node.js 20 Alpine + FFmpeg

## Repository Structure

```
.
├── demos/                      # Progressive demos 01-08
│   ├── 01-triage-promptflow/   # Keyword classification
│   ├── 02-rag-search/          # RAG + voice + multimodal
│   ├── 03-agent-with-tools/    # Function calling
│   ├── 04-real-ticket-creation/# MAIN production system
│   ├── 05-triage-plugin/       # Copilot Studio integration
│   ├── 06-agentic-retrieval/   # Query planning + parallel search
│   ├── 07-multi-agent-orchestration/ # Local multi-agent
│   └── 08-foundry-cloud-agent/ # Foundry hosted agent
├── demos-ui/                   # Unified UI (Container Apps)
│   ├── frontend/               # React + Vite + Fluent UI
│   ├── backend/                # Express.js demo endpoints
│   └── Dockerfile              # Multi-stage container build
├── infra/                      # Bicep infrastructure
│   ├── main.bicep              # Main template
│   ├── parameters.dev.json     # Environment config
│   └── modules/                # Individual resources
├── scripts/                    # Deployment automation
│   ├── deploy.ps1              # One-command deployment
│   ├── setup-graph-webhook.ps1 # App registration + webhook
│   └── verify-deployment.ps1   # Health checks
├── docs/                       # Architecture documentation
├── tests/                      # Test scenarios & scripts
└── sample-data/                # Test email scenarios
```

## Authentication Architecture

### Managed Identity (Service-to-Service) - PREFERRED
- Function App → Azure OpenAI: `Cognitive Services OpenAI User` role
- Function App → Azure AI Search: `Search Index Data Reader` role
- Function App → Key Vault: Access policy for secrets
- **No secrets stored** - tokens managed by Azure

### API Keys (External Services)
- Microsoft Graph: App registration with `Mail.Read` + `Mail.Send`
- Communication Services: Connection string (stored in Key Vault)
- RAG Function: x-functions-key for cross-function calls

**Configured in:** `infra/modules/role-assignments.bicep`

## Common Development Tasks

| Task                        | Command                                                                                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Add KB document**         | Add .md to `demos/02-rag-search/content/`, run `python ingest-kb.py`                                            |
| **Update triage logic**     | Modify `demos/04-real-ticket-creation/function/src/services/AIService.ts`                                       |
| **Deploy function code**    | `cd demos/04-real-ticket-creation/function && npm run build && func azure functionapp publish func-agents-<id>` |
| **Renew webhook**           | `.\scripts\setup-graph-webhook.ps1` (expires every 3 days)                                                      |
| **Check deployment health** | `.\scripts\verify-deployment.ps1 -ResourceGroup rg-smart-agents-dev`                                            |
| **View function logs**      | Application Insights → Transaction Search                                                                       |
| **Test RAG endpoint**       | `.\tests\test-demo02-rag.ps1`                                                                                   |

## Testing

### Email Test Scenarios
Located in `sample-data/tickets/TEST-EMAIL-SCENARIOS.md`:

- **VPN Issue:** "My VPN keeps disconnecting every 5 minutes"
  - Expected: Category=Network, Priority=Medium
- **Password Reset:** "I can't log in, forgot my password"
  - Expected: Category=Access, Priority=Medium
- **Billing Query:** "Double charged on my last invoice"
  - Expected: Category=Billing, Priority=High

### Quick Health Checks

```powershell
# Full deployment verification
.\scripts\verify-deployment.ps1 -ResourceGroup rg-smart-agents-dev

# Check webhook status
curl https://func-agents-<id>.azurewebsites.net/api/managesubscription

# Test RAG endpoint
curl -X POST https://func-rag-<id>.azurewebsites.net/api/rag-search `
  -H "x-functions-key: <key>" `
  -H "Content-Type: application/json" `
  -d '{"question": "How to reset password?"}'
```

## Documentation

- [Architecture Diagram](docs/ARCHITECTURE-DIAGRAM.md)
- [Deployment Guide](docs/DEPLOYMENT-GUIDE.md)
- [Deployment Automation](docs/DEPLOYMENT-AUTOMATION.md)
- [Webhook Management](docs/WEBHOOK-MANAGEMENT.md)
- [Container Deployment](docs/DEPLOYMENT-CONTAINER-SUMMARY.md)

## Troubleshooting

### No Email Response
1. Check domain linked: `.\scripts\post-deploy-communication-services.ps1`
2. Verify RAG_API_KEY configured: `az functionapp config appsettings list --name func-agents-<id> --query "[?name=='RAG_API_KEY']"`
3. View logs in Application Insights

### RAG Returns Low Confidence (0.3)
- RAG_API_KEY missing or incorrect
- Re-run `.\scripts\setup-graph-webhook.ps1`

### Webhook Not Processing Emails
- Check subscription: `GET /api/managesubscription`
- Renew if expired: `POST /api/managesubscription`
- Graph webhooks expire every 3 days

### Duplicate Emails
- Verify latest code deployed (deduplication via EmailMessageId as RowKey)
- Check Table Storage for EmailMessageId values



## Contributing

This is a demonstration project for ESPC 2025. For questions or issues, see the documentation in the `docs/` folder.



---

**Presented at ESPC 2025** | [GitHub Repository](https://github.com/LuiseFreese/espc25-smart-support-agent)
