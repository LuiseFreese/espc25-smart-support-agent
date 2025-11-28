# Deploy Voice Integration to Azure

This guide walks you through deploying the voice-enabled Demo 02 to Azure.

## 🚀 One-Command Deployment

**Prerequisites:** Docker Desktop installed and running

The main deployment script now includes Speech Services AND Container Apps with FFmpeg:

```powershell
.\scripts\deploy.ps1 -SubscriptionId "<your-subscription-id>" -SupportEmail "support@yourdomain.com"
```

**Duration:** 60-75 minutes (complete infrastructure + voice services + Container Apps)

**What this deploys:**
- ✅ Azure Speech Services (STT + TTS)
- ✅ Docker container with FFmpeg pre-installed
- ✅ All demos UI with voice integration
- ✅ All Azure Functions (RAG, email system, tool functions)
- ✅ Graph webhook configuration
- ✅ Complete knowledge base ingestion

## 🎯 What Gets Deployed

### Core Infrastructure
- Azure OpenAI (GPT-5.1-chat + text-embedding-3-large)
- Azure AI Search (knowledge base with hybrid search)
- **Azure Speech Services** (STT + TTS for voice integration) ✨
- Azure Function Apps (RAG endpoint + main orchestration)
- Azure Communication Services (email automation)
- Application Insights (monitoring)
- Storage Account (ticket storage)

### Demos UI Backend
- App Service (Node.js 20) with:
  - Demo 02: RAG Search **with Voice Integration** 🎤
  - Demo 03: Agent with Tools
  - Demo 06: Agentic Retrieval
  - Demo 07: Multi-Agent Orchestration

### Environment Configuration
The deployment automatically configures:
- `AZURE_SPEECH_KEY` - Speech Services API key
- `AZURE_SPEECH_REGION` - Region (swedencentral)
- All OpenAI, Search, and Storage credentials

## 📋 Prerequisites

1. **Azure CLI** installed and logged in
2. **Node.js 20+** and npm
3. **Azure Functions Core Tools** v4
4. **Active Azure subscription** with Contributor role

## 🔧 Deployment Steps

### Integrated Container Deployment (Automatic)

The deploy.ps1 script now **automatically** deploys as a Docker container:

```powershell
# Single command - handles everything
.\scripts\deploy.ps1 -SubscriptionId "<your-sub-id>" -SupportEmail "support@yourdomain.com"
```

**The script will:**
1. ✅ Check if Docker Desktop is running
2. ✅ Deploy infrastructure (Speech Services, OpenAI, Search, etc.)
3. ✅ Build Docker image with FFmpeg
4. ✅ Push to Azure Container Registry
5. ✅ Deploy Container App with auto-scaling
6. ✅ Configure all environment variables
7. ✅ Set up RBAC roles (OpenAI, Search, Speech)
8. ✅ Deploy Function Apps
9. ✅ Configure Graph webhook

**If Docker is not running:**
- Script will skip Container App deployment
- All other infrastructure still deploys
- You can deploy manually later with:
  ```powershell
  .\scripts\redeploy-demo02-voice.ps1 -SubscriptionId "<your-sub-id>"
  ```

### Quick Updates (After Initial Deployment)

If you only changed demos UI code (frontend/backend):

```powershell
# Fast redeploy (5-10 minutes)
.\scripts\redeploy-demo02-voice.ps1 -SubscriptionId "<your-sub-id>"
```

**What it does:**
- Rebuilds Docker image with your changes
- Pushes to Azure Container Registry
- Updates Container App (no infrastructure changes)
- Preserves all environment variables and roles

## 🧪 Testing Deployment

After deployment completes:

1. **Get the URL from deployment output** (automatically displayed at end of deploy.ps1)

2. **Or retrieve it manually:**
   ```powershell
   $containerAppName = az containerapp list --resource-group rg-smart-agents-dev --query "[?contains(name, 'ca-demos-ui')].name" -o tsv
   $url = az containerapp show --name $containerAppName --resource-group rg-smart-agents-dev --query "properties.configuration.ingress.fqdn" -o tsv
   Write-Host "🌐 Demos UI: https://$url"
   ```

3. **Open in browser:**
   - Navigate to `https://ca-demos-ui-XXXXX.<region>.azurecontainerapps.io`
   - Click on **Demo 02: RAG Search**

4. **Test voice features:**
   - Click the **microphone button** (🎤)
   - Allow microphone permissions when prompted
   - Speak clearly: *"How do I reset my VPN password?"*
   - Watch the flow:
     1. Browser records your voice (WebM format)
     2. Backend converts with FFmpeg (WebM → WAV)
     3. Azure Speech transcribes (STT)
     4. RAG search finds answer
     5. GPT generates response
     6. Azure Speech synthesizes audio (TTS)
     7. MP3 plays automatically
   - Use **Stop Audio** button to interrupt playback
   - Try with different questions from the knowledge base

## 🔍 Troubleshooting

### Speech Services Not Found
If deployment can't find Speech Services:
```powershell
# Check if Speech Services exists
az cognitiveservices account list --resource-group rg-smart-agents-dev --query "[?kind=='SpeechServices']"

# If missing, deploy infrastructure again
cd infra
az deployment sub create --location swedencentral --template-file main.bicep --parameters @parameters.dev.json
```

### Voice Features Not Working
Check web app configuration:
```powershell
$appName = az webapp list --resource-group rg-smart-agents-dev --query "[?contains(name, 'app-demos-backend')].name" -o tsv
az webapp config appsettings list --name $appName --resource-group rg-smart-agents-dev --query "[?name=='AZURE_SPEECH_KEY' || name=='AZURE_SPEECH_REGION']"
```

### FFmpeg Missing
FFmpeg is not installed in Azure App Service by default. You have two options:

**Option 1: Use Custom Docker Container** (Recommended for production)
Create a Dockerfile with FFmpeg:
```dockerfile
FROM node:20-alpine
RUN apk add --no-cache ffmpeg
WORKDIR /app
COPY . .
RUN npm install --production
CMD ["node", "dist/server-unified.js"]
```

**Option 2: Use Linux App Service with Extensions**
Switch to Linux App Service and install FFmpeg via startup script.

### Audio Files Not Playing
- Check App Service logs: `az webapp log tail --name $appName --resource-group rg-smart-agents-dev`
- Verify `/audio/` directory is created (may need persistent storage)
- Consider using Azure Blob Storage for audio files instead of local filesystem

## 📊 Monitoring

View logs and metrics:
```powershell
# Stream logs
az webapp log tail --name app-demos-backend-XXXXX --resource-group rg-smart-agents-dev

# Check Application Insights
$appInsights = az monitor app-insights component show --resource-group rg-smart-agents-dev --query "[0].appId" -o tsv
Write-Host "📊 Application Insights: https://portal.azure.com/#@/resource/subscriptions/.../microsoft.insights/components/..."
```

## 💰 Cost Estimates

With voice integration added:
- **Azure Speech Services (S0):** ~$1-2 per 1000 transactions (STT + TTS)
- **Existing services:** ~$50-100/month (OpenAI, Search, App Services)

**Total estimated:** ~$60-120/month depending on usage

## 🚀 Next Steps

After successful deployment:

1. **Test all demos** to ensure voice works end-to-end
2. **Configure custom domain** for production use
3. **Set up CI/CD** with GitHub Actions for automatic deployments
4. **Monitor Speech Services usage** in Azure Portal
5. **Consider voice command expansion** (trigger agents, create tickets, etc.)

## 🎤 Demo Script for Deployed Version

> *"Let me show you our AI support agent running in Azure with full voice integration..."*

1. Open deployed URL in browser
2. Navigate to Demo 02
3. Click microphone → speak question
4. Show real-time processing in Azure
5. Demonstrate audio playback and stop control
6. Check Application Insights for telemetry

---

**The voice-enabled smart support agent is now live in Azure! 🎉**
