// Demo 02: RAG Search - State management hook

import { useState, FormEvent } from 'react';
import { apiService } from '../services/api';
import { Demo02Result } from '../types';

export function useDemo02() {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Demo02Result>({});
  const [streamingEnabled, setStreamingEnabled] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');

  const handleImageUpload = (file: File | null) => {
    setSelectedImage(file);
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setImagePreview('');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    setLoading(true);
    setResult({ isStreaming: streamingEnabled, answer: '' });

    try {
      if (selectedImage) {
        // Multi-modal mode (image + question)
        const response = await apiService.ragSearchMultimodal(question, selectedImage);
        setResult({
          answer: response.answer,
          visualInsights: response.visualInsights,
          confidence: response.confidence,
          usage: response.usage,
          passages: response.passages,
          isStreaming: false,
        });
      } else if (streamingEnabled) {
        // Streaming mode
        await apiService.ragSearchStreaming(question, (data) => {
          if (data.done) {
            // Final message with metadata
            setResult((prev) => ({
              ...prev,
              confidence: data.confidence,
              passages: data.passages,
              isStreaming: false,
            }));
          } else if (data.content) {
            // Content chunk
            setResult((prev) => ({
              ...prev,
              answer: (prev.answer || '') + data.content,
              isStreaming: true,
            }));
          }
        });
      } else {
        // Non-streaming mode
        const response = await apiService.ragSearch(question);
        setResult(response);
      }
    } catch (error) {
      console.error('Error:', error);
      setResult({ answer: 'Error: Failed to get response', isStreaming: false });
    } finally {
      setLoading(false);
    }
  };

  return {
    question,
    setQuestion,
    loading,
    setLoading,
    result,
    setResult,
    streamingEnabled,
    setStreamingEnabled,
    selectedImage,
    imagePreview,
    handleImageUpload,
    handleSubmit,
  };
}
