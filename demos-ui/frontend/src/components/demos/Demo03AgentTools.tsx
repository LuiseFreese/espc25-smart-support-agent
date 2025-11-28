// Demo 03: Agent with Tools - Function calling demonstration

import {
  Button,
  Input,
  Spinner,
  Text,
  Accordion,
  AccordionItem,
  AccordionHeader,
  AccordionPanel,
} from '@fluentui/react-components';
import { Wrench20Regular } from '@fluentui/react-icons';
import { makeStyles, shorthands } from '@fluentui/react-components';
import { useDemo03 } from '../../hooks/useDemo03';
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
    ...shorthands.margin('8px', '0'),
  },
});

interface Demo03AgentToolsProps {
  onFillExample: (text: string) => void;
}

export function Demo03AgentTools({ onFillExample }: Demo03AgentToolsProps) {
  const styles = useStyles();
  const { question, setQuestion, loading, result, handleSubmit } = useDemo03();

  const examples = [
    { label: 'Check Order Status', text: 'Where is order 12345?' },
    { label: 'Create Support Ticket', text: 'Create a ticket for damaged package' },
    { label: 'Another Order', text: 'What is the status of order ABC789?' },
  ];

  return (
    <>
      <div className={styles.header}>
        <Wrench20Regular />
        <Text weight="semibold">Try the Demo</Text>
      </div>

      <form onSubmit={handleSubmit} className={styles.searchForm}>
        <Input
          className={styles.searchInput}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question that requires tool use..."
          size="large"
        />
        <Button type="submit" appearance="primary" size="large" disabled={loading}>
          {loading ? <Spinner size="tiny" /> : 'Ask Agent'}
        </Button>
      </form>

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

      {loading && <Spinner label="Agent is thinking and executing tools..." />}

      {result.error && (
        <div className={styles.section}>
          <Text weight="semibold" style={{ color: 'var(--colorPaletteRedForeground1)' }}>
            Error:
          </Text>
          <div className={styles.passage}>
            <Text>{result.error}</Text>
            {result.hint && <Text size={200} block style={{ marginTop: '8px' }}>{result.hint}</Text>}
          </div>
        </div>
      )}

      {result.answer && (
        <div className={styles.section}>
          <Text weight="semibold">Agent Response:</Text>
          <div
            className={styles.passage}
            dangerouslySetInnerHTML={{ __html: formatMarkdown(result.answer) }}
          />
        </div>
      )}

      {result.toolCalls && result.toolCalls.length > 0 && (
        <div className={styles.section}>
          <Text weight="semibold">Tools Executed:</Text>
          {result.toolCalls.map((tool, i) => (
            <div key={i} className={styles.passage}>
              <Text weight="semibold">{tool.name}</Text>
              <Text size={200} block>Arguments: {JSON.stringify(tool.arguments)}</Text>
              <Text size={200} block>Result: {JSON.stringify(tool.result)}</Text>
            </div>
          ))}
        </div>
      )}

      {result.usage && <TokenUsageDisplay usage={result.usage} />}

      {result.conversationFlow && result.conversationFlow.length > 0 && (
        <div className={styles.section}>
          <Accordion collapsible>
            <AccordionItem value="conversation-flow">
              <AccordionHeader>
                <Text weight="semibold">Conversation Flow ({result.conversationFlow.length} messages)</Text>
              </AccordionHeader>
              <AccordionPanel>
                {result.conversationFlow.map((msg, i) => (
                  <div key={i} className={styles.passage}>
                    <Text weight="semibold">{msg.role}:</Text> {msg.content}
                  </div>
                ))}
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
        </div>
      )}
    </>
  );
}
