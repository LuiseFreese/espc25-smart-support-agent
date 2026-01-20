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
