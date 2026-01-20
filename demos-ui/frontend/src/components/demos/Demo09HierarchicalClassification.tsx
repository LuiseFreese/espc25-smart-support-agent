// Demo 09: Hierarchical Classification - 83.7% confidence ticket categorization

import { useState } from 'react';
import {
  Button,
  Input,
  Spinner,
  Text,
  Card,
  Badge,
  tokens,
} from '@fluentui/react-components';
import { Target20Regular, CheckmarkCircle20Regular } from '@fluentui/react-icons';
import { makeStyles, shorthands } from '@fluentui/react-components';

const useStyles = makeStyles({
  header: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('8px'),
    ...shorthands.margin('0', '0', '16px', '0'),
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('12px'),
    ...shorthands.margin('16px', '0'),
  },
  exampleButtons: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('8px'),
    ...shorthands.margin('12px', '0'),
  },
  resultCard: {
    ...shorthands.margin('16px', '0'),
    ...shorthands.padding('20px'),
  },
  categoryRow: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    ...shorthands.margin('12px', '0'),
  },
  categoryLabel: {
    fontWeight: 600,
    minWidth: '120px',
  },
  confidenceBadge: {
    fontSize: '16px',
    fontWeight: 600,
  },
  validationBadge: {
    ...shorthands.margin('0', '0', '0', '8px'),
  },
  alternatives: {
    ...shorthands.margin('16px', '0'),
    ...shorthands.padding('12px'),
    backgroundColor: tokens.colorNeutralBackground3,
    ...shorthands.borderRadius('6px'),
  },
  alternativeItem: {
    ...shorthands.padding('8px', '0'),
    ...shorthands.borderBottom('1px', 'solid', tokens.colorNeutralStroke2),
    '&:last-child': {
      borderBottom: 'none',
    },
  },
  stats: {
    display: 'flex',
    ...shorthands.gap('16px'),
    ...shorthands.margin('12px', '0'),
    fontSize: '13px',
    color: tokens.colorNeutralForeground3,
  },
});

interface ClassificationResult {
  mainCategory: string;
  subCategory: string;
  confidence: number;
  validationQuality: string;
  baseConfidence: number;
  alternativeMatches?: Array<{
    mainCategory: string;
    subCategory: string;
    confidence: number;
  }>;
}

const exampleTickets = [
  "VPN keeps disconnecting every 5 minutes",
  "My printer won't connect to WiFi",
  "Can't access SAP production system",
  "Teams meeting audio is broken",
  "Need to reset my Entra ID password",
  "Invoice charged me twice for the same service",
  "Laptop screen is flickering and going black",
  "OneDrive files not syncing to my computer",
];

export function Demo09HierarchicalClassification() {
  const styles = useStyles();
  const [ticketText, setTicketText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!ticketText.trim()) return;

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await fetch('/api/hierarchical-classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: ticketText }),
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Classification failed');
    } finally {
      setLoading(false);
    }
  };

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 0.8) {
      return <Badge appearance="filled" color="success" className={styles.confidenceBadge}>HIGH ({Math.round(confidence * 100)}%)</Badge>;
    } else if (confidence >= 0.6) {
      return <Badge appearance="filled" color="warning" className={styles.confidenceBadge}>MEDIUM ({Math.round(confidence * 100)}%)</Badge>;
    } else {
      return <Badge appearance="filled" color="danger" className={styles.confidenceBadge}>LOW ({Math.round(confidence * 100)}%)</Badge>;
    }
  };

  const getValidationBadge = (quality: string) => {
    const colorMap: Record<string, "success" | "warning" | "danger" | "important"> = {
      EXCELLENT: 'success',
      GOOD: 'warning',
      FAIR: 'important',
      POOR: 'danger',
    };
    return <Badge appearance="outline" color={colorMap[quality] || 'important'} className={styles.validationBadge}>{quality}</Badge>;
  };

  return (
    <div>
      <div className={styles.header}>
        <Target20Regular />
        <Text size={500} weight="semibold">Hierarchical Classification</Text>
      </div>

      <Text>
        Three-tier hybrid approach: Keyword triage → Vector similarity with enriched embeddings → LLM validation with GPT-4o-mini
      </Text>

      <div style={{ display: 'flex', gap: '8px', margin: '16px 0' }}>
        <Input
          size="large"
          placeholder="Enter ticket description (e.g., 'VPN keeps disconnecting')"
          value={ticketText}
          onChange={(e) => setTicketText(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSubmit()}
          disabled={loading}
          style={{ flexGrow: 1 }}
        />

        <Button
          appearance="primary"
          size="large"
          onClick={handleSubmit}
          disabled={loading || !ticketText.trim()}
          icon={loading ? <Spinner size="tiny" /> : <CheckmarkCircle20Regular />}
        >
          {loading ? 'Classifying...' : 'Classify Ticket'}
        </Button>
      </div>

      <div className={styles.exampleButtons}>
        {exampleTickets.map((example, i) => (
          <Button
            key={i}
            size="small"
            onClick={() => setTicketText(example)}
            disabled={loading}
          >
            {example}
          </Button>
        ))}
      </div>

      {error && (
        <Text style={{ color: tokens.colorPaletteRedForeground1, margin: '12px 0' }}>
          ❌ {error}
        </Text>
      )}

      {result && (
        <Card className={styles.resultCard}>
          <div className={styles.categoryRow}>
            <Text className={styles.categoryLabel}>Main Category:</Text>
            <Badge size="large" appearance="filled" color="brand">{result.mainCategory}</Badge>
          </div>

          <div className={styles.categoryRow}>
            <Text className={styles.categoryLabel}>Subcategory:</Text>
            <Badge size="large" appearance="filled" color="informative">{result.subCategory}</Badge>
          </div>

          <div className={styles.categoryRow}>
            <Text className={styles.categoryLabel}>Confidence:</Text>
            {getConfidenceBadge(result.confidence)}
            {getValidationBadge(result.validationQuality)}
          </div>

          <div className={styles.stats}>
            <span>Base Confidence: {Math.round(result.baseConfidence * 100)}%</span>
            <span>LLM Validation: {result.validationQuality}</span>
            <span>Final: {Math.round(result.confidence * 100)}%</span>
          </div>

          {result.alternativeMatches && result.alternativeMatches.length > 0 && (
            <div className={styles.alternatives}>
              <Text weight="semibold" style={{ marginBottom: '8px', display: 'block' }}>
                Alternative Matches:
              </Text>
              {result.alternativeMatches.slice(0, 3).map((alt, i) => (
                <div key={i} className={styles.alternativeItem}>
                  <Text>
                    {i + 2}. {alt.mainCategory} / {alt.subCategory} ({Math.round(alt.confidence * 100)}%)
                  </Text>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
