"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AIService = void 0;
const axios_1 = __importDefault(require("axios"));
class AIService {
    triageEndpoint;
    triageApiKey;
    ragEndpoint;
    ragApiKey;
    hierarchicalClassifyEndpoint;
    constructor() {
        this.triageEndpoint = process.env.TRIAGE_ENDPOINT || '';
        this.triageApiKey = process.env.TRIAGE_API_KEY || '';
        this.ragEndpoint = process.env.RAG_ENDPOINT || '';
        this.ragApiKey = process.env.RAG_API_KEY || '';
        // Hierarchical classifier uses the same RAG function endpoint
        this.hierarchicalClassifyEndpoint = this.ragEndpoint.replace('/api/rag-search', '/api/hierarchical-classify');
    }
    async triageTicket(emailBody) {
        // Step 1: Try keyword-based triage first
        const keywordResult = this.keywordBasedTriage(emailBody);
        // Step 2: If category is "Other", use hierarchical classifier
        if (keywordResult.category === 'Other') {
            try {
                const hierarchicalResult = await this.hierarchicalClassify(emailBody);
                // If confidence is high enough, use hierarchical result
                if (hierarchicalResult.confidence >= 0.6) {
                    return {
                        category: hierarchicalResult.mainCategory,
                        subCategory: hierarchicalResult.subCategory,
                        priority: keywordResult.priority, // Keep keyword-based priority
                        confidence: hierarchicalResult.confidence
                    };
                }
            }
            catch (error) {
                console.error('Hierarchical classification failed:', error);
                // Fall through to return keyword result
            }
        }
        // Return keyword-based result (either it wasn't "Other" or hierarchical failed)
        return keywordResult;
    }
    // Public method for direct keyword-based triage
    async performTriage(emailBody) {
        return this.keywordBasedTriage(emailBody);
    }
    keywordBasedTriage(emailBody) {
        const text = emailBody.toLowerCase();
        // Category detection
        let category = 'Other';
        if (text.includes('password') || text.includes('login') || text.includes('access') || text.includes('cant sign in')) {
            category = 'Access';
        }
        else if (text.includes('vpn') || text.includes('network') || text.includes('connection') || text.includes('disconnect')) {
            category = 'Network';
        }
        else if (text.includes('billing') || text.includes('charge') || text.includes('payment') || text.includes('invoice')) {
            category = 'Billing';
        }
        else if (text.includes('software') || text.includes('application') || text.includes('program') || text.includes('app')) {
            category = 'Software';
        }
        // Priority detection
        let priority = 'Medium';
        if (text.includes('urgent') || text.includes('critical') || text.includes('asap') || text.includes('emergency') || text.includes('down')) {
            priority = 'High';
        }
        else if (text.includes('low priority') || text.includes('when you can') || text.includes('no rush')) {
            priority = 'Low';
        }
        return { category, priority };
    }
    async searchKnowledgeBase(question) {
        try {
            const headers = {
                'Content-Type': 'application/json'
            };
            // Add API key if configured
            if (this.ragApiKey) {
                headers['x-functions-key'] = this.ragApiKey;
            }
            const response = await axios_1.default.post(this.ragEndpoint, {
                question: question // RAG function expects 'question' not 'query'
            }, {
                headers,
                timeout: 90000 // Increased to 90s for RAG search
            });
            return {
                answer: response.data.answer || 'We have received your request and will respond shortly.',
                confidence: response.data.confidence || 0.5,
                sources: response.data.sources || []
            };
        }
        catch (error) {
            console.error('RAG search failed:', error);
            return {
                answer: 'We have received your support request and will respond shortly.',
                confidence: 0.3,
                sources: []
            };
        }
    }
    async hierarchicalClassify(text) {
        try {
            const headers = {
                'Content-Type': 'application/json'
            };
            // Add API key if configured
            if (this.ragApiKey) {
                headers['x-functions-key'] = this.ragApiKey;
            }
            const response = await axios_1.default.post(this.hierarchicalClassifyEndpoint, {
                text: text
            }, {
                headers,
                timeout: 30000 // 30s timeout
            });
            return {
                mainCategory: response.data.mainCategory,
                subCategory: response.data.subCategory,
                confidence: response.data.confidence,
                alternativeMatches: response.data.alternativeMatches || []
            };
        }
        catch (error) {
            console.error('Hierarchical classification failed:', error);
            throw error;
        }
    }
}
exports.AIService = AIService;
//# sourceMappingURL=AIService.js.map