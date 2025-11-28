import { Card, CardHeader, Text, Input, Button, Spinner, tokens, makeStyles } from '@fluentui/react-components';
import { Target20Regular, Library20Regular, BookInformation20Regular, Flowchart20Regular, Code20Regular, ChevronRight20Regular } from '@fluentui/react-icons';
import { useDemo07 } from '../../hooks/useDemo07';
import { useState } from 'react';
import { CodeBlock } from '../common/CodeBlock';

const useStyles = makeStyles({
  demoSection: { marginBottom: '16px' },
  searchForm: { display: 'flex', gap: '8px', marginBottom: '16px', padding: '12px' },
  searchInput: { flexGrow: 1 },
  exampleButtons: { display: 'flex', gap: '8px', flexWrap: 'wrap', padding: '0 12px 12px' },
  section: { padding: '12px', marginBottom: '8px' },
  passage: {
    padding: '12px',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRadius: '4px',
    marginTop: '8px',
    borderLeft: `3px solid ${tokens.colorBrandForeground1}`,
  },
  tokenUsageBox: {
    padding: '16px',
    backgroundColor: tokens.colorNeutralBackground3,
    borderRadius: '8px',
    margin: '16px 12px',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  tokenUsageDivider: {
    paddingLeft: '16px',
    borderLeft: `2px solid ${tokens.colorNeutralStroke2}`,
  },
  agentBadge: {
    display: 'inline-block',
    padding: '4px 12px',
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorNeutralForegroundOnBrand,
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '600',
  },
  learnMoreDivider: {
    display: 'flex',
    alignItems: 'center',
    margin: '32px 0 24px 0',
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
  educationalSection: { marginBottom: '12px' },
  educationalCardHeader: {
    fontSize: '16px',
    fontWeight: 600,
    color: tokens.colorBrandForeground1,
  },
  flowStep: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexWrap: 'wrap',
    padding: '12px',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRadius: '4px',
  },
  techItem: {
    padding: '8px 12px',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRadius: '4px',
    marginBottom: '8px',
  },
});

interface Demo07MultiAgentProps {
  onFillExample: (demo: 'demo01' | 'demo02' | 'demo03' | 'demo06' | 'demo07', text: string) => void;
}

const formatMarkdown = (text: string): string => {
  if (!text) return '';

  // First handle lists
  let formatted = text.replace(/(?:^|\n)((?:[-*]\s+.+(?:\n|$))+)/g, (match) => {
    const items = match
      .trim()
      .split('\n')
      .map(line => line.replace(/^[-*]\s+/, '').trim())
      .filter(item => item.length > 0)
      .map(item => `<li>${item}</li>`)
      .join('');
    return `<ul>${items}</ul>`;
  });

  // Then handle other markdown
  return formatted
    .replace(/^######\s+(.+)$/gm, '<h6>$1</h6>')
    .replace(/^#####\s+(.+)$/gm, '<h5>$1</h5>')
    .replace(/^####\s+(.+)$/gm, '<h4>$1</h4>')
    .replace(/^###\s+(.+)$/gm, '<h3>$1</h3>')
    .replace(/^##\s+(.+)$/gm, '<h2>$1</h2>')
    .replace(/^#\s+(.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/_(.+?)_/g, '<em>$1</em>')
    .replace(/\[(\d+)\]/g, '<a href="#passage-$1" class="citation" onclick="document.getElementById(\'passage-$1\')?.scrollIntoView({behavior: \'smooth\', block: \'center\'})">[$1]</a>')
    .replace(/\n/g, '<br>');
};

export const Demo07MultiAgent: React.FC<Demo07MultiAgentProps> = ({ onFillExample }) => {
  const styles = useStyles();
  const { question, setQuestion, loading, result, handleSubmit } = useDemo07();
  const [expandedArchitecture, setExpandedArchitecture] = useState<string | null>(null);
  const [expandedSnippets, setExpandedSnippets] = useState<Set<string>>(new Set());

  const toggleArchitecture = (id: string) => {
    setExpandedArchitecture(prev => prev === id ? null : id);
  };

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
    demo07: '/diagrams/demo07_multi_agent.png'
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
            placeholder="Ask a support question..."
            size="large"
          />
          <Button type="submit" appearance="primary" size="large" disabled={loading}>
            {loading ? <Spinner size="tiny" /> : 'Submit'}
          </Button>
        </form>

        <div className={styles.exampleButtons}>
          <Button size="small" onClick={() => setQuestion('I need help resetting my password')}>
            Password Help
          </Button>
          <Button size="small" onClick={() => setQuestion('I was double-charged, need refund')}>
            Billing Issue
          </Button>
          <Button size="small" onClick={() => setQuestion('VPN keeps disconnecting')}>
            VPN Problem
          </Button>
        </div>

        {loading && <Spinner label="Processing..." />}

        {result.triage && (
          <div className={styles.section}>
            <Text weight="semibold">Triage:</Text>
            <div className={styles.passage}>
              <strong>Type:</strong> {result.triage.type}<br />
              {result.triage.category && <><strong>Category:</strong> {result.triage.category}<br /></>}
              <strong>Reason:</strong> {result.triage.reason}
            </div>
          </div>
        )}

        {result.ticketId && (
          <div className={styles.section}>
            <Text weight="semibold">Ticket Created:</Text>
            <div className={styles.passage}>{result.ticketId}</div>
          </div>
        )}

        {result.finalResponse && (
          <div className={styles.section}>
            <Text weight="semibold">Response:</Text>
            <div className={styles.passage} dangerouslySetInnerHTML={{ __html: formatMarkdown(result.finalResponse) }} />
          </div>
        )}

        {result.usage && (() => {
          const inputCostPer1M = 2.50;
          const outputCostPer1M = 10.00;
          const usdToEur = 0.92;

          const inputCostUSD = (result.usage.prompt / 1_000_000) * inputCostPer1M;
          const outputCostUSD = (result.usage.completion / 1_000_000) * outputCostPer1M;
          const totalCostUSD = inputCostUSD + outputCostUSD;
          const totalCostEUR = totalCostUSD * usdToEur;

          return (
            <div className={styles.tokenUsageBox}>
              <Text weight="semibold" size={300}>Token Usage & Cost</Text>
              <div style={{ display: 'flex', gap: '24px', marginTop: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                  <Text size={200}>
                    <span style={{ fontWeight: 600 }}>Prompt:</span> {result.usage.prompt.toLocaleString()}
                  </Text>
                  <Text size={200}>
                    <span style={{ fontWeight: 600 }}>Completion:</span> {result.usage.completion.toLocaleString()}
                  </Text>
                  <Text size={200} style={{ fontWeight: 600, color: tokens.colorBrandForeground1 }}>
                    Total: {result.usage.total.toLocaleString()}
                  </Text>
                </div>
                <div className={styles.tokenUsageDivider}>
                  <Text size={200} style={{ fontWeight: 600, color: tokens.colorPaletteDarkOrangeForeground2 }}>
                    ~€{totalCostEUR.toFixed(4)} EUR
                  </Text>
                  <Text size={100} block style={{ color: tokens.colorNeutralForeground3, marginTop: '2px' }}>
                    (${totalCostUSD.toFixed(4)} USD)
                  </Text>
                </div>
              </div>
            </div>
          );
        })()}

        {result.agents && (
          <div className={styles.section}>
            <Text weight="semibold">Agent Flow:</Text>
            <div>
              {result.agents.map((agent, i) => (
                <span key={i}>
                  {i > 0 && ' → '}
                  <span className={styles.agentBadge}>{agent}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </Card>

      <div className={styles.learnMoreDivider}>
        <div className={styles.learnMoreLabel}>
          <Library20Regular />
          <span>Learn More</span>
        </div>
      </div>

      <Card className={styles.educationalSection}>
        <CardHeader
          header={
            <Button
              appearance="transparent"
              onClick={() => toggleArchitecture('demo07-how')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BookInformation20Regular />
                <Text className={styles.educationalCardHeader}>How It Works</Text>
              </div>
            </Button>
          }
        />
        {expandedArchitecture === 'demo07-how' && (
          <div style={{ padding: '16px' }}>
            <Text weight="semibold" block style={{ marginBottom: '8px' }}>Flow:</Text>
            <div className={styles.flowStep}>
              <Text>Question</Text>
              <ChevronRight20Regular />
              <Text>Triage Agent</Text>
              <ChevronRight20Regular />
              <Text>Route to Specialist</Text>
              <ChevronRight20Regular />
              <Text>Execute</Text>
              <ChevronRight20Regular />
              <Text>Result</Text>
            </div>

            <Text weight="semibold" block style={{ marginTop: '16px', marginBottom: '8px' }}>Technology:</Text>
            <div className={styles.techItem}>
              <Text>• Triage agent classifies intent (FAQ/Search/Ticket creation)</Text>
            </div>
            <div className={styles.techItem}>
              <Text>• Routes to specialist agents: FAQ agent, RAG agent, or Ticket agent</Text>
            </div>
            <div className={styles.techItem}>
              <Text>• Each agent has narrow expertise and specific tools</Text>
            </div>
            <div className={styles.techItem}>
              <Text>• Local orchestrator coordinates agent handoffs</Text>
            </div>
          </div>
        )}
      </Card>

      <Card className={styles.educationalSection}>
        <CardHeader
          header={
            <Button
              appearance="transparent"
              onClick={() => toggleArchitecture('demo07-arch')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Flowchart20Regular />
                <Text className={styles.educationalCardHeader}>Architecture Diagram</Text>
              </div>
            </Button>
          }
        />
        {expandedArchitecture === 'demo07-arch' && (
          <div style={{ padding: '16px', display: 'flex', justifyContent: 'center' }}>
            <img
              src={architectureDiagrams['demo07']}
              alt="Demo 07 Architecture"
              style={{ maxWidth: '100%', width: 'auto', height: 'auto', borderRadius: '8px' }}
            />
          </div>
        )}
      </Card>

      <Card className={styles.educationalSection}>
        <CardHeader
          header={
            <Button
              appearance="transparent"
              onClick={() => toggleArchitecture('demo07-code')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Code20Regular />
                <Text className={styles.educationalCardHeader}>Implementation Code</Text>
              </div>
            </Button>
          }
        />
        {expandedArchitecture === 'demo07-code' && (
          <div style={{ padding: '16px' }}>
            <Card style={{ marginBottom: '12px' }}>
              <CardHeader
                header={
                  <Button
                    appearance="transparent"
                    onClick={() => toggleSnippet('demo07-snippet1')}
                    style={{ width: '100%', justifyContent: 'flex-start' }}
                  >
                    <Text weight="semibold">Triage Agent Classification</Text>
                  </Button>
                }
              />
              {expandedSnippets.has('demo07-snippet1') && (
                <div style={{ padding: '12px' }}>
                  <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                    Analyzes user question to determine intent (FAQ, search, or ticket creation) and routes to the appropriate specialist agent.
                  </Text>
                  <CodeBlock
                    language="typescript"
                    code={`async function triageAgent(question: string) {
  const response = await openai.chat.completions.create({
    model: "gpt-5-1-chat",
    messages: [{
      role: "system",
      content: "Classify intent: FAQ, SEARCH, or CREATE_TICKET"
    }, {
      role: "user",
      content: question
    }],
    response_format: { type: "json_object" }
  });
  return JSON.parse(response.choices[0].message.content);
}`}
                  />
                </div>
              )}
            </Card>

            <Card style={{ marginBottom: '12px' }}>
              <CardHeader
                header={
                  <Button
                    appearance="transparent"
                    onClick={() => toggleSnippet('demo07-snippet2')}
                    style={{ width: '100%', justifyContent: 'flex-start' }}
                  >
                    <Text weight="semibold">Orchestrator Routing Logic</Text>
                  </Button>
                }
              />
              {expandedSnippets.has('demo07-snippet2') && (
                <div style={{ padding: '12px' }}>
                  <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                    Routes requests to specialized agents (FAQ, RAG, or Ticket) based on triage results, coordinating multi-agent collaboration.
                  </Text>
                  <CodeBlock
                    language="typescript"
                    code={`const triage = await triageAgent(question);

switch (triage.type) {
  case 'FAQ':
    result = await faqAgent(question);
    agents = ['Triage', 'FAQ'];
    break;
  case 'SEARCH':
    result = await ragAgent(question);
    agents = ['Triage', 'RAG'];
    break;
  case 'CREATE_TICKET':
    result = await ticketAgent(question, triage.category);
    agents = ['Triage', 'Ticket'];
    break;
}`}
                  />
                </div>
              )}
            </Card>

            <Card style={{ marginBottom: '12px' }}>
              <CardHeader
                header={
                  <Button
                    appearance="transparent"
                    onClick={() => toggleSnippet('demo07-snippet3')}
                    style={{ width: '100%', justifyContent: 'flex-start' }}
                  >
                    <Text weight="semibold">Specialist Agent Example (FAQ)</Text>
                  </Button>
                }
              />
              {expandedSnippets.has('demo07-snippet3') && (
                <div style={{ padding: '12px' }}>
                  <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                    Demonstrates a simple FAQ agent that matches questions against a predefined knowledge base for quick, consistent answers.
                  </Text>
                  <CodeBlock
                    language="typescript"
                    code={`const FAQ_DATABASE = {
  'reset password': 'Go to login page, click Forgot Password...',
  'vpn setup': 'Download VPN client from portal...',
  'billing cycle': 'Billing occurs on first of month...'
};

async function faqAgent(question: string): Promise<string> {
  const normalized = question.toLowerCase();
  for (const [key, answer] of Object.entries(FAQ_DATABASE)) {
    if (normalized.includes(key)) return answer;
  }
  return 'No FAQ match found';
}`}
                  />
                </div>
              )}
            </Card>
          </div>
        )}
      </Card>
    </>
  );
};
