// Custom hook for Demo 01 (Triage) logic and state management

import { useState } from 'react';
import { apiService } from '../services/api';
import type { Demo01Result } from '../types';

export function useDemo01() {
  const [ticketText, setTicketText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Demo01Result>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketText.trim()) return;

    setLoading(true);
    setResult({});

    try {
      const data = await apiService.triage(ticketText);
      setResult(data);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setTicketText('');
    setResult({});
  };

  return {
    ticketText,
    setTicketText,
    loading,
    result,
    handleSubmit,
    reset,
  };
}
