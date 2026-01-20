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
