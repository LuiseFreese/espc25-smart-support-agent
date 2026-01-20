#!/usr/bin/env pwsh
# PowerShell script to deploy Course 01 Azure infrastructure

param(
    [Parameter(Mandatory=$true)]
    [string]$SubscriptionId,
    
    [string]$Location = "swedencentral",
    [string]$Environment = "dev",
    [string]$CurrentUserObjectId = ""
)

$ErrorActionPreference = "Stop"

Write-Host "Deploying Course 01 Azure Infrastructure" -ForegroundColor Green

# Get script location
$ScriptDir = $PSScriptRoot
$CourseDir = Split-Path -Parent $ScriptDir
$InfraDir = Join-Path $CourseDir "infra"
$ParamsFile = Join-Path $InfraDir "params\$Environment.json"
$BicepFile = Join-Path $InfraDir "main.bicep"

Write-Host "Course directory: $CourseDir" -ForegroundColor Cyan
Write-Host "Infrastructure directory: $InfraDir" -ForegroundColor Cyan

# Validate files exist
if (-not (Test-Path $BicepFile)) {
    Write-Error "Bicep template not found at: $BicepFile"
    exit 1
}

if (-not (Test-Path $ParamsFile)) {
    Write-Error "Parameters file not found at: $ParamsFile"
    exit 1
}

# Login to Azure
Write-Host "Checking Azure authentication..." -ForegroundColor Yellow
$Context = Get-AzContext -ErrorAction SilentlyContinue
if (-not $Context -or $Context.Subscription.Id -ne $SubscriptionId) {
    Write-Host "Logging in to Azure..." -ForegroundColor Yellow
    Connect-AzAccount -SubscriptionId $SubscriptionId
}

# Set subscription context
Write-Host "Setting subscription context to: $SubscriptionId" -ForegroundColor Yellow
Set-AzContext -SubscriptionId $SubscriptionId

# Get current user object ID if not provided
if ([string]::IsNullOrEmpty($CurrentUserObjectId)) {
    Write-Host "Getting current user object ID..." -ForegroundColor Yellow
    try {
        $CurrentUser = Get-AzADUser -SignedIn
        $CurrentUserObjectId = $CurrentUser.Id
        Write-Host "Current user object ID: $CurrentUserObjectId" -ForegroundColor Green
    }
    catch {
        Write-Warning "Could not get current user object ID. Key Vault access will be limited."
        $CurrentUserObjectId = ""
    }
}

# Update parameters with current user object ID
if (-not [string]::IsNullOrEmpty($CurrentUserObjectId)) {
    Write-Host "Updating parameters file with current user object ID..." -ForegroundColor Yellow
    $ParamsContent = Get-Content $ParamsFile | ConvertFrom-Json
    $ParamsContent.parameters.currentUserObjectId.value = $CurrentUserObjectId
    $ParamsContent | ConvertTo-Json -Depth 10 | Set-Content $ParamsFile
}

# Deploy infrastructure
Write-Host "Starting infrastructure deployment..." -ForegroundColor Green
$DeploymentName = "course01-triage-$Environment-$(Get-Date -Format 'yyyyMMdd-HHmmss')"

try {
    $Deployment = New-AzSubscriptionDeployment `
        -Name $DeploymentName `
        -Location $Location `
        -TemplateFile $BicepFile `
        -TemplateParameterFile $ParamsFile `
        -Verbose

    if ($Deployment.ProvisioningState -eq "Succeeded") {
        Write-Host "Infrastructure deployment completed successfully!" -ForegroundColor Green
        
        # Get deployment outputs
        $ResourceGroupName = $Deployment.Outputs.resourceGroupName.Value
        $KeyVaultName = $Deployment.Outputs.keyVaultName.Value
        $OpenAiName = $Deployment.Outputs.openAiName.Value
        $OpenAiDeploymentName = $Deployment.Outputs.openAiDeploymentName.Value
        $OpenAiEndpoint = $Deployment.Outputs.openAiEndpoint.Value
        
        Write-Host "`nDeployment Outputs:" -ForegroundColor Cyan
        Write-Host "  Resource Group: $ResourceGroupName" -ForegroundColor White
        Write-Host "  Key Vault: $KeyVaultName" -ForegroundColor White
        Write-Host "  OpenAI Resource: $OpenAiName" -ForegroundColor White
        Write-Host "  OpenAI Endpoint: $OpenAiEndpoint" -ForegroundColor White
        
        # Temporarily assign Key Vault Secrets Officer role for secret creation
        Write-Host "`nAssigning temporary Key Vault Secrets Officer role..." -ForegroundColor Yellow
        $KeyVaultScope = "/subscriptions/$SubscriptionId/resourceGroups/$ResourceGroupName/providers/Microsoft.KeyVault/vaults/$KeyVaultName"
        
        $RoleAssignment = New-AzRoleAssignment `
            -ObjectId $CurrentUserObjectId `
            -RoleDefinitionName "Key Vault Secrets Officer" `
            -Scope $KeyVaultScope
        
        if ($RoleAssignment) {
            Write-Host "Temporary role assigned successfully" -ForegroundColor Green
            
            # Wait for role assignment to propagate
            Write-Host "Waiting for role assignment to propagate..." -ForegroundColor Yellow
            Start-Sleep -Seconds 30
            
            # Deploy secrets (this will now work with the Secrets Officer role)
            Write-Host "Deploying secrets to Key Vault..." -ForegroundColor Yellow
            $SecretsDeployment = New-AzResourceGroupDeployment `
                -ResourceGroupName $ResourceGroupName `
                -Name "secrets-$DeploymentName" `
                -TemplateFile (Join-Path $InfraDir "modules\secrets.bicep") `
                -keyVaultName $KeyVaultName `
                -openAiName $OpenAiName `
                -openAiDeploymentName $OpenAiDeploymentName
            
            if ($SecretsDeployment.ProvisioningState -eq "Succeeded") {
                Write-Host "Secrets deployed successfully!" -ForegroundColor Green
                
                # Remove the temporary Secrets Officer role
                Write-Host "Removing temporary Key Vault Secrets Officer role..." -ForegroundColor Yellow
                Remove-AzRoleAssignment `
                    -ObjectId $CurrentUserObjectId `
                    -RoleDefinitionName "Key Vault Secrets Officer" `
                    -Scope $KeyVaultScope `
                    -ErrorAction SilentlyContinue
                
                Write-Host "Temporary role removed successfully" -ForegroundColor Green
                Write-Host "You now have Key Vault Secrets User role for reading secrets" -ForegroundColor Cyan
                
                # Retrieve API key from Key Vault
                Write-Host "`nRetrieving API key from Key Vault..." -ForegroundColor Yellow
                $ApiKey = Get-AzKeyVaultSecret -VaultName $KeyVaultName -Name "AZURE-OPENAI-API-KEY" -AsPlainText
                
                if ($ApiKey) {
                    Write-Host "API key retrieved successfully" -ForegroundColor Green
                } else {
                    Write-Warning "Could not retrieve API key. You may need to wait for role assignments to propagate."
                    $ApiKey = "PLACEHOLDER-UPDATE-MANUALLY"
                }
                
                # Create .env file with deployment outputs
                $EnvPath = Join-Path $CourseDir ".env"
                Write-Host "`nCreating .env file with deployment values..." -ForegroundColor Yellow
                
                $EnvContent = @"
# Azure OpenAI Configuration (from deployment)
AZURE_OPENAI_ENDPOINT=$OpenAiEndpoint
AZURE_OPENAI_API_KEY=$ApiKey
AZURE_OPENAI_DEPLOYMENT=$OpenAiDeploymentName
AZURE_OPENAI_API_VERSION=2024-02-15-preview

# Application Configuration  
PORT=8080
DEBUG_OUTPUT=false

# Optional: Logging level
LOG_LEVEL=INFO
"@
                
                Set-Content -Path $EnvPath -Value $EnvContent
                Write-Host "Environment file created at: $EnvPath" -ForegroundColor Green
                
                # Show next steps
                Write-Host "`nDeployment completed successfully!" -ForegroundColor Green
                Write-Host "`nNext Steps:" -ForegroundColor Yellow
                if ($ApiKey -eq "PLACEHOLDER-UPDATE-MANUALLY") {
                    Write-Host "1. Retrieve the API key from Key Vault:" -ForegroundColor White
                    Write-Host "   az keyvault secret show --vault-name $KeyVaultName --name AZURE-OPENAI-API-KEY --query value -o tsv" -ForegroundColor Gray
                    Write-Host "2. Update the AZURE_OPENAI_API_KEY in .env file" -ForegroundColor White
                    Write-Host "3. Run the local server: .\scripts\run-local.ps1" -ForegroundColor White
                } else {
                    Write-Host "1. Run the local server: .\scripts\run-local.ps1" -ForegroundColor White
                }
                
            } else {
                Write-Error "Failed to deploy secrets to Key Vault"
                exit 1
            }
        } else {
            Write-Error "Failed to assign temporary Key Vault Secrets Officer role"
            exit 1
        }
    } else {
        Write-Error "Infrastructure deployment failed with state: $($Deployment.ProvisioningState)"
        exit 1
    }
}
catch {
    Write-Error "Deployment failed: $_"
    exit 1
}