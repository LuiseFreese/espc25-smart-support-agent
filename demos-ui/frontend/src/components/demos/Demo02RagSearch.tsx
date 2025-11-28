// Demo 02: RAG Search - Knowledge base search with streaming and multimodal support

import { useState } from 'react';
import {
  Button,
  Input,
  Spinner,
  Text,
  Checkbox,
  tokens,
} from '@fluentui/react-components';
import { BookSearch20Regular, ImageAdd20Regular, Mic20Regular, MicOff20Regular, Play20Regular } from '@fluentui/react-icons';
import { makeStyles, shorthands } from '@fluentui/react-components';
import { useDemo02 } from '../../hooks/useDemo02';
import { useVoiceRecording } from '../../hooks/useVoiceRecording';
import { TokenUsageDisplay } from '../shared/TokenUsageDisplay';
import { formatMarkdown } from '../../utils/formatMarkdown';

const useStyles = makeStyles({
  header: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('8px'),
    ...shorthands.margin('0', '0', '16px', '0'),
  },
  searchForm: {
    display: 'flex',
    ...shorthands.gap('8px'),
    ...shorthands.margin('16px', '0'),
  },
  searchInput: {
    flexGrow: 1,
  },
  exampleButtons: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('8px'),
    ...shorthands.margin('12px', '0'),
  },
  section: {
    ...shorthands.margin('16px', '0'),
  },
  passage: {
    ...shorthands.padding('16px'),
    backgroundColor: 'var(--colorNeutralBackground1)',
    ...shorthands.borderRadius('8px'),
    ...shorthands.border('1px', 'solid', 'var(--colorNeutralStroke2)'),
  },
  imageUpload: {
    ...shorthands.margin('12px', '0'),
  },
  imagePreview: {
    ...shorthands.margin('8px', '0'),
  },
  voiceControls: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('8px'),
    ...shorthands.margin('8px', '0'),
  },
  recordingIndicator: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('4px'),
    color: tokens.colorPaletteRedForeground1,
  },
});

interface Demo02RagSearchProps {
  onFillExample: (text: string) => void;
}

export function Demo02RagSearch({ onFillExample }: Demo02RagSearchProps) {
  const styles = useStyles();
  const {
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
  } = useDemo02();

  const {
    isRecording,
    isSupported: voiceSupported,
    startRecording,
    stopRecording,
    error: voiceError,
  } = useVoiceRecording();

  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Handle stopping audio playback
  const handleStopAudio = () => {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      setIsPlaying(false);
      setCurrentAudio(null);
      console.log('⏹️ Audio stopped by user');
    }
  };

  // Handle voice search
  const handleVoiceSearch = async () => {
    if (isRecording) {
      const audioBlob = await stopRecording();
      if (audioBlob) {
        // Send audio to voice-search endpoint
        const formData = new FormData();
        formData.append('audio', audioBlob, 'voice-question.webm');

        try {
          setLoading(true);
          setResult({});
          
          const response = await fetch('/api/voice-search', {
            method: 'POST',
            body: formData,
          });

          if (response.ok) {
            const data = await response.json();
            console.log('Voice search response:', data);
            if (data.transcription) {
              setQuestion(data.transcription);
            }
            // Display the answer immediately
            if (data.answer) {
              setResult({
                answer: data.answer,
                confidence: data.confidence,
                sources: data.sources || [],
                passages: data.passages || []
              });
            }
            // If we get an audio response, play it
            if (data.audioUrl) {
              // Audio URL is relative - just use it directly
              // Browser will resolve relative to current origin
              console.log('🔊 Playing audio:', data.audioUrl);
              
              // Stop any currently playing audio
              if (currentAudio) {
                currentAudio.pause();
                currentAudio.currentTime = 0;
              }
              
              const audio = new Audio(data.audioUrl);
              setCurrentAudio(audio);
              setIsPlaying(true);
              
              audio.addEventListener('canplay', () => console.log('✅ Audio can play'));
              audio.addEventListener('playing', () => console.log('▶️ Audio playing'));
              audio.addEventListener('ended', () => {
                console.log('🏁 Audio finished');
                setIsPlaying(false);
                setCurrentAudio(null);
              });
              audio.addEventListener('error', (e) => {
                console.error('❌ Audio error:', e);
                setIsPlaying(false);
                setCurrentAudio(null);
              });
              
              audio.play()
                .then(() => console.log('✅ Audio playback started'))
                .catch(err => {
                  console.error('❌ Audio playback failed:', err);
                  setIsPlaying(false);
                  setCurrentAudio(null);
                });
            } else {
              console.log('⚠️ No audioUrl in response');
            }
          }
        } catch (error) {
          console.error('Voice search error:', error);
        } finally {
          setLoading(false);
        }
      }
    } else {
      await startRecording();
    }
  };

  const examples = [
    { label: 'Password Reset', text: 'How do I reset my password?' },
    { label: 'VPN Issues', text: 'My VPN keeps disconnecting' },
    { label: 'Billing Problem', text: 'I was charged twice' },
  ];

  return (
    <>
      <div className={styles.header}>
        <BookSearch20Regular />
        <Text weight="semibold">Try the Demo</Text>
      </div>

      {/* Image Upload and Voice Controls Section */}
      <div className={styles.imageUpload}>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            handleImageUpload(file);
          }}
          style={{ display: 'none' }}
          id="image-upload-demo02"
        />
        <label htmlFor="image-upload-demo02" style={{ cursor: 'pointer' }}>
          <div style={{ display: 'inline-block' }}>
            <Button
              icon={<ImageAdd20Regular />}
              appearance="secondary"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('image-upload-demo02')?.click();
              }}
            >
              Upload Image (Optional)
            </Button>
          </div>
        </label>
        
        {/* Voice Search Button */}
        {voiceSupported && (
          <>
            <Button
              icon={isRecording ? <MicOff20Regular /> : <Mic20Regular />}
              appearance={isRecording ? "primary" : "secondary"}
              onClick={handleVoiceSearch}
              disabled={loading}
              style={{ marginLeft: '8px' }}
            >
              {isRecording ? 'Stop Recording' : 'Voice Search'}
            </Button>
            {isRecording && (
              <span className={styles.recordingIndicator}>
                <span style={{ 
                  width: '8px', 
                  height: '8px', 
                  backgroundColor: tokens.colorPaletteRedBackground3, 
                  borderRadius: '50%',
                  display: 'inline-block',
                  marginLeft: '8px'
                }} />
                <Text size={200}>Recording...</Text>
              </span>
            )}
            {isPlaying && (
              <Button
                icon={<MicOff20Regular />}
                appearance="secondary"
                onClick={handleStopAudio}
                style={{ marginLeft: '8px' }}
              >
                Stop Audio
              </Button>
            )}
          </>
        )}
        
        {selectedImage && (
          <Text size={200} style={{ marginLeft: '12px' }}>
            {selectedImage.name}
          </Text>
        )}
        
        {voiceError && (
          <Text size={200} style={{ color: tokens.colorPaletteRedForeground1, marginLeft: '12px' }}>
            {voiceError}
          </Text>
        )}
      </div>

      {/* Image Preview */}
      {imagePreview && (
        <div className={styles.imagePreview}>
          <div style={{ marginBottom: '8px' }}>
            <Button
              size="small"
              appearance="subtle"
              onClick={() => handleImageUpload(null)}
            >
              Remove
            </Button>
          </div>
          <img
            src={imagePreview}
            alt="Upload preview"
            style={{
              maxWidth: '100%',
              maxHeight: '400px',
              borderRadius: '8px',
              border: `1px solid ${tokens.colorNeutralStroke1}`,
            }}
          />
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.searchForm}>
        <Input
          className={styles.searchInput}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a support question..."
          size="large"
        />
        <Button type="submit" appearance="primary" size="large" disabled={loading}>
          {loading ? <Spinner size="tiny" /> : 'Search'}
        </Button>
      </form>

      <div style={{ marginBottom: '12px' }}>
        <Checkbox
          checked={streamingEnabled}
          onChange={(_, data) => setStreamingEnabled(data.checked as boolean)}
          label="Enable Streaming (real-time response)"
        />
      </div>

      <div className={styles.exampleButtons}>
        {examples.map((example) => (
          <Button
            key={example.label}
            size="small"
            onClick={() => {
              setQuestion(example.text);
              onFillExample(example.text);
            }}
          >
            {example.label}
          </Button>
        ))}
      </div>

      {loading && (
        <Spinner
          label={streamingEnabled ? "Streaming response in real-time..." : "Searching knowledge base..."}
        />
      )}

      {result.answer && (
        <div className={styles.section}>
          <Text weight="semibold">
            Answer {result.isStreaming && <span style={{ color: '#0078D4' }}>● Streaming...</span>}
          </Text>
          {result.confidence !== undefined && !result.isStreaming && (
            <Text size={200}> (Confidence: {result.confidence.toFixed(2)})</Text>
          )}
          <div className={styles.passage}>
            <div dangerouslySetInnerHTML={{ __html: formatMarkdown(result.answer) }} />
            {result.isStreaming && (
              <span
                className="cursor-blink"
                style={{
                  display: 'inline-block',
                  width: '8px',
                  height: '16px',
                  backgroundColor: '#0078D4',
                  marginLeft: '2px'
                }}
              >
                ▌
              </span>
            )}
          </div>
          {/* Show flux capacitor GIF easter egg only when explicitly asking about time flux capacitor */}
          {question.toLowerCase().includes('time flux capacitor') && result.answer?.toLowerCase().includes('flux capacitor') && (
            <div style={{ marginTop: '16px', textAlign: 'center' }}>
              <img
                src="https://media.tenor.com/RAne5FJaqooAAAAM/back-to-the-future-movie.gif"
                alt="Flux Capacitor"
                style={{
                  maxWidth: '100%',
                  maxHeight: '300px',
                  borderRadius: '8px',
                  boxShadow: '0 4px 8px rgba(0,0,0,0.1)'
                }}
              />
            </div>
          )}
          {/* Audio Response Player */}
          {result.audioUrl && (
            <div style={{ marginTop: '12px', padding: '12px', backgroundColor: tokens.colorNeutralBackground2, borderRadius: '8px' }}>
              <Text size={200} weight="semibold" style={{ display: 'block', marginBottom: '8px' }}>
                🎵 Voice Response:
              </Text>
              <audio controls style={{ width: '100%' }}>
                <source src={result.audioUrl} type="audio/mpeg" />
                Your browser does not support the audio element.
              </audio>
            </div>
          )}
        </div>
      )}

      {result.visualInsights && (
        <div className={styles.section}>
          <Text weight="semibold">Visual Analysis:</Text>
          <div className={styles.passage}>
            <div dangerouslySetInnerHTML={{ __html: formatMarkdown(result.visualInsights) }} />
          </div>
        </div>
      )}

      {result.usage && <TokenUsageDisplay usage={result.usage} />}

      {result.passages && result.passages.length > 0 && !result.isStreaming && (
        <div className={styles.section}>
          <Text weight="semibold">Retrieved Passages:</Text>
          {result.passages.map((p, idx) => (
            <div
              key={idx}
              id={`passage-${idx + 1}`}
              className={styles.passage}
              style={{ marginTop: '8px' }}
            >
              <Text weight="semibold" size={200} block>
                [{idx + 1}] {p.title}
              </Text>
              <div dangerouslySetInnerHTML={{ __html: formatMarkdown(p.content) }} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
