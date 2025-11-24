# Redeploy Unified Demo UI (Backend + Frontend)
# This deploys the main demo UI that serves demos 01, 02, 03, 06, 07

param(
    [Parameter(Mandatory=$false)]
    [string]$ResourceGroup = "rg-smart-agents-dev"
)

$ErrorActionPreference = "Stop"

Write-Host "`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  Redeploy Unified Demo UI                                  ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

# Get app service name
$appName = az webapp list --resource-group $ResourceGroup --query "[?contains(name, 'app-demos-backend')].name" -o tsv | Select-Object -First 1

if (-not $appName) {
    Write-Host "❌ App Service not found in resource group: $ResourceGroup" -ForegroundColor Red
    exit 1
}

Write-Host "Found App Service: $appName" -ForegroundColor Yellow

# Step 1: Build Demo 03 Agent
Write-Host "`n[1/5] Building Demo 03 Agent..." -ForegroundColor Yellow
$demo03AgentPath = Join-Path $PSScriptRoot "..\demos\03-agent-with-tools\agent"
Push-Location $demo03AgentPath

Write-Host "  Installing dependencies..." -ForegroundColor Gray
npm install --silent 2>&1 | Out-Null

Write-Host "  Compiling TypeScript..." -ForegroundColor Gray
npx tsc 2>&1 | Out-Null

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Demo 03 Agent built" -ForegroundColor Green
} else {
    Write-Host "❌ Demo 03 Agent build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

# Step 2: Build Demo 06 (Agentic Retrieval is already in backend)
Write-Host "`n[2/5] Demo 06 code is already in backend/src" -ForegroundColor Yellow
Write-Host "✓ Skipping separate build" -ForegroundColor Green

# Step 3: Build Demo 07 Multi-Agent
Write-Host "`n[3/5] Building Demo 07 Multi-Agent..." -ForegroundColor Yellow
$demo07Path = Join-Path $PSScriptRoot "..\demos\07-multi-agent-orchestration"
Push-Location $demo07Path

Write-Host "  Installing dependencies..." -ForegroundColor Gray
npm install --silent 2>&1 | Out-Null

Write-Host "  Compiling TypeScript..." -ForegroundColor Gray
npx tsc 2>&1 | Out-Null

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Demo 07 Multi-Agent built" -ForegroundColor Green
} else {
    Write-Host "❌ Demo 07 Multi-Agent build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

# Step 4: Build Frontend
Write-Host "`n[4/5] Building Frontend..." -ForegroundColor Yellow
$frontendPath = Join-Path $PSScriptRoot "..\demos-ui\frontend"
Push-Location $frontendPath

Write-Host "  Installing dependencies..." -ForegroundColor Gray
npm install --silent 2>&1 | Out-Null

Write-Host "  Running Vite build..." -ForegroundColor Gray
npm run build 2>&1 | Out-Null

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Frontend built" -ForegroundColor Green
} else {
    Write-Host "❌ Frontend build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

# Step 5: Build Backend and Deploy
Write-Host "`n[5/5] Building and Deploying Backend..." -ForegroundColor Yellow
$backendPath = Join-Path $PSScriptRoot "..\demos-ui\backend"
Push-Location $backendPath

Write-Host "  Installing dependencies..." -ForegroundColor Gray
npm install --silent 2>&1 | Out-Null

Write-Host "  Compiling TypeScript..." -ForegroundColor Gray
npm run build 2>&1 | Out-Null

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Backend build failed" -ForegroundColor Red
    Pop-Location
    exit 1
}

Write-Host "  Copying frontend dist to backend..." -ForegroundColor Gray
Remove-Item -Recurse -Force frontend -ErrorAction SilentlyContinue
Copy-Item -Recurse -Force ..\frontend\dist frontend

Write-Host "  Copying Demo 03 agent to backend..." -ForegroundColor Gray
$demo03TargetPath = "demos\03-agent-with-tools\agent"
Remove-Item -Recurse -Force $demo03TargetPath -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path "demos\03-agent-with-tools" | Out-Null
Copy-Item -Recurse -Force "..\..\demos\03-agent-with-tools\agent" $demo03TargetPath

Write-Host "  Copying Demo 07 multi-agent to backend..." -ForegroundColor Gray
$demo07TargetPath = "demos\07-multi-agent-orchestration"
Remove-Item -Recurse -Force $demo07TargetPath -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path "demos" | Out-Null
Copy-Item -Recurse -Force "..\..\demos\07-multi-agent-orchestration" $demo07TargetPath

Write-Host "  Creating deployment package..." -ForegroundColor Gray
Remove-Item -Force deploy.zip -ErrorAction SilentlyContinue
Compress-Archive -Path dist,node_modules,package.json,frontend,demos -DestinationPath deploy.zip -Force

Write-Host "  Deploying to Azure..." -ForegroundColor Gray
az webapp deployment source config-zip --resource-group $ResourceGroup --name $appName --src deploy.zip --timeout 300 2>&1 | Out-Null

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Backend deployed successfully" -ForegroundColor Green
} else {
    Write-Host "❌ Backend deployment failed" -ForegroundColor Red
    Pop-Location
    exit 1
}

Pop-Location

Write-Host "`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║  ✓ Deployment Complete!                                    ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Green
Write-Host "`nDemo UI URL: https://$appName.azurewebsites.net" -ForegroundColor Cyan
Write-Host "Wait 30-60 seconds for the app to restart...`n" -ForegroundColor Yellow
