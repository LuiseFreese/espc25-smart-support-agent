import { app } from '@azure/functions';
import { ProcessSupportEmail } from './functions/ProcessSupportEmail';
import { GraphWebhook } from './functions/GraphWebhook';
import { ManageSubscription } from './functions/ManageSubscription';
import { triage } from './functions/triage';
import { answer } from './functions/answer';
import { createTicket } from './functions/CreateTicket';
import { GetOrderStatus } from './functions/GetOrderStatus/index';
// DISABLED: Timer trigger causes infinite loop - replies create new emails
// import { CheckMailboxTimer } from './functions/CheckMailboxTimer';
import './functions/PingStorage';  // Auto-registers via app.http()

// Event-driven email processing via Microsoft Graph webhooks
// NOTE: Azure Functions always deploys HTTP routes as lowercase
app.http('graphwebhook', {
  methods: ['GET', 'POST'],
  authLevel: 'anonymous',  // Microsoft Graph validation requires public endpoint
  handler: GraphWebhook
});

app.http('managesubscription', {
  methods: ['GET', 'POST', 'DELETE'],
  authLevel: 'function',
  handler: ManageSubscription
});

app.http('processsupportemail', {
  methods: ['GET', 'POST'],
  authLevel: 'function',
  handler: ProcessSupportEmail
});

// Demo 05: Copilot Studio Plugin endpoints
app.http('triage', {
  methods: ['POST'],
  authLevel: 'anonymous',  // Allow anonymous access for Foundry agent
  handler: triage
});

app.http('answer', {
  methods: ['POST'],
  authLevel: 'anonymous',  // Allow anonymous access for Foundry agent
  handler: answer
});

app.http('ticket', {
  methods: ['POST'],
  authLevel: 'anonymous',  // Allow anonymous access for Foundry agent
  handler: createTicket
});

// Demo 03: Tool functions for agent
app.http('getorderstatus', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: GetOrderStatus
});

// DISABLED: Use Graph webhook subscription instead of polling timer
// app.timer('CheckMailboxTimer', {
//   schedule: '0 */5 * * * *',  // Every 5 minutes
//   handler: CheckMailboxTimer
// });
