import { Card, CardHeader, Text, Input, Button, Spinner, tokens, Accordion, AccordionItem, AccordionHeader, AccordionPanel, makeStyles, shorthands } from '@fluentui/react-components';
import { Target20Regular, Warning20Filled, BookSearch20Regular, Lightbulb20Regular, Diagram20Regular, Code20Regular, Library20Regular } from '@fluentui/react-icons';
import { useDemo06 } from '../../hooks/useDemo06';
import { useState } from 'react';
import { CodeBlock } from '../common/CodeBlock';

const useStyles = makeStyles({
  demoSection: {
    marginBottom: '16px',
  },
  searchForm: {
    display: 'flex',
    gap: '8px',
    marginBottom: '16px',
    ...shorthands.padding('12px'),
  },
  searchInput: {
    flexGrow: 1,
  },
  exampleButtons: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    ...shorthands.padding('0', '12px', '12px'),
  },
  learnMoreDivider: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.margin('32px', '0', '24px', '0'),
    '::before': {
      content: '""',
      flex: 1,
      height: '1px',
      backgroundColor: tokens.colorNeutralStroke2,
      marginRight: '12px',
    },
    '::after': {
      content: '""',
      flex: 1,
      height: '1px',
      backgroundColor: tokens.colorNeutralStroke2,
      marginLeft: '12px',
    },
  },
  learnMoreLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px',
    fontWeight: 600,
    color: tokens.colorNeutralForeground2,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
});

interface Demo06AgenticRetrievalProps {
  onFillExample: (demo: 'demo01' | 'demo02' | 'demo03' | 'demo06' | 'demo07', text: string) => void;
}

const formatMarkdown = (text: string): string => {
  if (!text) return '';

  let formatted = text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br />');

  formatted = formatted.replace(/^(\d+\.)\s+(.+?)(<br \/>|$)/gm, '<div style="margin-left: 20px;">$1 $2</div>');
  formatted = formatted.replace(/^- (.+?)(<br \/>|$)/gm, '<div style="margin-left: 20px;">• $1</div>');

  return formatted;
};

export const Demo06AgenticRetrieval: React.FC<Demo06AgenticRetrievalProps> = ({ onFillExample }) => {
  const styles = useStyles();
  const { question, loading, result, handleSubmit, setQuestion } = useDemo06();
  const [expandedArchitecture, setExpandedArchitecture] = useState(false);
  const [expandedSnippets, setExpandedSnippets] = useState<Set<string>>(new Set());

  const toggleArchitecture = () => setExpandedArchitecture(!expandedArchitecture);

  const toggleSnippet = (id: string) => {
    setExpandedSnippets(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const architectureDiagrams: Record<string, string> = {
    demo06: '/diagrams/demo06_agentic_retrieval.png'
  };

  return (
    <>
      <Card className={styles.demoSection}>
        <CardHeader
          header={
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Target20Regular />
              <Text weight="semibold">Try the Demo</Text>
            </div>
          }
        />

        <form onSubmit={handleSubmit} className={styles.searchForm}>
          <Input
            className={styles.searchInput}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a complex support question..."
            size="large"
          />
          <Button type="submit" appearance="primary" size="large" disabled={loading}>
            {loading ? <Spinner size="tiny" /> : 'Submit'}
          </Button>
        </form>

        <div className={styles.exampleButtons}>
          <Button size="small" onClick={() => setQuestion('How do I reset my password and set up MFA?')}>
            Password + MFA
          </Button>
          <Button size="small" onClick={() => setQuestion('VPN issues and network troubleshooting')}>
            VPN + Network
          </Button>
          <Button size="small" onClick={() => setQuestion('Billing charges and refund policy')}>
            Billing + Refunds
          </Button>
        </div>
      </Card>

      {result.error && (
        <Card style={{ backgroundColor: tokens.colorPaletteYellowBackground2, marginBottom: '16px' }}>
          <div style={{ padding: '12px', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
            <Warning20Filled style={{ color: tokens.colorPaletteYellowForeground1, flexShrink: 0 }} />
            <div>
              <Text weight="semibold" style={{ display: 'block', marginBottom: '4px' }}>
                {result.error}
              </Text>
              <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>
                Hint: The demo requires proper Azure AI Search and OpenAI configuration. Check your environment variables.
              </Text>
            </div>
          </div>
        </Card>
      )}

      {result.queries && result.queries.length > 0 && (
        <Card className={styles.demoSection}>
          <CardHeader
            header={
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BookSearch20Regular />
                <Text weight="semibold">Sub-Queries Generated</Text>
              </div>
            }
          />
          <div style={{ padding: '12px' }}>
            {result.queries.map((q, idx) => (
              <div key={idx} style={{ marginBottom: '8px', paddingLeft: '12px', borderLeft: `3px solid ${tokens.colorBrandBackground}` }}>
                <Text size={300}>{q}</Text>
              </div>
            ))}
          </div>
        </Card>
      )}

      {result.answer && (
        <Card className={styles.demoSection}>
          <CardHeader
            header={
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Lightbulb20Regular />
                <Text weight="semibold">Answer</Text>
              </div>
            }
          />
          <div style={{ padding: '12px' }}>
            <div dangerouslySetInnerHTML={{ __html: formatMarkdown(result.answer) }} />
          </div>
        </Card>
      )}

      {result.usage && (
        <Card style={{ marginBottom: '16px' }}>
          <CardHeader
            header={<Text weight="semibold">Token Usage & Cost</Text>}
          />
          <div style={{ padding: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '12px' }}>
              <div>
                <Text size={200} style={{ color: tokens.colorNeutralForeground3, display: 'block' }}>Prompt Tokens</Text>
                <Text size={400} weight="semibold">{result.usage.prompt.toLocaleString()}</Text>
              </div>
              <div>
                <Text size={200} style={{ color: tokens.colorNeutralForeground3, display: 'block' }}>Completion Tokens</Text>
                <Text size={400} weight="semibold">{result.usage.completion.toLocaleString()}</Text>
              </div>
              <div>
                <Text size={200} style={{ color: tokens.colorNeutralForeground3, display: 'block' }}>Total Tokens</Text>
                <Text size={400} weight="semibold">{result.usage.total.toLocaleString()}</Text>
              </div>
            </div>
            <Text size={200} style={{ color: tokens.colorNeutralForeground3, display: 'block', marginTop: '8px' }}>
              GPT-5.1-chat pricing: $2.50/1M input, $10.00/1M output (0.92 EUR/USD)
            </Text>
            <div style={{ marginTop: '8px' }}>
              <Text size={300}>
                <strong>Cost:</strong> €{((result.usage.prompt * 2.50 / 1000000 + result.usage.completion * 10.00 / 1000000) * 0.92).toFixed(4)}
                {' / '}
                ${((result.usage.prompt * 2.50 / 1000000 + result.usage.completion * 10.00 / 1000000)).toFixed(4)}
              </Text>
            </div>
          </div>
        </Card>
      )}

      {result.passages && result.passages.length > 0 && (
        <Card style={{ marginBottom: '16px' }}>
          <Accordion collapsible>
            <AccordionItem value="passages">
              <AccordionHeader>
                <Text weight="semibold">Source Passages ({result.passages.length})</Text>
              </AccordionHeader>
              <AccordionPanel>
                {result.passages.map((passage, idx) => (
                  <div key={idx} style={{
                    padding: '12px',
                    marginBottom: '8px',
                    backgroundColor: tokens.colorNeutralBackground1,
                    borderRadius: '4px',
                    borderLeft: `3px solid ${tokens.colorBrandBackground}`
                  }}>
                    <div style={{ marginBottom: '8px' }}>
                      <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>
                        Score: {passage.score?.toFixed(3)}
                      </Text>
                    </div>
                    <div dangerouslySetInnerHTML={{ __html: formatMarkdown(passage.content) }} />
                  </div>
                ))}
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
        </Card>
      )}

      <div className={styles.learnMoreDivider}>
        <div className={styles.learnMoreLabel}>
          <Library20Regular />
          <span>Learn More</span>
        </div>
      </div>

      <Card style={{ marginBottom: '16px' }}>
        <CardHeader
          header={
            <Button
              appearance="transparent"
              onClick={() => toggleSnippet('demo06-how-it-works')}
              style={{ width: '100%', justifyContent: 'flex-start' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Lightbulb20Regular />
                <Text weight="semibold">How It Works</Text>
              </div>
            </Button>
          }
        />
        {expandedSnippets.has('demo06-how-it-works') && (
        <div style={{ padding: '12px' }}>
          <Text size={300} style={{ display: 'block', marginBottom: '12px' }}>
            Agentic Retrieval uses <strong>query planning</strong> to break complex questions into focused sub-queries,
            then executes parallel searches and merges results with citations.
          </Text>

          <div style={{
            backgroundColor: tokens.colorNeutralBackground3,
            padding: '12px',
            borderRadius: '4px',
            marginBottom: '12px'
          }}>
            <Text size={200} weight="semibold" style={{ display: 'block', marginBottom: '8px' }}>Flow:</Text>
            <Text size={200} style={{ display: 'block', fontFamily: 'monospace' }}>
              Question → GPT Query Planning → 2-4 Sub-Queries → Parallel Search → Merge Results → GPT Answer
            </Text>
          </div>

          <Text size={200} weight="semibold" style={{ display: 'block', marginBottom: '8px' }}>Technology:</Text>
          <ul style={{ marginLeft: '20px', marginBottom: '0' }}>
            <li><Text size={200}>GPT-5.1-chat for query decomposition and final answer</Text></li>
            <li><Text size={200}>Azure AI Search hybrid (vector + semantic) retrieval</Text></li>
            <li><Text size={200}>Promise.all for parallel search execution</Text></li>
            <li><Text size={200}>Automatic citation numbering for source attribution</Text></li>
          </ul>
        </div>
        )}
      </Card>

      <Card style={{ marginBottom: '16px' }}>
        <CardHeader
          header={
            <Button
              appearance="transparent"
              onClick={toggleArchitecture}
              style={{ width: '100%', justifyContent: 'flex-start' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Diagram20Regular />
                <Text weight="semibold">Architecture Diagram</Text>
              </div>
            </Button>
          }
        />
        {expandedArchitecture && (
          <div style={{ padding: '12px' }}>
            <img
              src={architectureDiagrams['demo06']}
              alt="Demo 06 Architecture"
              style={{ width: '100%', borderRadius: '4px' }}
            />
          </div>
        )}
      </Card>

      <Card>
        <CardHeader
          header={
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Code20Regular />
              <Text weight="semibold">Implementation</Text>
            </div>
          }
        />
        <div style={{ padding: '12px' }}>
          <Card style={{ marginBottom: '12px' }}>
            <CardHeader
              header={
                <Button
                  appearance="transparent"
                  onClick={() => toggleSnippet('demo06-snippet1')}
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                >
                  <Text weight="semibold">Query Planning with GPT</Text>
                </Button>
              }
            />
            {expandedSnippets.has('demo06-snippet1') && (
              <div style={{ padding: '12px' }}>
                <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                  Decomposes complex questions into 2-4 focused sub-queries using GPT, enabling more targeted and comprehensive knowledge base searches.
                </Text>
                <CodeBlock
                  language="typescript"
                  code={`const planResponse = await openai.chat.completions.create({
  model: "gpt-5-1-chat",
  messages: [{
    role: "system",
    content: "Break complex question into 2-4 focused sub-queries"
  }, {
    role: "user",
    content: question
  }],
  response_format: { type: "json_object" }
});
const subQueries = JSON.parse(planResponse.choices[0].message.content).queries;`}
                />
              </div>
            )}
          </Card>

          <Card style={{ marginBottom: '12px' }}>
            <CardHeader
              header={
                <Button
                  appearance="transparent"
                  onClick={() => toggleSnippet('demo06-snippet2')}
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                >
                  <Text weight="semibold">Parallel Search Execution</Text>
                </Button>
              }
            />
            {expandedSnippets.has('demo06-snippet2') && (
              <div style={{ padding: '12px' }}>
                <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                  Executes all sub-queries simultaneously using Promise.all for maximum speed, retrieving top results from each search in parallel.
                </Text>
                <CodeBlock
                  language="typescript"
                  code={`const searchPromises = subQueries.map(async (q) => {
  const embedding = await createEmbedding(q);
  return await searchClient.search(q, {
    vectorQueries: [{ vector: embedding, ... }],
    queryType: "semantic",
    top: 3
  });
});

const allResults = await Promise.all(searchPromises);`}
                />
              </div>
            )}
          </Card>

          <Card style={{ marginBottom: '12px' }}>
            <CardHeader
              header={
                <Button
                  appearance="transparent"
                  onClick={() => toggleSnippet('demo06-snippet3')}
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                >
                  <Text weight="semibold">Merge Results with Citations</Text>
                </Button>
              }
            />
            {expandedSnippets.has('demo06-snippet3') && (
              <div style={{ padding: '12px' }}>
                <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                  Combines all search results into a single context with automatic citation numbering, enabling GPT to reference sources in its answer.
                </Text>
                <CodeBlock
                  language="typescript"
                  code={`const mergedContext = allResults
  .flatMap((result, index) =>
    result.results.map((doc, docIndex) => ({
      content: doc.content,
      citation: \`[\${index * 3 + docIndex + 1}]\`
    }))
  )
  .map(item => \`\${item.citation} \${item.content}\`)
  .join('\\n\\n');`}
                />
              </div>
            )}
          </Card>
        </div>
      </Card>
    </>
  );
};
