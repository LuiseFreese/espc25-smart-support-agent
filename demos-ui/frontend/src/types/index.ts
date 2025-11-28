// Shared TypeScript interfaces for all demos

export interface TokenUsage {
  prompt: number;
  completion: number;
  total: number;
}

export interface Passage {
  title?: string;
  content: string;
  score?: number;
  source?: string;
}

export interface Demo01Result {
  category?: string;
  priority?: string;
  reasoning?: string;
  usage?: TokenUsage;
}

export interface Demo02Result {
  answer?: string;
  confidence?: number;
  sources?: Array<{ title: string; url: string }>;
  passages?: Passage[];
  visualInsights?: string;
  usage?: TokenUsage;
  isStreaming?: boolean;
  audioUrl?: string; // URL to the generated audio response
}

export interface Demo03Result {
  answer?: string;
  toolCalls?: Array<{
    name: string;
    arguments: string;
    result: string;
  }>;
  conversationFlow?: Array<{
    role: string;
    content: string;
  }>;
  usage?: TokenUsage;
  error?: string;
  hint?: string;
}

export interface Demo06Result {
  queries?: string[];
  results?: Array<{ title: string; content: string }>;
  answer?: string;
  usage?: TokenUsage;
}

export interface Demo07Result {
  triage?: {
    type: string;
    intent: string;
    confidence: number;
  };
  agents?: string[];
  response?: string;
  usage?: TokenUsage;
}

export interface Demo08Result {
  response?: string;
  citations?: Array<{ title: string; content: string }>;
  usage?: TokenUsage;
}
