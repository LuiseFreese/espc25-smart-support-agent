// Demo 02: RAG Search - Knowledge base search with streaming and multimodal support

import {
  Button,
  Input,
  Spinner,
  Text,
  Checkbox,
  tokens,
} from '@fluentui/react-components';
import { BookSearch20Regular, ImageAdd20Regular } from '@fluentui/react-icons';
import { makeStyles, shorthands } from '@fluentui/react-components';
import { useDemo02 } from '../../hooks/useDemo02';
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
    result,
    streamingEnabled,
    setStreamingEnabled,
    selectedImage,
    imagePreview,
    handleImageUpload,
    handleSubmit,
  } = useDemo02();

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

      {/* Image Upload Section */}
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
        {selectedImage && (
          <Text size={200} style={{ marginLeft: '12px' }}>
            {selectedImage.name}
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
