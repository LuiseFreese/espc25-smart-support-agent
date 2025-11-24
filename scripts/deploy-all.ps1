# Deploy Everything - Complete deployment script for all demos
# Handles: Demo UI (01, 02, 03, 06, 07) + RAG Function (02) + Main Functions (04) + Tool Functions (03)

param(
    [Parameter(Mandatory=$false)]
    [string]$ResourceGroup = "rg-smart-agents-dev"
)

$ErrorActionPreference = "Stop"

Write-Host "`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  Deploy All Demos - Complete System Deployment            ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

# Get function app names
Write-Host "Finding Azure resources..." -ForegroundColor Yellow
$ragFunctionApp = az functionapp list --resource-group $ResourceGroup --query "[?contains(name, 'func-rag')].name" -o tsv | Select-Object -First 1
$agentsFunctionApp = az functionapp list --resource-group $ResourceGroup --query "[?contains(name, 'func-agents')].name" -o tsv | Select-Object -First 1
$demoAppService = az webapp list --resource-group $ResourceGroup --query "[?contains(name, 'app-demos-backend')].name" -o tsv | Select-Object -First 1

Write-Host "  RAG Function: $ragFunctionApp" -ForegroundColor Gray
Write-Host "  Agents Function: $agentsFunctionApp" -ForegroundColor Gray
Write-Host "  Demo UI App Service: $demoAppService" -ForegroundColor Gray

if (-not $ragFunctionApp -or -not $agentsFunctionApp -or -not $demoAppService) {
    Write-Host "❌ One or more Azure resources not found" -ForegroundColor Red
    exit 1
}

# ============================================================
# PART 1: Deploy Demo 02 RAG Function (Python)
# ============================================================
Write-Host "`n[1/4] Deploying Demo 02 RAG Function (Python)..." -ForegroundColor Yellow
$ragFunctionPath = Join-Path $PSScriptRoot "..\demos\02-rag-search\rag-function"
Push-Location $ragFunctionPath

Write-Host "  Deploying to $ragFunctionApp..." -ForegroundColor Gray
func azure functionapp publish $ragFunctionApp 2>&1 | Out-Null

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ RAG Function deployed" -ForegroundColor Green
} else {
    Write-Host "❌ RAG Function deployment failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

# ============================================================
# PART 2: Deploy Demo 04 Main Functions (includes Demo 03 tools & Demo 05 endpoints)
# ============================================================
Write-Host "`n[2/4] Deploying Main Functions (Demo 04 + Demo 03 tools)..." -ForegroundColor Yellow

# Step 2.1: Copy Demo 03 GetOrderStatus function into Demo 04
$demo03ToolPath = Join-Path $PSScriptRoot "..\demos\03-agent-with-tools\function-tool\src"
$demo04FunctionPath = Join-Path $PSScriptRoot "..\demos\04-real-ticket-creation\function"

Write-Host "  Copying Demo 03 GetOrderStatus function..." -ForegroundColor Gray
Copy-Item -Path "$demo03ToolPath\GetOrderStatus" -Destination "$demo04FunctionPath\src\functions\" -Recurse -Force

# Step 2.2: Add GetOrderStatus registration to index.ts if not present
$indexPath = "$demo04FunctionPath\src\index.ts"
$indexContent = Get-Content $indexPath -Raw

if ($indexContent -notmatch "GetOrderStatus") {
    Write-Host "  Registering GetOrderStatus in index.ts..." -ForegroundColor Gray
    
    # Add import at top (after other imports)
    $indexContent = $indexContent -replace "(import './functions/PingStorage';)", "`$1`nimport { getOrderStatus } from './functions/GetOrderStatus/index';"
    
    # Add registration before the DISABLED comment
    $indexContent = $indexContent -replace "(// DISABLED: Use Graph webhook)", "app.http('GetOrderStatus', {`n  methods: ['GET'],`n  authLevel: 'anonymous',`n  handler: getOrderStatus`n});`n`n`$1"
    
    Set-Content -Path $indexPath -Value $indexContent
}

# Step 2.3: Build and Deploy Demo 04 Functions (now includes everything)
Push-Location $demo04FunctionPath

Write-Host "  Building Demo 04 functions..." -ForegroundColor Gray
npm install --silent 2>&1 | Out-Null
npm run build 2>&1 | Out-Null

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Demo 04 function build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}

Write-Host "  Deploying to $agentsFunctionApp..." -ForegroundColor Gray
Write-Host "    Includes: GraphWebhook, ProcessSupportEmail, triage, answer, ticket, GetOrderStatus, CreateTicket" -ForegroundColor DarkGray
func azure functionapp publish $agentsFunctionApp 2>&1 | Out-Null

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Main Functions deployed (Demo 03, 04, 05 endpoints)" -ForegroundColor Green
} else {
    Write-Host "❌ Function deployment failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

# ============================================================
# PART 3: Build Demo 03 Agent + Demo 07 Multi-Agent
# ============================================================
Write-Host "`n[3/4] Building Demo 03 Agent + Demo 07 Multi-Agent..." -ForegroundColor Yellow

# Build Demo 03 Agent
$demo03AgentPath = Join-Path $PSScriptRoot "..\demos\03-agent-with-tools\agent"
Push-Location $demo03AgentPath

Write-Host "  Building Demo 03 agent..." -ForegroundColor Gray
npm install --silent 2>&1 | Out-Null
npx tsc 2>&1 | Out-Null

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Demo 03 agent build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

# Build Demo 07 Multi-Agent
$demo07Path = Join-Path $PSScriptRoot "..\demos\07-multi-agent-orchestration"
Push-Location $demo07Path

Write-Host "  Building Demo 07 multi-agent..." -ForegroundColor Gray
npm install --silent 2>&1 | Out-Null
npx tsc 2>&1 | Out-Null

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Demo 07 multi-agent build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

Write-Host "✓ Agent builds completed" -ForegroundColor Green

# ============================================================
# PART 4: Build Frontend + Backend + Deploy Demo UI
# ============================================================
Write-Host "`n[4/4] Building and Deploying Demo UI..." -ForegroundColor Yellow

# Build Frontend
$frontendPath = Join-Path $PSScriptRoot "..\demos-ui\frontend"
Push-Location $frontendPath

Write-Host "  Building frontend..." -ForegroundColor Gray
npm install --silent 2>&1 | Out-Null
npm run build 2>&1 | Out-Null

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Frontend build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

# Build Backend + Create Deployment Package
$backendPath = Join-Path $PSScriptRoot "..\demos-ui\backend"
Push-Location $backendPath

Write-Host "  Building backend..." -ForegroundColor Gray
npm install --silent 2>&1 | Out-Null
npm run build 2>&1 | Out-Null

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Backend build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}

Write-Host "  Copying frontend dist..." -ForegroundColor Gray
Remove-Item -Recurse -Force frontend -ErrorAction SilentlyContinue
Copy-Item -Recurse -Force ..\frontend\dist frontend

Write-Host "  Copying Demo 03 agent..." -ForegroundColor Gray
$demo03TargetPath = "demos\03-agent-with-tools\agent"
Remove-Item -Recurse -Force $demo03TargetPath -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path "demos\03-agent-with-tools" | Out-Null
Copy-Item -Recurse -Force "..\..\demos\03-agent-with-tools\agent" $demo03TargetPath

Write-Host "  Copying Demo 07 multi-agent..." -ForegroundColor Gray
$demo07TargetPath = "demos\07-multi-agent-orchestration"
Remove-Item -Recurse -Force $demo07TargetPath -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path "demos" | Out-Null
Copy-Item -Recurse -Force "..\..\demos\07-multi-agent-orchestration" $demo07TargetPath

Write-Host "  Creating deployment package..." -ForegroundColor Gray
Remove-Item -Force deploy.zip -ErrorAction SilentlyContinue
Compress-Archive -Path dist,node_modules,package.json,frontend,demos -DestinationPath deploy.zip -Force

Write-Host "  Deploying to $demoAppService..." -ForegroundColor Gray
az webapp deployment source config-zip --resource-group $ResourceGroup --name $demoAppService --src deploy.zip --timeout 300 2>&1 | Out-Null

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Demo UI deployed successfully" -ForegroundColor Green
} else {
    Write-Host "❌ Demo UI deployment failed" -ForegroundColor Red
    Pop-Location
    exit 1
}

Pop-Location

# ============================================================
# DEPLOYMENT COMPLETE
# ============================================================
Write-Host "`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║  ✓ Complete Deployment Finished!                           ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Green

Write-Host "`nDeployed Resources:" -ForegroundColor Cyan
Write-Host "  Demo UI:         https://$demoAppService.azurewebsites.net" -ForegroundColor White
Write-Host "  RAG Function:    https://$ragFunctionApp.azurewebsites.net/api/rag-search" -ForegroundColor White
Write-Host "  Main Functions:  https://$agentsFunctionApp.azurewebsites.net/api/triage" -ForegroundColor White
Write-Host "  Tool Functions:  https://$agentsFunctionApp.azurewebsites.net/api/getorderstatus" -ForegroundColor White

Write-Host "`nWait 30-60 seconds for all apps to restart...`n" -ForegroundColor Yellow

Write-Host "What was deployed:" -ForegroundColor Cyan
Write-Host "  ✓ Demo 01 - AI Triage (in UI)" -ForegroundColor Green
Write-Host "  ✓ Demo 02 - RAG Search (RAG function + UI)" -ForegroundColor Green
Write-Host "  ✓ Demo 03 - Agent with Tools (tool functions + agent + UI)" -ForegroundColor Green
Write-Host "  ✓ Demo 04 - Email System (main functions)" -ForegroundColor Green
Write-Host "  ✓ Demo 06 - Agentic Retrieval (in UI)" -ForegroundColor Green
Write-Host "  ✓ Demo 07 - Multi-Agent (multi-agent + UI)" -ForegroundColor Green
Write-Host ""
