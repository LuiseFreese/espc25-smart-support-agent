"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createGraphClient = createGraphClient;
const microsoft_graph_client_1 = require("@microsoft/microsoft-graph-client");
const identity_1 = require("@azure/identity");
/**
 * Creates a Microsoft Graph client with app-only authentication.
 *
 * Uses a simplified auth provider pattern to avoid TokenCredentialAuthenticationProvider
 * version drift issues. Works with GraphService and other services.
 *
 * Requires environment variables:
 * - GRAPH_TENANT_ID
 * - GRAPH_CLIENT_ID
 * - GRAPH_CLIENT_SECRET
 */
function createGraphClient() {
    const tenantId = process.env.GRAPH_TENANT_ID;
    const clientId = process.env.GRAPH_CLIENT_ID;
    const clientSecret = process.env.GRAPH_CLIENT_SECRET;
    if (!tenantId || !clientId || !clientSecret) {
        throw new Error('Missing required Graph API credentials in environment variables');
    }
    const credential = new identity_1.ClientSecretCredential(tenantId, clientId, clientSecret);
    const authProvider = {
        getAccessToken: async () => {
            const token = await credential.getToken('https://graph.microsoft.com/.default');
            if (!token?.token) {
                throw new Error('Failed to acquire Graph token');
            }
            return token.token;
        }
    };
    return microsoft_graph_client_1.Client.initWithMiddleware({ authProvider });
}
//# sourceMappingURL=graphClient.js.map