"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetOrderStatus = GetOrderStatus;
const appInsights = __importStar(require("applicationinsights"));
// Initialize Application Insights
if (process.env.APPLICATIONINSIGHTS_CONNECTION_STRING) {
    appInsights.setup(process.env.APPLICATIONINSIGHTS_CONNECTION_STRING).start();
}
// Mock order database
const ORDERS = {
    '12345': {
        orderId: '12345',
        status: 'In Transit',
        eta: '2025-12-03',
        trackingNumber: 'TRK-98765-ABCD',
        items: ['Laptop Stand', 'Wireless Mouse']
    },
    '67890': {
        orderId: '67890',
        status: 'Delivered',
        eta: '2025-11-10',
        trackingNumber: 'TRK-54321-WXYZ',
        items: ['USB-C Cable', 'Power Adapter'],
    },
    '11111': {
        orderId: '11111',
        status: 'Processing',
        eta: '2025-11-20',
        trackingNumber: 'TRK-11111-QRST',
        items: ['Monitor', 'HDMI Cable'],
    },
};
async function GetOrderStatus(request, context) {
    context.log('GetOrderStatus function triggered');
    try {
        const orderId = request.query.get('orderId');
        if (!orderId) {
            return {
                status: 400,
                jsonBody: {
                    error: 'Missing required parameter: orderId',
                },
            };
        }
        const order = ORDERS[orderId];
        if (!order) {
            return {
                status: 404,
                jsonBody: {
                    error: `Order ${orderId} not found`,
                },
            };
        }
        // Track custom event
        if (appInsights.defaultClient) {
            appInsights.defaultClient.trackEvent({
                name: 'OrderStatusRetrieved',
                properties: {
                    orderId,
                    status: order.status,
                },
            });
        }
        return {
            status: 200,
            jsonBody: order,
        };
    }
    catch (error) {
        context.error('Error in GetOrderStatus:', error);
        return {
            status: 500,
            jsonBody: {
                error: 'Internal server error',
                message: error.message,
            },
        };
    }
}
// NOTE: GetOrderStatus is registered in src/index.ts
// Do not register here to avoid duplicate registration errors
//# sourceMappingURL=index.js.map