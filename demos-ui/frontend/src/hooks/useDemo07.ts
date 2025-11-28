import { useState } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 
  (import.meta.env.PROD ? window.location.origin : 'http://localhost:3000');

export interface Demo07Result {
  triage?: { type: string; category?: string; reason: string };
  agents?: string[];
  finalResponse?: string;
  ticketId?: string;
  error?: string;
  hint?: string;
  usage?: { prompt: number; completion: number; total: number };
}

export const useDemo07 = () => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Demo07Result>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    setLoading(true);
    setResult({});

    try {
      const response = await fetch(`${API_BASE_URL}/api/multi-agent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });

      // Handle 503 Service Unavailable (demo not available in cloud)
      if (response.status === 503) {
        const errorData = await response.json();
        setResult({
          error: errorData.error || 'Service unavailable',
          hint: errorData.hint || 'This demo is not available in the cloud deployment.'
        });
        setLoading(false);
        return;
      }

      const data = await response.json();
      setResult(data);
    } catch (error) {
      console.error('Error:', error);
      setResult({ error: 'Failed to process request', hint: String(error) });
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
};
