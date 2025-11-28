import { useState } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 
  (import.meta.env.PROD ? window.location.origin : 'http://localhost:3000');

interface Demo06Result {
  queries?: string[];
  passages?: Array<{ content: string; score?: number }>;
  answer?: string;
  usage?: {
    prompt: number;
    completion: number;
    total: number;
  };
  error?: string;
  hint?: string;
}

export function useDemo06() {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Demo06Result>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    setLoading(true);
    setResult({});

    try {
      const response = await fetch(`${API_BASE_URL}/api/agentic-search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });

      // Check for rate limit error (429)
      if (response.status === 429) {
        const errorData = await response.json();
        setResult({
          error: errorData.error || 'Rate limit exceeded',
          hint: errorData.hint || 'Please wait a minute before trying again.'
        });
        setLoading(false);
        return;
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) return;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n').filter((line) => line.trim());

        for (const line of lines) {
          try {
            const data = JSON.parse(line);
            console.log('[Demo 06 Stream] Received message:', data.type, data.data);
            if (data.type === 'queries') {
              setResult((prev) => ({ ...prev, queries: data.data }));
            } else if (data.type === 'passages') {
              setResult((prev) => ({ ...prev, passages: data.data }));
            } else if (data.type === 'answer') {
              setResult((prev) => ({ ...prev, answer: data.data }));
            } else if (data.type === 'usage') {
              console.log('[Demo 06] Setting usage state:', data.data);
              setResult((prev) => ({ ...prev, usage: data.data }));
            } else if (data.type === 'error') {
              setResult((prev) => ({
                ...prev,
                error: data.data.message,
                hint: data.data.hint
              }));
            }
          } catch (err) {
            console.error('Parse error:', err);
          }
        }
      }
    } catch (error) {
      console.error('Error:', error);
      setResult({
        error: 'An error occurred while processing your request.',
        hint: 'Please try again in a moment.'
      });
    } finally {
      setLoading(false);
    }
  };

  return {
    question,
    setQuestion,
    loading,
    result,
    handleSubmit
  };
}
