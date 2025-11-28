#!/usr/bin/env pwsh

<#
.SYNOPSIS
    Deploy Speech Services and update environment variables for voice functionality

.DESCRIPTION
    This script deploys the updated infrastructure with Speech Services and automatically
    updates the local environment file with the Speech Service credentials.

.PARAMETER ResourceGroupName
    The name of the resource group (defaults to rg-smart-agents-dev)

.PARAMETER SubscriptionId
    The Azure subscription ID to use for deployment
#>

param(
    [string]$ResourceGroupName = "rg-smart-agents-dev",
    [string]$SubscriptionId = ""
)

# Set error action preference
$ErrorActionPreference = "Stop"

Write-Host "🚀 Deploying Speech Services infrastructure..." -ForegroundColor Green

# Ensure Azure CLI is logged in
if (-not $SubscriptionId) {
    Write-Host "❌ Please provide a subscription ID" -ForegroundColor Red
    Write-Host "Usage: .\deploy-speech-services.ps1 -SubscriptionId 'your-subscription-id'" -ForegroundColor Yellow
    exit 1
}

# Set subscription context
Write-Host "🔄 Setting Azure subscription context..." -ForegroundColor Yellow
az account set --subscription $SubscriptionId

# Deploy the updated infrastructure
Write-Host "📦 Deploying infrastructure with Speech Services..." -ForegroundColor Yellow
$deploymentResult = az deployment sub create `
    --location swedencentral `
    --template-file infra/main.bicep `
    --parameters @infra/parameters.dev.json `
    --query "properties.outputs" `
    --output json

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Infrastructure deployment failed" -ForegroundColor Red
    exit 1
}

# Parse deployment outputs
$outputs = $deploymentResult | ConvertFrom-Json

# Get Speech Services details
$speechServicesName = $outputs.speechServicesName.value
$speechServicesKey = $outputs.speechServicesKey.value
$speechServicesRegion = $outputs.speechServicesRegion.value

Write-Host "✅ Infrastructure deployed successfully!" -ForegroundColor Green
Write-Host "🎤 Speech Services: $speechServicesName" -ForegroundColor Cyan
Write-Host "🌍 Region: $speechServicesRegion" -ForegroundColor Cyan

# Update the local environment file
$envFilePath = "demos-ui/backend/.env"
if (Test-Path $envFilePath) {
    Write-Host "🔧 Updating local environment file..." -ForegroundColor Yellow

    # Read the current content
    $content = Get-Content $envFilePath -Raw

    # Replace the Speech Services configuration
    $content = $content -replace "AZURE_SPEECH_KEY=.*", "AZURE_SPEECH_KEY=$speechServicesKey"
    $content = $content -replace "AZURE_SPEECH_REGION=.*", "AZURE_SPEECH_REGION=$speechServicesRegion"

    # Write back to file
    Set-Content -Path $envFilePath -Value $content

    Write-Host "✅ Environment file updated with Speech Services credentials" -ForegroundColor Green
} else {
    Write-Host "⚠️  Environment file not found at $envFilePath" -ForegroundColor Yellow
}

# Restart the backend server if it's running
Write-Host "🔄 Restarting backend server..." -ForegroundColor Yellow
Write-Host "💡 Please restart your backend server (npm run dev) to pick up the new credentials" -ForegroundColor Blue

Write-Host ""
Write-Host "🎉 Speech Services deployment complete!" -ForegroundColor Green
Write-Host "🎤 You can now test voice functionality in Demo 02" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Restart the backend server: cd demos-ui/backend && npm run dev" -ForegroundColor White
Write-Host "2. Test voice recording in Demo 02 RAG Search" -ForegroundColor White
