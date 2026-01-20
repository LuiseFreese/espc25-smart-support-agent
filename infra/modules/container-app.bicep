// Azure Container Apps deployment for Demos UI with voice integration
// Includes FFmpeg support via Docker container

@description('Location for all resources')
param location string = resourceGroup().location

@description('Unique identifier for resource naming')
param uniqueId string

@description('Container Registry name')
param containerRegistryName string

@description('Image name and tag')
param imageName string = 'demos-ui:latest'

@description('Azure OpenAI endpoint')
param openaiEndpoint string

@description('Azure OpenAI API key')
@secure()
param openaiApiKey string

@description('Azure AI Search endpoint')
param searchEndpoint string

@description('Azure AI Search API key')
@secure()
param searchApiKey string

@description('Azure Speech Services key')
@secure()
param speechServicesKey string

@description('Azure Speech Services region')
param speechServicesRegion string

@description('Storage Account name')
param storageAccountName string

@description('Storage Account key')
@secure()
param storageAccountKey string

@description('RAG Function endpoint')
param ragEndpoint string

@description('RAG Function key')
@secure()
param ragFunctionKey string

@description('Agents Function URL')
param agentsFunctionUrl string

// Container Apps Environment
resource containerAppsEnv 'Microsoft.App/managedEnvironments@2023-05-01' = {
  name: 'cae-demos-${uniqueId}'
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logAnalytics.properties.customerId
        sharedKey: logAnalytics.listKeys().primarySharedKey
      }
    }
  }
}

// Log Analytics for Container Apps
resource logAnalytics 'Microsoft.OperationalInsights/workspaces@2022-10-01' = {
  name: 'log-demos-${uniqueId}'
  location: location
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
}

// Container Registry (if not exists)
resource containerRegistry 'Microsoft.ContainerRegistry/registries@2023-01-01-preview' existing = {
  name: containerRegistryName
}

// Container App for Demos UI
resource containerApp 'Microsoft.App/containerApps@2023-05-01' = {
  name: 'ca-demos-ui-${uniqueId}'
  location: location
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    managedEnvironmentId: containerAppsEnv.id
    configuration: {
      ingress: {
        external: true
        targetPort: 8080
        allowInsecure: false
        traffic: [
          {
            latestRevision: true
            weight: 100
          }
        ]
      }
      registries: [
        {
          server: containerRegistry.properties.loginServer
          username: containerRegistry.listCredentials().username
          passwordSecretRef: 'acr-password'
        }
      ]
      secrets: [
        {
          name: 'acr-password'
          value: containerRegistry.listCredentials().passwords[0].value
        }
        {
          name: 'openai-api-key'
          value: openaiApiKey
        }
        {
          name: 'search-api-key'
          value: searchApiKey
        }
        {
          name: 'speech-services-key'
          value: speechServicesKey
        }
        {
          name: 'storage-account-key'
          value: storageAccountKey
        }
        {
          name: 'rag-function-key'
          value: ragFunctionKey
        }
      ]
    }
    template: {
      containers: [
        {
          name: 'demos-ui'
          image: '${containerRegistry.properties.loginServer}/${imageName}'
          resources: {
            cpu: json('1.0')
            memory: '2Gi'
          }
          probes: [
            {
              type: 'Liveness'
              httpGet: {
                path: '/api/health'
                port: 8080
              }
              initialDelaySeconds: 30
              periodSeconds: 10
            }
          ]
          env: [
            {
              name: 'AZURE_OPENAI_ENDPOINT'
              value: openaiEndpoint
            }
            {
              name: 'AZURE_OPENAI_API_KEY'
              secretRef: 'openai-api-key'
            }
            {
              name: 'AZURE_OPENAI_DEPLOYMENT'
              value: 'gpt-5-1-chat'
            }
            {
              name: 'AZURE_AI_SEARCH_ENDPOINT'
              value: searchEndpoint
            }
            {
              name: 'AZURE_AI_SEARCH_API_KEY'
              secretRef: 'search-api-key'
            }
            {
              name: 'AZURE_AI_SEARCH_INDEX'
              value: 'kb-support'
            }
            {
              name: 'AZURE_SPEECH_KEY'
              secretRef: 'speech-services-key'
            }
            {
              name: 'AZURE_SPEECH_REGION'
              value: speechServicesRegion
            }
            {
              name: 'STORAGE_ACCOUNT_NAME'
              value: storageAccountName
            }
            {
              name: 'STORAGE_ACCOUNT_KEY'
              secretRef: 'storage-account-key'
            }
            {
              name: 'RAG_ENDPOINT'
              value: ragEndpoint
            }
            {
              name: 'RAG_API_KEY'
              secretRef: 'rag-function-key'
            }
            {
              name: 'RAG_FUNCTION_URL'
              value: '${ragEndpoint}/hierarchical-classify'
            }
            {
              name: 'RAG_FUNCTION_KEY'
              secretRef: 'rag-function-key'
            }
            {
              name: 'AZURE_FUNCTION_APP_URL'
              value: agentsFunctionUrl
            }
            {
              name: 'PORT'
              value: '8080'
            }
            {
              name: 'NODE_ENV'
              value: 'production'
            }
          ]
        }
      ]
      scale: {
        minReplicas: 1
        maxReplicas: 3
        rules: [
          {
            name: 'http-rule'
            http: {
              metadata: {
                concurrentRequests: '10'
              }
            }
          }
        ]
      }
    }
  }
}

// Grant Container App ACR Pull permission
resource acrPullRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(containerRegistry.id, containerApp.id, 'acrpull')
  scope: containerRegistry
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d') // AcrPull
    principalId: containerApp.identity.principalId
    principalType: 'ServicePrincipal'
  }
}

// Outputs
output containerAppUrl string = 'https://${containerApp.properties.configuration.ingress.fqdn}'
output containerAppName string = containerApp.name
output containerAppPrincipalId string = containerApp.identity.principalId
