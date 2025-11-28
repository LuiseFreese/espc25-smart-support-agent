// Centralized API service for all demo endpoints

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 
  (import.meta.env.PROD ? window.location.origin : 'http://localhost:3000');
const RAG_API_BASE_URL = import.meta.env.VITE_RAG_API_BASE_URL || 
  (import.meta.env.PROD ? window.location.origin : 'http://localhost:7071');

export const apiService = {
  // Demo 01: Triage
  async triage(ticketText: string) {
    const response = await fetch(`${API_BASE_URL}/api/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketText }),
    });
    return response.json();
  },

  // Demo 02: RAG Search (simple)
  async ragSearch(question: string, imageFile?: File) {
    if (imageFile) {
      const formData = new FormData();
      formData.append('question', question);
      formData.append('image', imageFile);

      const response = await fetch(`${API_BASE_URL}/api/simple-rag`, {
        method: 'POST',
        body: formData,
      });
      return response.json();
    } else {
      const response = await fetch(`${API_BASE_URL}/api/simple-rag`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      return response.json();
    }
  },

  // Demo 02: RAG Search (streaming)
  async ragSearchStreaming(question: string, onChunk: (data: { content?: string; done?: boolean; confidence?: number; passages?: any[] }) => void) {
    const response = await fetch(`${API_BASE_URL}/api/streaming-rag`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (!reader) throw new Error('No reader available');

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter(line => line.trim());

      for (const line of lines) {
        // Strip "data: " prefix from SSE format
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6)); // Remove "data: " prefix
            onChunk(data);
          } catch (e) {
            console.warn('Failed to parse chunk:', line);
          }
        }
      }
    }
  },

  // Demo 02: RAG Search (multimodal with image)
  async ragSearchMultimodal(question: string, imageFile: File) {
    const formData = new FormData();
    formData.append('question', question);
    formData.append('image', imageFile);

    const response = await fetch(`${API_BASE_URL}/api/multimodal-rag`, {
      method: 'POST',
      body: formData,
    });
    return response.json();
  },

  // Demo 03: Agent with Tools
  async agentTools(question: string) {
    const response = await fetch(`${API_BASE_URL}/api/agent-tools`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });

    // Handle 503 Service Unavailable (demo not available in cloud)
    if (response.status === 503) {
      const errorData = await response.json();
      const error: any = new Error(errorData.error || 'Service unavailable');
      error.status = 503;
      error.hint = errorData.hint || 'This demo is not available in the cloud deployment.';
      throw error;
    }

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return response.json();
  },

  // Demo 06: Agentic Retrieval (streaming)
  async agenticSearch(question: string, onChunk: (chunk: any) => void) {
    const response = await fetch(`${API_BASE_URL}/api/agentic-search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (!reader) throw new Error('No reader available');

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter(line => line.trim());

      for (const line of lines) {
        try {
          const data = JSON.parse(line);
          onChunk(data);
        } catch (e) {
          console.warn('Failed to parse chunk:', line);
        }
      }
    }
  },

  // Demo 07: Multi-Agent Orchestration
  async multiAgent(question: string) {
    const response = await fetch(`${API_BASE_URL}/api/multi-agent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });
    return response.json();
  },
};
