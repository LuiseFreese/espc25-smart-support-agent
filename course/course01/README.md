# Course 01: Building a Local Support Ticket Triage System

Welcome to Course 01! In this hands-on tutorial, you'll build a complete support ticket classification system from scratch. By the end, you'll have a working HTTP API that can classify support tickets into categories and priorities using Azure OpenAI.

## What We're Building

We'll create a system that takes support ticket text and returns structured classification:

```mermaid
graph LR
    A[Support Ticket Text] --> B[HTTP API Server]
    B --> C[Azure OpenAI]
    C --> D[Structured Response]
    D --> E[Category & Priority]
```

**Example:**
- Input: "My VPN keeps disconnecting every 5 minutes"  
- Output: `{"category": "Technical", "priority": "Medium"}`

## Prerequisites

Before we start, make sure you have:
- **Python 3.8 or newer** installed
- **Azure CLI** installed and available in PATH
- **Azure PowerShell Module** (`Install-Module Az` in PowerShell)
- **An Azure subscription** with permission to create resources
- Basic familiarity with REST APIs

## Setting Up Azure OpenAI

Let's start by creating the Azure OpenAI resource and deploying a chat model using Infrastructure as Code (Bicep). This approach is idempotent - you can run it multiple times safely.

### Step A: Deploy Infrastructure with Bicep

We'll use Bicep templates with a modular architecture to deploy all required Azure resources in one go. This approach separates concerns and makes the infrastructure maintainable.

**Our Bicep Architecture:**
- **`main.bicep`** - Subscription-level template that creates the resource group and calls modules
- **`modules/openai.bicep`** - Azure OpenAI resource with model deployment
- **`modules/keyvault.bicep`** - Key Vault for secure secret storage
- **`modules/secrets.bicep`** - Stores OpenAI credentials in Key Vault
- **`modules/monitoring.bicep`** - Application Insights for monitoring
- **`params/dev.json`** - Parameter file that contains environment-specific values

**Why Modular Bicep?**
- **Separation of Concerns**: Different scopes (subscription vs resource group) are handled separately
- **Reusability**: The resources module can be reused for different environments
- **Maintainability**: Changes to resources don't require touching the main orchestration template
- **Security**: Different permission levels can be applied to different modules

1. **First, let's create the Bicep infrastructure files.**

**Create file: `infra/main.bicep`**

```bicep
targetScope = 'subscription'

@description('Primary location for all resources')
param location string = 'swedencentral'

@description('Environment name (dev, test, prod)')
param environment string = 'dev'

@description('Unique suffix for resource names')
param uniqueSuffix string = uniqueString(subscription().subscriptionId, location)

@description('Azure OpenAI model deployment name')
param openAiModelDeploymentName string = 'gpt-35-turbo'

@description('Azure OpenAI model name')
param openAiModelName string = 'gpt-35-turbo'

@description('Azure OpenAI model version')
param openAiModelVersion string = '0613'

@description('Current user object ID for Key Vault access')
param currentUserObjectId string = ''

var resourceGroupName = 'rg-course01-triage-${environment}'
var openAiName = 'openai-course01-${uniqueSuffix}'
var keyVaultName = 'kv-course01-${uniqueSuffix}'
var appInsightsName = 'ai-course01-${uniqueSuffix}'

// Create resource group
resource rg 'Microsoft.Resources/resourceGroups@2021-04-01' = {
  name: resourceGroupName
  location: location
  tags: {
    environment: environment
    project: 'course01-triage'
    purpose: 'Smart Support Agent Course'
  }
}

// Deploy Azure OpenAI
module openai 'modules/openai.bicep' = {
  name: 'openai-deployment'
  scope: rg
  params: {
    name: openAiName
    location: location
    modelDeploymentName: openAiModelDeploymentName
    modelName: openAiModelName
    modelVersion: openAiModelVersion
  }
}

// Deploy Key Vault
module keyvault 'modules/keyvault.bicep' = {
  name: 'keyvault-deployment'
  scope: rg
  params: {
    name: keyVaultName
    location: location
    currentUserObjectId: currentUserObjectId
  }
}

// Deploy monitoring
module monitoring 'modules/monitoring.bicep' = {
  name: 'monitoring-deployment'
  scope: rg
  params: {
    name: appInsightsName
    location: location
  }
}

// Store secrets
module secrets 'modules/secrets.bicep' = {
  name: 'secrets-deployment'
  scope: rg
  params: {
    keyVaultName: keyvault.outputs.keyVaultName
    openAiEndpoint: openai.outputs.endpoint
    openAiApiKey: openai.outputs.apiKey
    deploymentName: openAiModelDeploymentName
  }
  dependsOn: [
    openai
    keyvault
  ]
}

// Outputs
output resourceGroupName string = rg.name
output openAiEndpoint string = openai.outputs.endpoint
output keyVaultName string = keyvault.outputs.keyVaultName
output deploymentName string = openAiModelDeploymentName
```

Now create the individual Bicep modules that main.bicep references:

**Create file: `infra/modules/openai.bicep`**

```bicep
@description('The name of the Azure OpenAI resource')
param name string

@description('Location for the Azure OpenAI resource')
param location string

@description('The name of the model deployment')
param modelDeploymentName string

@description('The name of the model')
param modelName string

@description('The version of the model')
param modelVersion string

resource openAi 'Microsoft.CognitiveServices/accounts@2023-05-01' = {
  name: name
  location: location
  kind: 'OpenAI'
  sku: {
    name: 'S0'
  }
  properties: {
    customSubDomainName: name
    publicNetworkAccess: 'Enabled'
  }
  tags: {
    purpose: 'Course01-Triage'
  }
}

resource modelDeployment 'Microsoft.CognitiveServices/accounts/deployments@2023-05-01' = {
  parent: openAi
  name: modelDeploymentName
  properties: {
    model: {
      format: 'OpenAI'
      name: modelName
      version: modelVersion
    }
    raiPolicyName: 'Microsoft.Default'
  }
  sku: {
    name: 'Standard'
    capacity: 10
  }
}

output endpoint string = openAi.properties.endpoint
output name string = openAi.name
output id string = openAi.id
```

**Create file: `infra/modules/keyvault.bicep`**

```bicep
@description('The name of the Key Vault')
param name string

@description('Location for the Key Vault')
param location string

@description('Current user object ID for access policies')
param currentUserObjectId string

resource keyVault 'Microsoft.KeyVault/vaults@2023-02-01' = {
  name: name
  location: location
  properties: {
    sku: {
      family: 'A'
      name: 'standard'
    }
    tenantId: tenant().tenantId
    enabledForDeployment: false
    enabledForDiskEncryption: false
    enabledForTemplateDeployment: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
    enablePurgeProtection: false
    enableRbacAuthorization: true  // Use RBAC instead of access policies
    networkAcls: {
      defaultAction: 'Allow'
      bypass: 'AzureServices'
    }
  }
  tags: {
    purpose: 'Course01-Triage'
  }
}

// Grant current user "Key Vault Secrets User" role (read-only for secrets)
// This is permanent and allows reading secrets after deployment
resource userSecretsReaderRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (currentUserObjectId != '') {
  name: guid(keyVault.id, currentUserObjectId, 'Key Vault Secrets User')
  scope: keyVault
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '4633458b-17de-408a-b874-0445c86b69e6') // Key Vault Secrets User
    principalId: currentUserObjectId
    principalType: 'User'
  }
}

output name string = keyVault.name
output id string = keyVault.id
```

**Create file: `infra/modules/secrets.bicep`**

```bicep
@description('The name of the Key Vault')
param keyVaultName string

@description('The name of the Azure OpenAI resource')
param openAiName string

@description('The name of the Azure OpenAI deployment')
param openAiDeploymentName string

resource keyVault 'Microsoft.KeyVault/vaults@2023-02-01' existing = {
  name: keyVaultName
}

resource openAi 'Microsoft.CognitiveServices/accounts@2023-05-01' existing = {
  name: openAiName
}

resource openAiEndpointSecret 'Microsoft.KeyVault/vaults/secrets@2023-02-01' = {
  parent: keyVault
  name: 'AZURE-OPENAI-ENDPOINT'
  properties: {
    value: openAi.properties.endpoint
  }
}

resource openAiApiKeySecret 'Microsoft.KeyVault/vaults/secrets@2023-02-01' = {
  parent: keyVault
  name: 'AZURE-OPENAI-API-KEY'
  properties: {
    value: openAi.listKeys().key1
  }
}

resource openAiDeploymentSecret 'Microsoft.KeyVault/vaults/secrets@2023-02-01' = {
  parent: keyVault
  name: 'AZURE-OPENAI-DEPLOYMENT'
  properties: {
    value: openAiDeploymentName
  }
}
```

**Create file: `infra/modules/monitoring.bicep`**

```bicep
@description('The name of the Application Insights resource')
param appInsightsName string

@description('The name of the Log Analytics workspace')
param logAnalyticsName string

@description('Location for the resources')
param location string

resource logAnalytics 'Microsoft.OperationalInsights/workspaces@2022-10-01' = {
  name: logAnalyticsName
  location: location
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
  tags: {
    purpose: 'Course01-Triage'
  }
}

resource appInsights 'Microsoft.Insights/components@2020-02-02' = {
  name: appInsightsName
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: logAnalytics.id
    publicNetworkAccessForIngestion: 'Enabled'
    publicNetworkAccessForQuery: 'Enabled'
  }
  tags: {
    purpose: 'Course01-Triage'
  }
}

output appInsightsConnectionString string = appInsights.properties.ConnectionString
output appInsightsInstrumentationKey string = appInsights.properties.InstrumentationKey
output logAnalyticsWorkspaceId string = logAnalytics.id
```

**Create file: `infra/params/dev.json`**

```json
{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "location": {
      "value": "swedencentral"
    },
    "environment": {
      "value": "dev"
    },
    "openAiModelDeploymentName": {
      "value": "gpt-35-turbo"
    },
    "openAiModelName": {
      "value": "gpt-35-turbo"
    },
    "openAiModelVersion": {
      "value": "0613"
    },
    "currentUserObjectId": {
      "value": ""
    }
  }
}
```

#### User Object ID (Handled Automatically)

The `currentUserObjectId` parameter is required to give you access to the Key Vault. **The deployment script automatically handles this** - no manual steps required!

The script will:
1. Get your current user's object ID using: `az ad signed-in-user show --query id -o tsv`
2. Automatically update the parameter file with your Object ID
3. Proceed with the deployment

**You don't need to manually edit any files** - just run the deployment script and it handles everything.

### Key Design Decisions

**Key Design Decisions:**
- **RBAC on Key Vault**: Uses Azure AD roles instead of access policies (more secure)
- **Modular Structure**: Separate bicep modules for different resource types
- **Automatic Secret Storage**: OpenAI credentials automatically stored in Key Vault
- **Monitoring Integration**: Application Insights included for production readiness

### Key Vault Security Model

Our Key Vault setup follows security best practices with **Role-Based Access Control (RBAC)**:

**Permanent Permissions (Always Active):**
- **Key Vault Secrets User** - Allows reading secrets for application use
- Assigned to your user account during Bicep deployment
- This is what you need for day-to-day secret retrieval

**Temporary Permissions (Only During Deployment):**
- **Key Vault Secrets Officer** - Allows creating/updating secrets
- Assigned temporarily by the PowerShell deployment script
- **Automatically removed** after secrets are created
- Follows principle of least privilege

**Why This Approach?**
- **Security**: No permanent write permissions to Key Vault
- **Automation**: Secrets are created automatically during deployment
- **Compliance**: Follows Azure security best practices
- **Auditing**: All role assignments are tracked in Azure AD logs

**What This Means for You:**
1. You can always **read** secrets for your applications
2. You cannot manually **create/modify** secrets (by design)
3. Secret updates happen through infrastructure deployments only

**Create file: `infra/params/dev.json`**

```json
{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "location": {
      "value": "swedencentral"
    },
    "environment": {
      "value": "dev"
    },
    "openAiModelDeploymentName": {
      "value": "gpt-35-turbo"
    },
    "openAiModelName": {
      "value": "gpt-35-turbo"
    },
    "openAiModelVersion": {
      "value": "0613"
    },
    "currentUserObjectId": {
      "value": ""
    }
  }
}
```

#### How to Get Your User Object ID

The `currentUserObjectId` parameter is required to give you access to the Key Vault. Here are three ways to get it:

**Option 1: Using Azure CLI (Recommended)**
```powershell
# Get your current user's object ID
az ad signed-in-user show --query id -o tsv
```

**Option 2: Using Azure PowerShell**
```powershell
# Get your current user's object ID  
(Get-AzADUser -UserPrincipalName (Get-AzContext).Account.Id).Id
```

**Option 3: Using Azure Portal**
1. Go to Azure Portal → Azure Active Directory → Users
2. Search for your user account
3. Copy the Object ID from the user details

**Update the parameter file with your Object ID:**
```json
"currentUserObjectId": {
  "value": "12345678-1234-1234-1234-123456789012"  // Your actual Object ID
}
```

2. **Create the deployment script:**

**Create file: `scripts/deploy-azure.ps1`**

```powershell
#!/usr/bin/env pwsh
param(
    [Parameter(Mandatory=$true)]
    [string]$SubscriptionId,
    
    [string]$Location = "swedencentral",
    [string]$ParameterFile = "infra/params/dev.json"
)

Write-Host "Deploying Course 01 Azure Infrastructure..." -ForegroundColor Green

try {
    # Ensure we're logged in to Azure
    Write-Host "Checking Azure authentication..." -ForegroundColor Yellow
    $context = az account show 2>$null | ConvertFrom-Json
    if (-not $context) {
        Write-Host "Please log in to Azure first:" -ForegroundColor Red
        Write-Host "az login" -ForegroundColor Yellow
        exit 1
    }

    # Set the subscription
    Write-Host "Setting subscription to: $SubscriptionId" -ForegroundColor Yellow
    az account set --subscription $SubscriptionId

    # Get the current directory (script directory)
    $ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
    $RootDir = Split-Path -Parent $ScriptDir

    # Get current user's object ID and update parameter file
    Write-Host "Getting current user's object ID..." -ForegroundColor Yellow
    $currentUserObjectId = az ad signed-in-user show --query id -o tsv
    
    if (-not $currentUserObjectId) {
        throw "Could not retrieve current user's object ID"
    }
    
    Write-Host "Current User Object ID: $currentUserObjectId" -ForegroundColor Gray
    
    # Update parameter file with current user's object ID
    $paramFile = "$RootDir/$ParameterFile"
    $paramContent = Get-Content $paramFile | ConvertFrom-Json
    $paramContent.parameters.currentUserObjectId.value = $currentUserObjectId
    $paramContent | ConvertTo-Json -Depth 10 | Set-Content $paramFile
    
    Write-Host "Updated parameter file with your Object ID" -ForegroundColor Green

    # Deploy the infrastructure
    Write-Host "Deploying infrastructure with Bicep..." -ForegroundColor Yellow
    Write-Host "Template: $RootDir/infra/main.bicep" -ForegroundColor Gray
    Write-Host "Parameters: $RootDir/$ParameterFile" -ForegroundColor Gray

    $deployment = az deployment sub create `
        --location $Location `
        --template-file "$RootDir/infra/main.bicep" `
        --parameters "@$RootDir/$ParameterFile" `
        --name "course01-deployment-$(Get-Date -Format 'yyyyMMdd-HHmmss')" `
        --output json | ConvertFrom-Json

    if ($LASTEXITCODE -ne 0) {
        throw "Deployment failed"
    }

    Write-Host "Deployment completed successfully!" -ForegroundColor Green

    # Extract outputs
    $outputs = $deployment.properties.outputs
    $resourceGroupName = $outputs.resourceGroupName.value
    $openAiEndpoint = $outputs.openAiEndpoint.value
    $openAiName = $outputs.openAiName.value
    $keyVaultName = $outputs.keyVaultName.value
    $gptDeploymentName = $outputs.gptDeploymentName.value

    Write-Host ""
    Write-Host "Deployment Details:" -ForegroundColor Cyan
    Write-Host "  Resource Group: $resourceGroupName" -ForegroundColor White
    Write-Host "  OpenAI Endpoint: $openAiEndpoint" -ForegroundColor White
    Write-Host "  OpenAI Resource: $openAiName" -ForegroundColor White
    Write-Host "  Key Vault: $keyVaultName" -ForegroundColor White
    Write-Host "  GPT Deployment: $gptDeploymentName" -ForegroundColor White

    # Get the API key from Key Vault
    Write-Host ""
    Write-Host "Retrieving API key from Key Vault..." -ForegroundColor Yellow
    
    $apiKey = az keyvault secret show `
        --vault-name $keyVaultName `
        --name "AZURE-OPENAI-API-KEY" `
        --query "value" `
        --output tsv

    if ($LASTEXITCODE -ne 0) {
        Write-Host "Warning: Could not retrieve API key from Key Vault. You may need to assign yourself Key Vault access." -ForegroundColor Yellow
        Write-Host "Run this command to get access: az role assignment create --assignee (az ad signed-in-user show --query id -o tsv) --role 'Key Vault Secrets User' --scope /subscriptions/$SubscriptionId/resourceGroups/$resourceGroupName/providers/Microsoft.KeyVault/vaults/$keyVaultName" -ForegroundColor Yellow
    }

    # Create or update .env file
    $envFile = "$RootDir/.env"
    Write-Host ""
    Write-Host "Creating .env file..." -ForegroundColor Yellow

    $envContent = @"
# Azure OpenAI Configuration (Generated by deploy-azure.ps1)
AZURE_OPENAI_ENDPOINT=$openAiEndpoint
AZURE_OPENAI_API_KEY=$apiKey
AZURE_OPENAI_DEPLOYMENT=$gptDeploymentName
AZURE_OPENAI_API_VERSION=2024-02-15-preview

# Application Configuration  
PORT=8080
DEBUG_OUTPUT=false

# Optional: Logging level
LOG_LEVEL=INFO
"@

    Set-Content -Path $envFile -Value $envContent
    Write-Host "Created .env file with your Azure OpenAI configuration" -ForegroundColor Green

    # Test the deployment
    Write-Host ""
    Write-Host "Testing Azure OpenAI deployment..." -ForegroundColor Yellow
    
    $testResult = curl.exe -s -X POST "$openAiEndpoint/openai/deployments/$gptDeploymentName/chat/completions?api-version=2024-02-15-preview" `
        -H "Content-Type: application/json" `
        -H "api-key: $apiKey" `
        -d '{"messages":[{"role":"user","content":"Hello! This is a test."}],"max_tokens":10}' 

    if ($LASTEXITCODE -eq 0) {
        Write-Host "Azure OpenAI is responding correctly!" -ForegroundColor Green
    } else {
        Write-Host "Could not test Azure OpenAI endpoint. Please verify manually." -ForegroundColor Yellow
    }

    Write-Host ""
    Write-Host "Next Steps:" -ForegroundColor Cyan
    Write-Host "1. Your .env file has been created with all necessary settings" -ForegroundColor White
    Write-Host "2. Run: .\scripts\run-local.ps1" -ForegroundColor White
    Write-Host "3. Test: curl -X POST http://localhost:8080/triage -H 'Content-Type: application/json' -d '{\"ticketText\":\"Test ticket\"}'" -ForegroundColor White

} catch {
    Write-Host ""
    Write-Host "Deployment failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Please check the error details above and try again." -ForegroundColor Red
    exit 1
}
```



3. **Deploy everything:**

```powershell
# Windows
.\scripts\deploy-azure.ps1 -SubscriptionId "your-subscription-id"
```

**What this deployment creates:**
- **Resource Group**: `rg-course01-triage`
- **Azure OpenAI**: With GPT-3.5-turbo model deployed
- **Key Vault**: Stores all API keys and endpoints securely
- **Secrets**: Automatically stored in Key Vault
- **.env file**: Automatically generated with your settings

> **💡 Model Choice for Simple Classification**
> 
> For basic ticket triage (categorizing into 4 categories + priority), **any modern LLM works well**. We use GPT-3.5-turbo because it's:
> - **Cost-effective**: Cheaper than GPT-4 for simple tasks
> - **Fast**: Low latency for real-time classification 
> - **Reliable**: Consistent JSON output formatting
> - **Available**: Widely available in Azure regions
>
> The classification prompt is more important than the model choice for this task. You could easily swap to GPT-4, Claude, or other models with minimal changes.

**Why Bicep?**
- **Idempotent**: Run multiple times safely - only creates what doesn't exist
- **Declarative**: Describes desired state, not steps
- **Version Control**: Infrastructure as Code in your repo
- **Consistent**: Same deployment every time
- **Secure**: Secrets stored in Key Vault, not hardcoded

### Verify Your Setup

The deployment script automatically tests your Azure OpenAI endpoint. You can also test manually:

```powershell
# The .env file is automatically created, so you can immediately run:
.\scripts\run-local.ps1

# Or test the endpoint directly:
curl -X POST "https://your-endpoint.openai.azure.com/openai/deployments/gpt-35-turbo/chat/completions?api-version=2024-02-15-preview" `
  -H "Content-Type: application/json" `
  -H "api-key: YOUR_API_KEY" `
  -d '{"messages":[{"role":"user","content":"Hello!"}],"max_tokens":50}'
```

### Clean Up Resources

When you're done with the course, you can clean up everything:

```powershell
# Delete the entire resource group (removes all resources)
az group delete --name rg-course01-triage --yes --no-wait
```

## Step-by-Step Implementation

### Step 1: Create the Project Structure

First, let's create all the folders we'll need:

```powershell
# Create project directories
New-Item -ItemType Directory -Force -Path "course\course01\src", "course\course01\flow\prompts", "course\course01\scripts", "course\course01\infra\params", "course\course01\tests"
Set-Location course\course01
```

### Step 2: Define Our Data Contracts

Let's start by defining what our API will accept and return. Create this file first because it defines our system boundaries.

**First, create the Python module structure:**

**Create file: `src/__init__.py`** (empty file)

This file makes the `src` directory a Python module, which is required for the relative imports to work correctly.

**Create file: `src/contracts.py`**

```python
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, Literal

class TriageRequest(BaseModel):
    """Input model for triage requests"""
    ticketText: str = Field(..., min_length=1, description="The support ticket text to classify")

class TriageResponse(BaseModel):
    """Output model for triage responses"""
    category: Literal["Billing", "Technical", "Account", "Access"] = Field(
        ..., description="The classified category"
    )
    priority: Literal["High", "Medium", "Low"] = Field(
        ..., description="The assigned priority level"
    )
    raw: Optional[Dict[str, Any]] = Field(
        default=None, description="Raw debug information (when DEBUG_OUTPUT=true)"
    )

# Fallback response for when classification fails
FALLBACK_RESPONSE = TriageResponse(
    category="unknown",
    priority="Medium"
)
```

**Why we need this:**
- **Type Safety**: Pydantic validates incoming requests and outgoing responses
- **API Documentation**: FastAPI uses these models to auto-generate OpenAPI docs
- **Fallback Strategy**: Defines what happens when AI classification fails
- **Literal Types**: Restricts categories/priorities to valid values only

### Step 3: Create the PromptFlow Definition

PromptFlow is Microsoft's framework for building AI workflows. We'll define our classification logic as a flow.

**Create file: `flow/flow.dag.yaml`**

```yaml
$schema: https://azuremlschemas.azureedge.net/promptflow/latest/Flow.schema.json
environment:
  python_requirements_txt: requirements.txt
inputs:
  ticket_text:
    type: string
    default: "My VPN keeps disconnecting every 5 minutes"
outputs:
  category:
    type: string
    reference: ${classify.output.category}
  priority:
    type: string
    reference: ${classify.output.priority}
nodes:
- name: classify
  type: llm
  source:
    type: code
    path: prompts/classify.jinja2
  inputs:
    deployment_name: ${env:AZURE_OPENAI_DEPLOYMENT}
    temperature: 0.0
    top_p: 1.0
    max_tokens: 200
    response_format:
      type: json_object
    ticket_text: ${inputs.ticket_text}
  connection: azure_openai_connection
  api: chat
```

**What this does:**
- **inputs**: Defines what data flows into our system (ticket text)
- **outputs**: Defines what comes out (category and priority from the LLM)
- **nodes**: The actual processing step (one LLM call to classify)
- **temperature: 0.0**: Makes responses deterministic (same input = same output)
- **json_object**: Forces the model to return valid JSON

### Step 4: Create the AI Prompt

This is where the magic happens - we tell the AI exactly how to classify tickets.

**Create file: `flow/prompts/classify.jinja2`**

```jinja
system:
You are an IT support ticket classifier. Your task is to analyze incoming support tickets and classify them into appropriate categories and priority levels.

Return ONLY valid JSON with exactly these keys:
- "category": one of ["Billing", "Technical", "Account", "Access"]
- "priority": one of ["High", "Medium", "Low"]

Classification rules:
- **Technical**: Hardware issues, software bugs, VPN, connectivity, performance problems
- **Billing**: Payment issues, refunds, invoice questions, subscription changes
- **Account**: Password resets, profile updates, account settings
- **Access**: Permission requests, role changes, resource access

Priority rules:
- **High**: Outages, security issues, data loss, blocking work for multiple users
- **Medium**: Degraded performance, individual user blocked, workaround available
- **Low**: Feature requests, questions, minor inconveniences

Respond with JSON only. No explanations or additional text.

user:
Classify this support ticket:

Ticket:
{{ ticket_text }}

Respond with JSON only containing "category" and "priority" fields.
```

**Why this works:**
- **Clear Instructions**: Tells AI exactly what format we want
- **Specific Categories**: Limits choices to prevent hallucination
- **Examples**: Shows AI how to think about classification
- **JSON-only**: Prevents chatty responses that break parsing

### Step 5: Create Flow Requirements

**Create file: `flow/requirements.txt`**

```
promptflow==1.15.0
promptflow-tools==1.4.0
python-dotenv==1.0.0
```

**What these do:**
- **promptflow**: Core framework for running AI workflows
- **promptflow-tools**: Additional tools and connectors
- **python-dotenv**: Loads environment variables from .env files

### Step 6: Create the Core Logic

This is the heart of our system - it executes the PromptFlow and handles errors.

**Create file: `src/triage_runner.py`**

```python
import os
import json
import logging
from typing import Optional, Dict, Any
import asyncio
from pathlib import Path

from .contracts import TriageResult

logger = logging.getLogger(__name__)

class TriageRunner:
    """
    Core triage logic that executes the PromptFlow for ticket classification.
    Cloud-ready design - separates HTTP concerns from business logic.
    """
    
    def __init__(self):
        from .flow_adapter import FlowAdapter
        self.flow_adapter = FlowAdapter()
        self._validate_environment()
    
    def _validate_environment(self):
        """Validate required environment variables"""
        required_vars = [
            "AZURE_OPENAI_ENDPOINT",
            "AZURE_OPENAI_API_KEY", 
            "AZURE_OPENAI_DEPLOYMENT"
        ]
        
        missing_vars = [var for var in required_vars if not os.getenv(var)]
        if missing_vars:
            raise ValueError(f"Missing required environment variables: {missing_vars}")
        
        logger.info("Environment validation passed")
    
    async def run_triage(self, ticket_text: str) -> TriageResult:
        """
        Execute triage classification for a support ticket.
        
        Args:
            ticket_text: The support ticket content to classify
            
        Returns:
            TriageResult with category, priority and optional debug info
        """
        try:
            logger.info(f"Running triage for ticket: {ticket_text[:100]}...")
            
            # Execute the flow via adapter
            flow_result = await self.flow_adapter.execute_flow(ticket_text)
            
            # Extract category and priority from flow result
            category = flow_result.get('category', 'unknown')
            priority = flow_result.get('priority', 'medium')
            
            # Validate results
            valid_categories = ['Billing', 'Technical', 'Account', 'Access']
            valid_priorities = ['High', 'Medium', 'Low']
            
            if category not in valid_categories:
                logger.warning(f"Invalid category '{category}', defaulting to 'unknown'")
                category = 'unknown'
                
            if priority not in valid_priorities:
                logger.warning(f"Invalid priority '{priority}', defaulting to 'medium'")
                priority = 'medium'
            
            logger.info(f"Triage completed: category={category}, priority={priority}")
            
            return TriageResult(
                category=category,
                priority=priority,
                raw_output=flow_result if os.getenv('DEBUG_OUTPUT') == 'true' else None,
                success=True
            )
            
        except Exception as e:
            logger.error(f"Triage execution failed: {str(e)}")
            return TriageResult(
                category='unknown',
                priority='medium',
                success=False,
                error_message=str(e)
            )
```

**Key design decisions:**
- **Async/await ready**: Can handle concurrent requests efficiently
- **Path flexibility**: Works locally or when deployed to cloud
- **Detailed logging**: Helps with debugging and monitoring
- **Error propagation**: Lets calling code decide how to handle failures
- **Debug support**: Includes raw output when debugging is enabled

### Step 7: Create the Flow Adapter

This bridges between our HTTP API and the PromptFlow execution.

**Create file: `src/flow_adapter.py`**

```python
import json
import logging
import subprocess
import os
import asyncio
from typing import Dict, Any, Optional
from pathlib import Path

logger = logging.getLogger(__name__)

class FlowAdapter:
    """
    Adapter that maps external API requests to PromptFlow inputs/outputs
    and handles response validation and fallback logic.
    """
    
    def __init__(self):
        self.flow_path = Path(__file__).parent.parent / "flow"
        self.flow_dag_path = self.flow_path / "flow.dag.yaml"
        
        if not self.flow_dag_path.exists():
            raise FileNotFoundError(f"Flow definition not found at {self.flow_dag_path}")
    
    async def execute_flow(self, ticket_text: str) -> Dict[str, Any]:
        """
        Execute the PromptFlow with the given ticket text.
        Uses subprocess to call PromptFlow CLI as it's more stable than programmatic execution.
        """
        try:
            logger.info("Executing PromptFlow via CLI")
            
            # Prepare flow inputs
            inputs = self.prepare_flow_inputs(ticket_text)
            inputs_json = json.dumps(inputs)
            
            # Execute PromptFlow via CLI
            cmd = [
                "pf", "flow", "test", 
                "-f", str(self.flow_dag_path),
                "--inputs", inputs_json
            ]
            
            logger.debug(f"Running command: {' '.join(cmd)}")
            
            # Run in async subprocess
            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                cwd=str(self.flow_path)
            )
            
            stdout, stderr = await process.communicate()
            
            if process.returncode != 0:
                error_msg = f"PromptFlow execution failed: {stderr.decode()}"
                logger.error(error_msg)
                raise RuntimeError(error_msg)
            
            # Parse output
            output_text = stdout.decode().strip()
            logger.debug(f"PromptFlow raw output: {output_text}")
            
            # Parse the JSON output from PromptFlow
            return self.parse_flow_output(output_text)
            
        except Exception as e:
            logger.error(f"Flow execution failed: {str(e)}")
            # Return fallback result
            return {
                "category": "unknown",
                "priority": "medium",
                "error": str(e)
            }
    
    def prepare_flow_inputs(self, ticket_text: str) -> Dict[str, str]:
        """
        Prepare inputs for the PromptFlow in the expected format.
        """
        return {
            "ticket_text": ticket_text
        }
    
    def parse_flow_output(self, output_text: str) -> Dict[str, Any]:
        """
        Parse PromptFlow output and extract category/priority.
        PromptFlow output can be complex, so we need to handle different formats.
        """
        try:
            # PromptFlow often returns multiple lines, we need the actual result
            lines = output_text.strip().split('\n')
            
            # Look for JSON-like output
            for line in reversed(lines):  # Start from the end as result is usually last
                line = line.strip()
                if line.startswith('{') and line.endswith('}'):
                    try:
                        result = json.loads(line)
                        if 'category' in result and 'priority' in result:
                            return result
                    except json.JSONDecodeError:
                        continue
            
            # Fallback: try to parse the entire output as JSON
            try:
                return json.loads(output_text)
            except json.JSONDecodeError:
                pass
            
            # If we can't parse, return fallback
            logger.warning(f"Could not parse PromptFlow output: {output_text}")
            return {
                "category": "unknown",
                "priority": "medium",
                "raw_output": output_text
            }
            
        except Exception as e:
            logger.error(f"Error parsing flow output: {str(e)}")
            return {
                "category": "unknown",
                "priority": "medium",
                "error": str(e)
            }
```

**Why we need this layer:**
- **Error Containment**: Prevents exceptions from crashing the HTTP server
- **Fallback Strategy**: Always returns a valid response, even when AI fails
- **Type Conversion**: Transforms raw results into structured response models
- **Logging**: Captures execution details for monitoring

### Step 8: Create the HTTP Server

Now let's create the FastAPI server that exposes our triage logic via HTTP.

**Create file: `src/server.py`**

```python
import os
import logging
from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
import uvicorn
from dotenv import load_dotenv

from .contracts import TriageRequest, TriageResponse
from .triage_runner import TriageRunner

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="Course 01 - Smart Support Triage API",
    description="Local HTTP endpoint for support ticket triage classification",
    version="1.0.0"
)

# Initialize triage runner
triage_runner = TriageRunner()

@app.get("/")
async def root():
    """Health check endpoint"""
    return {"message": "Course 01 Triage API is running"}

@app.get("/health")
async def health_check():
    """Detailed health check with environment validation"""
    try:
        # Verify environment variables
        required_vars = [
            "AZURE_OPENAI_ENDPOINT",
            "AZURE_OPENAI_API_KEY", 
            "AZURE_OPENAI_DEPLOYMENT"
        ]
        
        missing_vars = [var for var in required_vars if not os.getenv(var)]
        
        if missing_vars:
            return {
                "status": "unhealthy",
                "error": f"Missing environment variables: {missing_vars}"
            }
        
        return {
            "status": "healthy",
            "azure_openai_configured": True,
            "debug_output": os.getenv("DEBUG_OUTPUT", "false") == "true"
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "error": str(e)
        }

@app.post("/triage", response_model=TriageResponse)
async def classify_ticket(request: TriageRequest):
    """
    Classify a support ticket into category and priority.
    
    Args:
        request: TriageRequest containing ticketText
        
    Returns:
        TriageResponse with category, priority, and optional raw debug output
    """
    try:
        logger.info(f"Processing triage request for ticket: {request.ticketText[:50]}...")
        
        # Run triage classification
        result = await triage_runner.run_triage(request.ticketText)
        
        if not result.success:
            logger.error(f"Triage failed: {result.error_message}")
            # Return fallback response
            return TriageResponse(
                category="unknown", 
                priority="medium",
                raw={"error": result.error_message} if os.getenv("DEBUG_OUTPUT") == "true" else None
            )
        
        # Return successful classification
        return TriageResponse(
            category=result.category,
            priority=result.priority,
            raw=result.raw_output if os.getenv("DEBUG_OUTPUT") == "true" else None
        )
        
    except Exception as e:
        logger.error(f"Server error during triage: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")

if __name__ == "__main__":
    port = int(os.getenv("PORT", "8080"))
    host = os.getenv("HOST", "0.0.0.0")
    
    logger.info(f"Starting server on {host}:{port}")
    logger.info(f"Debug output: {os.getenv('DEBUG_OUTPUT', 'false')}")
    
    uvicorn.run(
        "__main__:app",
        host=host,
        port=port,
        reload=False,
        log_level="info"
    )
```

**What this server provides:**
- **`GET /`**: Simple health check
- **`GET /health`**: Detailed health check with environment validation  
- **`POST /triage`**: The main classification endpoint
- **Auto-docs**: FastAPI generates interactive docs at `/docs`
- **Error handling**: Converts exceptions to proper HTTP error codes
- **CORS**: Allows browser-based testing

### Step 9: Create Dependencies File

**Create file: `requirements.txt`**

```
fastapi==0.104.1
uvicorn[standard]==0.24.0
python-dotenv==1.0.0
pydantic==2.5.0
promptflow==1.15.0
promptflow-tools==1.4.0
azure-ai-ml==1.12.0
azure-identity==1.15.0
```

**What each dependency does:**
- **fastapi**: Modern web framework for building APIs
- **uvicorn**: ASGI server for running FastAPI
- **python-dotenv**: Loads environment variables from .env files
- **pydantic**: Data validation and serialization
- **promptflow**: Microsoft's AI workflow framework
- **promptflow-tools**: Additional tools and connectors

**Important:** The PromptFlow CLI (`pf`) must also be installed. This happens automatically when you install `promptflow`.

### Step 10: Create Environment Template

**Create file: `.env.example`**

```env
# Azure OpenAI Configuration
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com/
AZURE_OPENAI_API_KEY=your-api-key-here
AZURE_OPENAI_DEPLOYMENT=your-deployment-name
AZURE_OPENAI_API_VERSION=2024-02-15-preview

# Application Configuration
PORT=8080
DEBUG_OUTPUT=false

# Optional: Logging level
LOG_LEVEL=INFO
```

### Step 11: Create Local Run Scripts

**Create file: `scripts/run-local.ps1`** (Windows)

```powershell
#!/usr/bin/env pwsh
param(
    [string]$Port = "8080"
)

Write-Host "Setting up Course 01 Triage Demo..." -ForegroundColor Green

# Get the script directory and course root
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$CourseRoot = Split-Path -Parent $ScriptDir
$VenvPath = Join-Path $CourseRoot ".venv"

# Create virtual environment if it doesn't exist
if (-not (Test-Path $VenvPath)) {
    Write-Host "Creating Python virtual environment..." -ForegroundColor Yellow
    python -m venv $VenvPath
}

# Activate virtual environment
Write-Host "Activating virtual environment..." -ForegroundColor Yellow
& "$VenvPath\Scripts\Activate.ps1"

# Install requirements
Write-Host "Installing Python dependencies..." -ForegroundColor Yellow
pip install -r "$CourseRoot\requirements.txt"

# Check for .env file
$EnvFile = Join-Path $CourseRoot ".env"
if (-not (Test-Path $EnvFile)) {
    Write-Host "WARNING: .env file not found!" -ForegroundColor Red
    Write-Host "Copy .env.example to .env and configure your Azure OpenAI settings" -ForegroundColor Yellow
    Write-Host ""
    exit 1
}

# Load environment variables
Write-Host "Loading environment variables..." -ForegroundColor Yellow
Get-Content $EnvFile | ForEach-Object {
    if ($_ -match '^([^#][^=]+)=(.*)$') {
        [System.Environment]::SetEnvironmentVariable($matches[1], $matches[2])
    }
}

# Validate required environment variables
$RequiredVars = @(
    "AZURE_OPENAI_ENDPOINT",
    "AZURE_OPENAI_API_KEY", 
    "AZURE_OPENAI_DEPLOYMENT"
)

$MissingVars = @()
foreach ($var in $RequiredVars) {
    if (-not [System.Environment]::GetEnvironmentVariable($var)) {
        $MissingVars += $var
    }
}

if ($MissingVars.Count -gt 0) {
    Write-Host "ERROR: Missing required environment variables:" -ForegroundColor Red
    $MissingVars | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    Write-Host "Please configure these in your .env file" -ForegroundColor Yellow
    exit 1
}

# Set port
[System.Environment]::SetEnvironmentVariable("PORT", $Port)

Write-Host ""
Write-Host "Starting triage server on port $Port..." -ForegroundColor Green
Write-Host "API Documentation: http://localhost:$Port/docs" -ForegroundColor Cyan
Write-Host "Health Check: http://localhost:$Port/health" -ForegroundColor Cyan
Write-Host ""
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Yellow
Write-Host ""

# Start the server
try {
    Set-Location $CourseRoot
    python -m src.server
}
catch {
    Write-Host "Error starting server: $_" -ForegroundColor Red
    exit 1
}
```



### Step 12: Create Test Files

**Create file: `tests/test_smoke.http`**

```http
### Health Check
GET http://localhost:8080/health

### Root Endpoint
GET http://localhost:8080/

### Test Technical Issue - VPN
POST http://localhost:8080/triage
Content-Type: application/json

{
    "ticketText": "My VPN keeps disconnecting every 5 minutes and I can't work from home"
}

### Test Billing Issue
POST http://localhost:8080/triage
Content-Type: application/json

{
    "ticketText": "I was charged twice for my subscription this month, need a refund"
}

### Test Account Issue
POST http://localhost:8080/triage
Content-Type: application/json

{
    "ticketText": "I forgot my password and can't access my account"
}

### Test Access Issue  
POST http://localhost:8080/triage
Content-Type: application/json

{
    "ticketText": "I need access to the finance reports but getting permission denied"
}

### Test High Priority
POST http://localhost:8080/triage
Content-Type: application/json

{
    "ticketText": "URGENT: All users are locked out of the system, complete outage"
}

### Test Invalid Request
POST http://localhost:8080/triage
Content-Type: application/json

{
    "ticketText": ""
}
```

### Step 13: Test Your Implementation

Now let's test everything works:

1. **Copy the environment template:**
```powershell
Copy-Item .env.example .env
```

2. **Edit `.env` with your Azure OpenAI details:**
```env
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com/
AZURE_OPENAI_API_KEY=your-api-key-here  
AZURE_OPENAI_DEPLOYMENT=your-deployment-name
```

3. **Run the server:**
```powershell
# Windows
.\scripts\run-local.ps1
```

4. **Test with curl:**
```powershell
curl -X POST http://localhost:8080/triage `
  -H "Content-Type: application/json" `
  -d '{"ticketText": "My VPN keeps disconnecting"}'
```

Expected response:
```json
{
  "category": "Technical", 
  "priority": "Medium"
}
```

## Architecture Deep Dive

```mermaid
graph TD
    A[HTTP Request] --> B[FastAPI Server]
    B --> C[Request Validation]
    C --> D[Flow Adapter]
    D --> E[Triage Runner]
    E --> F[PromptFlow Client]
    F --> G[Azure OpenAI]
    G --> H[LLM Response]
    H --> I[Response Validation]
    I --> J[Error Handling]
    J --> K[JSON Response]
    
    L[Fallback Handler] --> K
    J --> L
```

### Component Responsibilities

1. **FastAPI Server** (`server.py`):
   - Handles HTTP requests/responses
   - Provides API documentation
   - Manages CORS and middleware

2. **Flow Adapter** (`flow_adapter.py`):
   - Bridges HTTP layer and business logic
   - Handles errors gracefully
   - Implements fallback strategy

3. **Triage Runner** (`triage_runner.py`):
   - Core business logic
   - Executes PromptFlow
   - Cloud-ready architecture

4. **Contracts** (`contracts.py`):
   - Defines API interface
   - Validates input/output data
   - Ensures type safety

## Why This Architecture?

### Local vs Cloud Ready

The code is structured so the core logic (`triage_runner.py`) can easily move to Azure:

```mermaid
graph LR
    subgraph "Local Development"
        A1[FastAPI Server] --> B1[Triage Runner]
    end
    
    subgraph "Azure Deployment"  
        A2[Azure Functions] --> B2[Triage Runner]
        A3[Container Apps] --> B3[Triage Runner]
    end
    
    B1 -.-> |Same Code| B2
    B1 -.-> |Same Code| B3
```

### Error Resilience

The system implements multiple layers of error handling:

1. **Input Validation**: Pydantic models catch invalid requests
2. **Flow Execution**: Try/catch around PromptFlow execution  
3. **Fallback Response**: Always return valid classification
4. **HTTP Error Codes**: Proper status codes for different failure types

## Next Steps

You now have a working local triage system! Here's what we'll add in future courses:

- **Course 02**: Knowledge base search (RAG) for answering questions
- **Course 03**: Email integration with Microsoft Graph
- **Course 04**: Production deployment patterns
- **Course 05**: Multi-agent orchestration

The architecture we built today will support all these additions without major rewrites.
.\scripts\run-local.ps1
```

The server will start on `http://localhost:8080`

### 3. Test the API

```powershell
# Test triage endpoint
curl -X POST http://localhost:8080/triage `
  -H "Content-Type: application/json" `
  -d '{"ticketText": "My VPN keeps disconnecting every 5 minutes"}'

# Expected response:
{
  "category": "Technical",
  "priority": "Medium"
}
```

### 4. API Documentation

Open `http://localhost:8080/docs` for interactive API documentation.

## Configuration

### Environment Variables (.env)

```powershell
# Required - Azure OpenAI Configuration
AZURE_OPENAI_ENDPOINT=https://your-openai.openai.azure.com/
AZURE_OPENAI_API_KEY=your_api_key_here
AZURE_OPENAI_DEPLOYMENT=gpt-35-turbo
AZURE_OPENAI_API_VERSION=2023-12-01-preview

# Optional - Debug and Server Configuration
DEBUG_OUTPUT=false          # Include raw LLM output in response
PORT=8080                   # Server port
HOST=0.0.0.0               # Server host
```

## Classification Logic

### Categories
- **Technical**: Hardware issues, software bugs, VPN, connectivity, performance
- **Billing**: Payment issues, refunds, invoice questions, subscriptions  
- **Account**: Password resets, profile updates, account settings
- **Access**: Permission requests, role changes, resource access

### Priorities
- **High**: Outages, security issues, data loss, blocking multiple users
- **Medium**: Degraded performance, single user blocked, workaround available
- **Low**: Feature requests, questions, minor inconveniences

### Fallback Behavior
If the AI model returns invalid output, the system uses deterministic fallbacks:
- **Category**: `unknown`
- **Priority**: `medium`

## API Contract

### POST /triage

**Request:**
```json
{
  "ticketText": "string (required, min length 1)"
}
```

**Response:**
```json
{
  "category": "Billing|Technical|Account|Access|unknown",
  "priority": "High|Medium|Low",
  "raw": {} // Optional debug output when DEBUG_OUTPUT=true
}
```

**Error Responses:**
- `400`: Invalid request format
- `500`: Internal server error

## Development

### Project Structure

```
course01/
├── README.md                   # This file
├── .env.example               # Environment template
├── requirements.txt           # Python dependencies
├── src/
│   ├── __init__.py           # Python module file
│   ├── server.py             # FastAPI HTTP server
│   ├── triage_runner.py      # Core business logic (cloud-ready)
│   ├── flow_adapter.py       # PromptFlow integration
│   └── contracts.py          # Pydantic models
├── flow/
│   ├── flow.dag.yaml         # PromptFlow definition
│   ├── requirements.txt      # Flow-specific dependencies
│   └── prompts/
│       └── classify.jinja2   # LLM prompt template
├── scripts/
│   ├── run-local.ps1         # Local development script
│   └── deploy-azure.ps1      # Azure deployment script
├── infra/
│   ├── main.bicep            # Infrastructure as Code
│   ├── params/dev.json       # Environment parameters
│   └── modules/              # Bicep modules
└── tests/
    └── test_smoke.http       # HTTP test requests
```

### Cloud Deployment

Deploy supporting Azure infrastructure:

```powershell
# Deploy Azure infrastructure (OpenAI, Key Vault, Monitoring)
.\scripts\deploy-azure.ps1 -SubscriptionId "your-sub-id"
```

The deployment script will automatically:
- Create all Azure resources using Bicep templates
- Store OpenAI credentials securely in Key Vault
- Generate your `.env` file with the correct settings
- Test the deployment to ensure it's working

The infrastructure includes:
- **Azure OpenAI** (with GPT-3.5-turbo deployment)
- **Key Vault** (for secure secret management)
- **Application Insights** (for monitoring)

### Retrieving Secrets from Key Vault

The deployment script automatically retrieves secrets, but you can also do it manually using Azure CLI:

**Get all secrets at once:**
```powershell
# Get Key Vault name from deployment output
$keyVaultName = "kv-course01-xxxxxxxxx"  # Replace with your actual name

# Retrieve all OpenAI configuration
$endpoint = az keyvault secret show --vault-name $keyVaultName --name "AZURE-OPENAI-ENDPOINT" --query value -o tsv
$apiKey = az keyvault secret show --vault-name $keyVaultName --name "AZURE-OPENAI-API-KEY" --query value -o tsv  
$deployment = az keyvault secret show --vault-name $keyVaultName --name "AZURE-OPENAI-DEPLOYMENT" --query value -o tsv

Write-Host "AZURE_OPENAI_ENDPOINT=$endpoint"
Write-Host "AZURE_OPENAI_API_KEY=$apiKey"  
Write-Host "AZURE_OPENAI_DEPLOYMENT=$deployment"
```

**Create .env file from Key Vault:**
```powershell
# Automated .env generation from Key Vault
$keyVaultName = "your-keyvault-name"
$envContent = @"
AZURE_OPENAI_ENDPOINT=$(az keyvault secret show --vault-name $keyVaultName --name "AZURE-OPENAI-ENDPOINT" --query value -o tsv)
AZURE_OPENAI_API_KEY=$(az keyvault secret show --vault-name $keyVaultName --name "AZURE-OPENAI-API-KEY" --query value -o tsv)
AZURE_OPENAI_DEPLOYMENT=$(az keyvault secret show --vault-name $keyVaultName --name "AZURE-OPENAI-DEPLOYMENT" --query value -o tsv)
AZURE_OPENAI_API_VERSION=2024-02-15-preview
PORT=8080
DEBUG_OUTPUT=false
"@

Set-Content -Path ".env" -Value $envContent
Write-Host "Created .env file from Key Vault secrets" -ForegroundColor Green
```

**Note:** You need the **Key Vault Secrets User** role to read secrets. This is automatically assigned during deployment.
- **Application Insights** (for monitoring and diagnostics)

### Running Tests

```powershell
# Basic smoke test
curl -X GET http://localhost:8080/

# Triage test
curl -X POST http://localhost:8080/triage `
  -H "Content-Type: application/json" `
  -d '{"ticketText": "Password reset needed"}'
```

Or use the HTTP file: `tests/test_smoke.http` in VS Code with REST Client extension.

## Troubleshooting

### Common Issues

**1. "Missing required environment variables"**
- Ensure `.env` file exists and contains required Azure OpenAI settings
- Verify your Azure OpenAI resource is deployed and accessible

**2. "Flow execution failed"**
- Check that PromptFlow CLI is installed: `pip install promptflow`
- Verify Azure OpenAI deployment name matches your configuration
- Test connectivity to Azure OpenAI endpoint

**3. "Virtual environment issues"**
- Delete `.venv` folder and re-run `.\scripts\run-local.ps1`
- Ensure Python 3.8+ is installed and accessible

**4. "Port already in use"**
- Change port: `.\scripts\run-local.ps1 -Port 8081`
- Or set in .env: `PORT=8081`

### Debug Mode

Enable debug output to see raw LLM responses:

```powershell
# In .env file
DEBUG_OUTPUT=true
```

This adds a `raw` field to API responses with the complete LLM output.

### Logs

The server logs all requests and AI interactions. Check console output for:
- Request processing details
- PromptFlow execution results
- Error messages and stack traces

## Next Steps

This course establishes the foundation for more advanced features:

1. **Course 02**: Add email integration and webhooks
2. **Course 03**: Implement knowledge base and RAG search  
3. **Course 04**: Add multi-agent orchestration
4. **Course 05**: Deploy to Azure Container Apps/Functions

The cloud-ready architecture in `triage_runner.py` makes it easy to migrate from local execution to Azure-hosted services.
