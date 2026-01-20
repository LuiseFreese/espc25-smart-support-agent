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
