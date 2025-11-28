@description('Name of the Speech Services resource')
param name string

@description('Location for the Speech Services resource')
param location string = resourceGroup().location

@description('SKU tier for Speech Services')
param sku string = 'S0'

@description('Tags to apply to the resource')
param tags object = {}

// Azure Speech Services (Cognitive Services)
resource speechServices 'Microsoft.CognitiveServices/accounts@2023-05-01' = {
  name: name
  location: location
  tags: tags
  kind: 'SpeechServices'
  sku: {
    name: sku
  }
  properties: {
    apiProperties: {}
    customSubDomainName: name
    publicNetworkAccess: 'Enabled'
  }
}

// Output the key information needed by applications
output speechServicesName string = speechServices.name
output speechServicesEndpoint string = speechServices.properties.endpoint
output speechServicesLocation string = speechServices.location
output speechServicesKey1 string = speechServices.listKeys().key1
output speechServicesKey2 string = speechServices.listKeys().key2
