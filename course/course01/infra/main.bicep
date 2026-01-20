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
var appInsightsName = 'ai-course01-${environment}'
var logAnalyticsName = 'law-course01-${environment}'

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
module keyVault 'modules/keyvault.bicep' = {
  name: 'keyvault-deployment'
  scope: rg
  params: {
    name: keyVaultName
    location: location
    currentUserObjectId: currentUserObjectId
  }
}

// Deploy Application Insights
module monitoring 'modules/monitoring.bicep' = {
  name: 'monitoring-deployment'
  scope: rg
  params: {
    appInsightsName: appInsightsName
    logAnalyticsName: logAnalyticsName
    location: location
  }
}

// Outputs
output resourceGroupName string = rg.name
output openAiEndpoint string = openai.outputs.endpoint
output openAiName string = openai.outputs.name
output openAiDeploymentName string = openAiModelDeploymentName
output keyVaultName string = keyVaultName
