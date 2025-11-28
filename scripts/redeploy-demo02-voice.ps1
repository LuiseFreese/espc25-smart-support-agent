# Quick Deploy Demo 02 Voice Integration (Container Only)
# Assumes infrastructure already exists from previous deployment
# Duration: ~5-10 minutes
# Usage: .\scripts\redeploy-demo02-voice.ps1 -SubscriptionId <sub-id>

param(
    [Parameter(Mandatory=$true)]
    [string]$SubscriptionId,

    [Parameter(Mandatory=$false)]
    [string]$ResourceGroup = "rg-smart-agents-dev",

    [Parameter(Mandatory=$false)]
    [string]$Location = "swedencentral",

    [Parameter(Mandatory=$false)]
    [string]$ImageTag = "latest"
)

$ErrorActionPreference = "Stop"

Write-Host "`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  Quick Deploy: Demo 02 Voice Integration (5-10 min)       ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

# Set subscription
az account set --subscription $SubscriptionId

# Get unique ID from existing resources
Write-Host "[1/5] Detecting existing deployment..." -ForegroundColor Cyan
$existingFunc = az functionapp list --resource-group $ResourceGroup --query "[?contains(name, 'func-agents')].name" -o tsv 2>$null | Select-Object -First 1

if (-not $existingFunc) {
    Write-Host "❌ No existing deployment found in $ResourceGroup" -ForegroundColor Red
    Write-Host "   Run the full deployment first: .\scripts\deploy.ps1" -ForegroundColor Yellow
    exit 1
}

$uniqueId = $existingFunc -replace 'func-agents-',''
Write-Host "  ✓ Found deployment with ID: $uniqueId" -ForegroundColor Green

# Check if Container Registry exists, create if not
$acrName = "acragents$uniqueId"
Write-Host "`n[2/5] Container Registry..." -ForegroundColor Cyan

$existingAcr = az acr show --name $acrName --resource-group $ResourceGroup --query "name" -o tsv 2>$null
if (-not $existingAcr) {
    Write-Host "  Creating Container Registry: $acrName..." -ForegroundColor Gray
    az acr create `
        --name $acrName `
        --resource-group $ResourceGroup `
        --location $Location `
        --sku Basic `
        --admin-enabled true `
        --output none
    Write-Host "  ✓ Container Registry created" -ForegroundColor Green
} else {
    Write-Host "  ✓ Using existing Container Registry: $acrName" -ForegroundColor Green
}

# Build and push Docker image
Write-Host "`n[3/5] Building and pushing Docker image..." -ForegroundColor Cyan
Push-Location "$PSScriptRoot\..\demos-ui"

Write-Host "  Building demos-ui:$ImageTag..." -ForegroundColor Gray
docker build -t demos-ui:$ImageTag -f Dockerfile . 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Docker build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}

$acrLoginServer = az acr show --name $acrName --resource-group $ResourceGroup --query "loginServer" -o tsv
docker tag demos-ui:$ImageTag "$acrLoginServer/demos-ui:$ImageTag"

Write-Host "  Pushing to ACR..." -ForegroundColor Gray
az acr login --name $acrName --output none
docker push "$acrLoginServer/demos-ui:$ImageTag" 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Docker push failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Write-Host "  ✓ Image pushed: $acrLoginServer/demos-ui:$ImageTag" -ForegroundColor Green

Pop-Location

# Get configuration from existing resources
Write-Host "`n[4/5] Retrieving configuration..." -ForegroundColor Cyan

$openaiName = az cognitiveservices account list --resource-group $ResourceGroup --query "[?kind=='OpenAI'].name" -o tsv
$openaiEndpoint = "https://$openaiName.openai.azure.com/"
Write-Host "  ✓ OpenAI: $openaiName" -ForegroundColor Gray

$searchName = az search service list --resource-group $ResourceGroup --query "[0].name" -o tsv
$searchEndpoint = "https://$searchName.search.windows.net"
Write-Host "  ✓ Search: $searchName" -ForegroundColor Gray

$speechName = az cognitiveservices account list --resource-group $ResourceGroup --query "[?kind=='SpeechServices'].name" -o tsv
$speechRegion = az cognitiveservices account show --name $speechName --resource-group $ResourceGroup --query "location" -o tsv
Write-Host "  ✓ Speech: $speechName ($speechRegion)" -ForegroundColor Gray

$storageAccountName = az storage account list --resource-group $ResourceGroup --query "[?contains(name, 'stagents')].name" -o tsv | Select-Object -First 1
Write-Host "  ✓ Storage: $storageAccountName" -ForegroundColor Gray

$funcRag = az functionapp list --resource-group $ResourceGroup --query "[?contains(name, 'func-rag')].name" -o tsv | Select-Object -First 1
$ragEndpoint = "https://$funcRag.azurewebsites.net/api/rag-search"
Write-Host "  ✓ RAG Function: $funcRag" -ForegroundColor Gray

$funcAgents = az functionapp list --resource-group $ResourceGroup --query "[?contains(name, 'func-agents')].name" -o tsv | Select-Object -First 1
$agentsFunctionUrl = "https://$funcAgents.azurewebsites.net/api"
Write-Host "  ✓ Agents Function: $funcAgents" -ForegroundColor Gray

# Get secrets
Write-Host "  Retrieving keys..." -ForegroundColor Gray
$openaiKey = az cognitiveservices account keys list --name $openaiName --resource-group $ResourceGroup --query "key1" -o tsv
$searchKey = az search admin-key show --service-name $searchName --resource-group $ResourceGroup --query "primaryKey" -o tsv
$speechKey = az cognitiveservices account keys list --name $speechName --resource-group $ResourceGroup --query "key1" -o tsv
$storageKey = az storage account keys list --account-name $storageAccountName --resource-group $ResourceGroup --query "[0].value" -o tsv
$ragFunctionKey = az functionapp keys list --name $funcRag --resource-group $ResourceGroup --query "functionKeys.default" -o tsv 2>$null

if (-not $ragFunctionKey) {
    $ragFunctionKey = ""
}

Write-Host "  ✓ All configuration retrieved" -ForegroundColor Green

# Deploy or update Container App
Write-Host "`n[5/5] Deploying Container App..." -ForegroundColor Cyan

$containerAppName = "ca-demos-ui-$uniqueId"
$existingContainerApp = az containerapp show --name $containerAppName --resource-group $ResourceGroup --query "name" -o tsv 2>$null

if ($existingContainerApp) {
    Write-Host "  Updating existing Container App: $containerAppName..." -ForegroundColor Gray
    
    # Update container app with new image
    az containerapp update `
        --name $containerAppName `
        --resource-group $ResourceGroup `
        --image "$acrLoginServer/demos-ui:$ImageTag" `
        --set-env-vars `
            "AZURE_OPENAI_ENDPOINT=$openaiEndpoint" `
            "AZURE_OPENAI_DEPLOYMENT=gpt-5-1-chat" `
            "AZURE_AI_SEARCH_ENDPOINT=$searchEndpoint" `
            "AZURE_AI_SEARCH_INDEX=kb-support" `
            "AZURE_SPEECH_REGION=$speechRegion" `
            "STORAGE_ACCOUNT_NAME=$storageAccountName" `
            "RAG_ENDPOINT=$ragEndpoint" `
            "AZURE_FUNCTION_APP_URL=$agentsFunctionUrl" `
            "PORT=8080" `
            "NODE_ENV=production" `
        --output none
    
    Write-Host "  ✓ Container App updated" -ForegroundColor Green
} else {
    Write-Host "  Creating new Container App: $containerAppName..." -ForegroundColor Gray
    
    # Deploy using Bicep
    az deployment group create `
        --resource-group $ResourceGroup `
        --template-file "$PSScriptRoot\..\infra\modules\container-app.bicep" `
        --parameters `
            uniqueId=$uniqueId `
            location=$Location `
            containerRegistryName=$acrName `
            imageName="demos-ui:$ImageTag" `
            openaiEndpoint=$openaiEndpoint `
            openaiApiKey=$openaiKey `
            searchEndpoint=$searchEndpoint `
            searchApiKey=$searchKey `
            speechServicesKey=$speechKey `
            speechServicesRegion=$speechRegion `
            storageAccountName=$storageAccountName `
            storageAccountKey=$storageKey `
            ragEndpoint=$ragEndpoint `
            ragFunctionKey=$ragFunctionKey `
            agentsFunctionUrl=$agentsFunctionUrl `
        --output none
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Container App deployment failed" -ForegroundColor Red
        exit 1
    }
    
    Write-Host "  ✓ Container App deployed" -ForegroundColor Green
    
    # Grant role assignments for new container app
    Write-Host "  Configuring role assignments..." -ForegroundColor Gray
    
    Start-Sleep -Seconds 10 # Wait for managed identity to propagate
    
    $containerAppPrincipalId = az containerapp show --name $containerAppName --resource-group $ResourceGroup --query "identity.principalId" -o tsv
    
    # Grant Cognitive Services OpenAI User role
    $openaiId = az cognitiveservices account show --name $openaiName --resource-group $ResourceGroup --query "id" -o tsv
    az role assignment create `
        --role "Cognitive Services OpenAI User" `
        --assignee $containerAppPrincipalId `
        --scope $openaiId `
        --output none 2>$null
    
    # Grant Search Index Data Reader role
    $searchId = az search service show --name $searchName --resource-group $ResourceGroup --query "id" -o tsv
    az role assignment create `
        --role "Search Index Data Reader" `
        --assignee $containerAppPrincipalId `
        --scope $searchId `
        --output none 2>$null
    
    # Grant Cognitive Services Speech User role
    $speechId = az cognitiveservices account show --name $speechName --resource-group $ResourceGroup --query "id" -o tsv
    az role assignment create `
        --role "Cognitive Services Speech User" `
        --assignee $containerAppPrincipalId `
        --scope $speechId `
        --output none 2>$null
    
    Write-Host "  ✓ Role assignments configured" -ForegroundColor Green
}

# Get Container App URL
$containerAppUrl = az containerapp show --name $containerAppName --resource-group $ResourceGroup --query "properties.configuration.ingress.fqdn" -o tsv

Write-Host "`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║  Demo 02 Voice Integration Deployed! 🎉                    ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════════════════════════╝`n" -ForegroundColor Green

Write-Host "🌐 Demos UI URL: https://$containerAppUrl" -ForegroundColor Cyan
Write-Host "🎤 Voice Demo: https://$containerAppUrl (navigate to Demo 02)" -ForegroundColor Cyan
Write-Host "📊 Container App: $containerAppName" -ForegroundColor Gray
Write-Host "🐳 Image: $acrLoginServer/demos-ui:$ImageTag`n" -ForegroundColor Gray

Write-Host "✅ Test voice integration:" -ForegroundColor Yellow
Write-Host "  1. Open the URL above" -ForegroundColor Gray
Write-Host "  2. Click 'Demo 02: RAG Search'" -ForegroundColor Gray
Write-Host "  3. Click the microphone button 🎤" -ForegroundColor Gray
Write-Host "  4. Speak your question" -ForegroundColor Gray
Write-Host "  5. Listen to the AI voice response`n" -ForegroundColor Gray

Write-Host "📊 View logs:" -ForegroundColor Yellow
Write-Host "  az containerapp logs show --name $containerAppName --resource-group $ResourceGroup --follow`n" -ForegroundColor Gray
