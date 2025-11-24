"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const ProcessSupportEmail_1 = require("./functions/ProcessSupportEmail");
const GraphWebhook_1 = require("./functions/GraphWebhook");
const ManageSubscription_1 = require("./functions/ManageSubscription");
const triage_1 = require("./functions/triage");
const answer_1 = require("./functions/answer");
const CreateTicket_1 = require("./functions/CreateTicket");
const index_1 = require("./functions/GetOrderStatus/index");
// DISABLED: Timer trigger causes infinite loop - replies create new emails
// import { CheckMailboxTimer } from './functions/CheckMailboxTimer';
require("./functions/PingStorage"); // Auto-registers via app.http()
// Event-driven email processing via Microsoft Graph webhooks
// NOTE: Azure Functions always deploys HTTP routes as lowercase
functions_1.app.http('graphwebhook', {
    methods: ['GET', 'POST'],
    authLevel: 'anonymous', // Microsoft Graph validation requires public endpoint
    handler: GraphWebhook_1.GraphWebhook
});
functions_1.app.http('managesubscription', {
    methods: ['GET', 'POST', 'DELETE'],
    authLevel: 'function',
    handler: ManageSubscription_1.ManageSubscription
});
functions_1.app.http('processsupportemail', {
    methods: ['GET', 'POST'],
    authLevel: 'function',
    handler: ProcessSupportEmail_1.ProcessSupportEmail
});
// Demo 05: Copilot Studio Plugin endpoints
functions_1.app.http('triage', {
    methods: ['POST'],
    authLevel: 'anonymous', // Allow anonymous access for Foundry agent
    handler: triage_1.triage
});
functions_1.app.http('answer', {
    methods: ['POST'],
    authLevel: 'anonymous', // Allow anonymous access for Foundry agent
    handler: answer_1.answer
});
functions_1.app.http('ticket', {
    methods: ['POST'],
    authLevel: 'anonymous', // Allow anonymous access for Foundry agent
    handler: CreateTicket_1.createTicket
});
// Demo 03: Tool functions for agent
functions_1.app.http('getorderstatus', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: index_1.GetOrderStatus
});
// DISABLED: Use Graph webhook subscription instead of polling timer
// app.timer('CheckMailboxTimer', {
//   schedule: '0 */5 * * * *',  // Every 5 minutes
//   handler: CheckMailboxTimer
// });
//# sourceMappingURL=index.js.map