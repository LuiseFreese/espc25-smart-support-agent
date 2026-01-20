# Deploy Demos UI as Docker Container to Azure Container Apps
# Includes FFmpeg support for voice integration
# Usage: .\scripts\deploy-container.ps1 -SubscriptionId <sub-id> -ResourceGroup <rg-name>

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
Write-Host "║  Deploy Demos UI with Voice Integration (Docker)          ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

# Set subscription
az account set --subscription $SubscriptionId

# Get unique ID from existing resources
$uniqueId = az resource list --resource-group $ResourceGroup --query "[?type=='Microsoft.Web/sites' && contains(name, 'func-agents')].name" -o tsv | Select-Object -First 1
if ($uniqueId) {
    $uniqueId = $uniqueId -replace 'func-agents-',''
    Write-Host "✓ Using unique ID: $uniqueId" -ForegroundColor Green
} else {
    $uniqueId = -join ((97..122) | Get-Random -Count 6 | ForEach-Object {[char]$_})
    Write-Host "⚠️  No existing deployment found, using new ID: $uniqueId" -ForegroundColor Yellow
}

# Create or get Container Registry
$acrName = "acragents$uniqueId"
Write-Host "`n[1/5] Setting up Azure Container Registry..." -ForegroundColor Cyan

$existingAcr = az acr show --name $acrName --resource-group $ResourceGroup 2>$null
if (-not $existingAcr) {
    Write-Host "  Creating Container Registry: $acrName..." -ForegroundColor Gray
    az acr create `
        --name $acrName `
        --resource-group $ResourceGroup `
        --location $Location `
        --sku Basic `
        --admin-enabled true | Out-Null
    Write-Host "  ✓ Container Registry created" -ForegroundColor Green
} else {
    Write-Host "  ℹ️  Container Registry already exists" -ForegroundColor Gray
}

# Build and push Docker image
Write-Host "`n[2/5] Building Docker image..." -ForegroundColor Cyan
Push-Location "$PSScriptRoot\.."

# Build the image locally (build context = repo root, Dockerfile in demos-ui/)
Write-Host "  Building demos-ui:$ImageTag..." -ForegroundColor Gray
docker build -t demos-ui:$ImageTag -f demos-ui/Dockerfile .
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Docker build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Write-Host "  ✓ Docker image built" -ForegroundColor Green

# Tag for ACR
$acrLoginServer = az acr show --name $acrName --resource-group $ResourceGroup --query "loginServer" -o tsv
docker tag demos-ui:$ImageTag "$acrLoginServer/demos-ui:$ImageTag"

# Login to ACR
Write-Host "  Logging into Container Registry..." -ForegroundColor Gray
az acr login --name $acrName | Out-Null

# Push image
Write-Host "  Pushing image to ACR (this may take a few minutes)..." -ForegroundColor Gray
docker push "$acrLoginServer/demos-ui:$ImageTag"
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Docker push failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Write-Host "  ✓ Image pushed to ACR" -ForegroundColor Green

Pop-Location

# Get configuration from existing resources
Write-Host "`n[3/5] Retrieving Azure resource configuration..." -ForegroundColor Cyan

$openaiName = az cognitiveservices account list --resource-group $ResourceGroup --query "[?kind=='OpenAI'].name" -o tsv
$openaiKey = az cognitiveservices account keys list --name $openaiName --resource-group $ResourceGroup --query "key1" -o tsv
$openaiEndpoint = "https://$openaiName.openai.azure.com/"

$searchName = az search service list --resource-group $ResourceGroup --query "[0].name" -o tsv
$searchKey = az search admin-key show --service-name $searchName --resource-group $ResourceGroup --query "primaryKey" -o tsv
$searchEndpoint = "https://$searchName.search.windows.net"

$speechName = az cognitiveservices account list --resource-group $ResourceGroup --query "[?kind=='SpeechServices'].name" -o tsv
$speechKey = az cognitiveservices account keys list --name $speechName --resource-group $ResourceGroup --query "key1" -o tsv
$speechRegion = az cognitiveservices account show --name $speechName --resource-group $ResourceGroup --query "location" -o tsv

$storageAccountName = az storage account list --resource-group $ResourceGroup --query "[?contains(name, 'stagents')].name" -o tsv | Select-Object -First 1
$storageKey = az storage account keys list --account-name $storageAccountName --resource-group $ResourceGroup --query "[0].value" -o tsv

$funcRag = az functionapp list --resource-group $ResourceGroup --query "[?contains(name, 'func-rag')].name" -o tsv | Select-Object -First 1
$ragEndpoint = "https://$funcRag.azurewebsites.net/api"
$ragFunctionKey = az functionapp keys list --name $funcRag --resource-group $ResourceGroup --query "functionKeys.default" -o tsv 2>$null

$funcAgents = az functionapp list --resource-group $ResourceGroup --query "[?contains(name, 'func-agents')].name" -o tsv | Select-Object -First 1
$agentsFunctionUrl = "https://$funcAgents.azurewebsites.net/api"

Write-Host "  ✓ Configuration retrieved" -ForegroundColor Green

# Deploy Container App
Write-Host "`n[4/5] Deploying Container App..." -ForegroundColor Cyan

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

# Get Container App URL
$containerAppName = "ca-demos-ui-$uniqueId"
$containerAppUrl = az containerapp show --name $containerAppName --resource-group $ResourceGroup --query "properties.configuration.ingress.fqdn" -o tsv

# Grant role assignments for managed identity
Write-Host "`n[5/5] Configuring role assignments..." -ForegroundColor Cyan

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

Write-Host "`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║  Deployment Complete! 🎉                                   ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════════════════════════╝`n" -ForegroundColor Green

Write-Host "🌐 Demos UI URL: https://$containerAppUrl" -ForegroundColor Cyan
Write-Host "📊 Container App: $containerAppName" -ForegroundColor Gray
Write-Host "🐳 Image: $acrLoginServer/demos-ui:$ImageTag`n" -ForegroundColor Gray

Write-Host "Test the voice integration at:" -ForegroundColor Yellow
Write-Host "  https://$containerAppUrl/demo02`n" -ForegroundColor White

Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "  1. Open the URL above in your browser" -ForegroundColor Gray
Write-Host "  2. Click on Demo 02: RAG Search" -ForegroundColor Gray
Write-Host "  3. Click the microphone button and speak" -ForegroundColor Gray
Write-Host "  4. Listen to the AI voice response`n" -ForegroundColor Gray
