// Demo 01: Triage - AI-powered ticket classification

import {
  Button,
  Input,
  Spinner,
  Text,
} from '@fluentui/react-components';
import { Target20Regular } from '@fluentui/react-icons';
import { makeStyles, shorthands } from '@fluentui/react-components';
import { useDemo01 } from '../../hooks/useDemo01';
import { TokenUsageDisplay } from '../shared/TokenUsageDisplay';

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
});

interface Demo01TriageProps {
  onFillExample: (text: string) => void;
}

export function Demo01Triage({ onFillExample }: Demo01TriageProps) {
  const styles = useStyles();
  const { ticketText, setTicketText, loading, result, handleSubmit } = useDemo01();

  const examples = [
    { label: 'VPN Issue', text: 'VPN disconnects every 5 minutes' },
    { label: 'Password Reset', text: 'I forgot my password and cannot log in' },
    { label: 'Billing Problem', text: 'I was charged twice on my last invoice' },
  ];

  return (
    <>
      <div className={styles.header}>
        <Target20Regular />
        <Text weight="semibold">Try the Demo</Text>
      </div>

      <form onSubmit={handleSubmit} className={styles.searchForm}>
        <Input
          className={styles.searchInput}
          value={ticketText}
          onChange={(e) => setTicketText(e.target.value)}
          placeholder="Describe your support issue..."
          size="large"
        />
        <Button type="submit" appearance="primary" size="large" disabled={loading}>
          {loading ? <Spinner size="tiny" /> : 'Classify'}
        </Button>
      </form>

      <div className={styles.exampleButtons}>
        {examples.map((example) => (
          <Button
            key={example.label}
            size="small"
            onClick={() => {
              setTicketText(example.text);
              onFillExample(example.text);
            }}
          >
            {example.label}
          </Button>
        ))}
      </div>

      {loading && <Spinner label="Classifying ticket..." />}

      {result.category && (
        <div className={styles.section}>
          <div className={styles.passage}>
            <Text weight="semibold" block>Category: {result.category}</Text>
            <Text weight="semibold" block>Priority: {result.priority}</Text>
            {result.reasoning && (
              <Text size={200} block style={{ marginTop: '8px' }}>
                Reasoning: {result.reasoning}
              </Text>
            )}
          </div>
        </div>
      )}

      {result.usage && <TokenUsageDisplay usage={result.usage} />}
    </>
  );
}
