// Demo 03: Agent with Tools - Function calling and tool execution

import { useState, FormEvent } from 'react';
import { Demo03Result } from '../types';
import { apiService } from '../services/api';

export function useDemo03() {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Demo03Result>({});

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    setLoading(true);
    setResult({});

    try {
      console.log('[Demo03] Calling API with question:', question);
      const response = await apiService.agentTools(question);
      console.log('[Demo03] API response:', response);
      setResult(response);
    } catch (error: any) {
      console.error('[Demo03] Error:', error);

      // Handle 503 Service Unavailable
      if (error.status === 503) {
        setResult({
          error: error.message || 'Service unavailable',
          hint: error.hint || 'This demo is not available in the cloud deployment.'
        });
      } else {
        setResult({
          error: 'Failed to process request',
          hint: error.message || String(error)
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return {
    question,
    setQuestion,
    loading,
    result,
    handleSubmit,
  };
}
