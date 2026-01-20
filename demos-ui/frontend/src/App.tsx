import { useState, useEffect } from 'react';
import Prism from 'prismjs';
import 'prismjs/themes/prism.css';
import './prism-dark.css';
import 'prismjs/components/prism-typescript';
import {
  Tab,
  TabList,
  makeStyles,
  shorthands,
  tokens,
  Button,
  Input,
  Card,
  CardHeader,
  Spinner,
  Text,
  Title3,
  Body1,
  Accordion,
  AccordionItem,
  AccordionHeader,
  AccordionPanel,
  Checkbox,
} from '@fluentui/react-components';
import {
  Search20Regular,
  BotSparkle20Regular,
  DocumentSearch20Regular,
  Wrench20Regular,
  Grid20Regular,
  Info20Regular,
  ChevronRight20Regular,
  Image20Regular,
  ArrowUpload24Regular,
  BookInformation20Regular,
  Flowchart20Regular,
  Code20Regular,
  Target20Regular,
  Library20Regular,
  WeatherMoon20Regular,
  WeatherSunny20Regular
} from '@fluentui/react-icons';

// Demo Components
import { Demo01Triage } from './components/demos/Demo01Triage';
import { Demo02RagSearch } from './components/demos/Demo02RagSearch';
import { Demo03AgentTools } from './components/demos/Demo03AgentTools';
import { Demo06AgenticRetrieval } from './components/demos/Demo06AgenticRetrieval';
import { Demo07MultiAgent } from './components/demos/Demo07MultiAgent';
import { Demo09HierarchicalClassification } from './components/demos/Demo09HierarchicalClassification';

// API Configuration - use same origin in production, localhost in development
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 
  (import.meta.env.PROD ? window.location.origin : 'http://localhost:3001');
const RAG_API_BASE_URL = import.meta.env.VITE_RAG_API_BASE_URL || 
  (import.meta.env.PROD ? window.location.origin : 'http://localhost:7071');

const useStyles = makeStyles({
  container: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('16px'),
    ...shorthands.padding('24px'),
    maxWidth: '1200px',
    marginLeft: 'auto',
    marginRight: 'auto',
    minHeight: '100vh',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shorthands.padding('24px'),
    ...shorthands.borderBottom('1px', 'solid', tokens.colorNeutralStroke2),
    marginBottom: '16px',
  },
  headerContent: {
    flex: 1,
    textAlign: 'center',
  },
  headerTitle: {
    fontSize: '32px',
    fontWeight: '600',
    marginBottom: '8px',
  },
  headerSubtitle: {
    fontSize: '16px',
    color: tokens.colorNeutralForeground3,
  },
  themeToggle: {
    minWidth: 'auto',
  },
  logo: {
    height: '60px',
    width: 'auto',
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
  resultCard: {
    ...shorthands.margin('16px', '0'),
  },
  section: {
    ...shorthands.margin('16px', '0'),
  },
  passage: {
    ...shorthands.padding('16px'),
    ...shorthands.borderRadius('8px'),
    backgroundColor: tokens.colorNeutralBackground2,
    ...shorthands.margin('8px', '0'),
  },
  agentBadge: {
    display: 'inline-block',
    ...shorthands.padding('6px', '12px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: tokens.colorBrandBackground,
    color: tokens.colorNeutralForegroundOnBrand,
    fontSize: '13px',
    fontWeight: 600,
  },
  citation: {
    color: tokens.colorBrandForeground1,
    textDecoration: 'none',
    fontWeight: 600,
  },
  infoAccordion: {
    ...shorthands.margin('12px', '0'),
    backgroundColor: tokens.colorNeutralBackground3,
    ...shorthands.borderRadius('8px'),
  },
  flowStep: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('8px'),
    ...shorthands.margin('8px', '0'),
  },
  techItem: {
    display: 'flex',
    alignItems: 'flex-start',
    ...shorthands.gap('8px'),
    ...shorthands.margin('6px', '0'),
  },
  footer: {
    textAlign: 'center',
    ...shorthands.padding('24px'),
    ...shorthands.borderTop('1px', 'solid', tokens.colorNeutralStroke2),
    marginTop: '32px',
    color: tokens.colorNeutralForeground3,
    fontSize: '14px',
  },
  dropZone: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    ...shorthands.padding('32px'),
    ...shorthands.border('2px', 'dashed', tokens.colorNeutralStroke1),
    ...shorthands.borderRadius('8px'),
    backgroundColor: tokens.colorNeutralBackground2,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    marginBottom: '16px',
    '&:hover': {
      backgroundColor: tokens.colorNeutralBackground3,
      ...shorthands.borderColor(tokens.colorBrandStroke1),
    },
  },
  dropZoneActive: {
    ...shorthands.borderColor(tokens.colorBrandStroke1),
    backgroundColor: tokens.colorBrandBackground2,
  },
  dropZoneText: {
    marginTop: '12px',
    fontSize: '16px',
    fontWeight: 600,
    color: tokens.colorNeutralForeground2,
  },
  dropZoneSubtext: {
    marginTop: '4px',
    fontSize: '14px',
    color: tokens.colorNeutralForeground3,
  },
  demoSection: {
    ...shorthands.border('2px', 'solid', tokens.colorBrandBackground),
    ...shorthands.borderRadius('8px'),
    ...shorthands.padding('20px'),
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow8,
    marginBottom: '24px',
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
    ...shorthands.gap('6px'),
    fontSize: '14px',
    fontWeight: 600,
    color: tokens.colorNeutralForeground3,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  educationalSection: {
    marginBottom: '16px',
  },
  educationalCardHeader: {
    fontSize: '16px',
    fontWeight: 600,
    color: tokens.colorNeutralForeground2,
  },
  tokenUsageBox: {
    ...shorthands.border('1px', 'solid', tokens.colorNeutralStroke2),
    ...shorthands.borderRadius('4px'),
    ...shorthands.padding('12px'),
    backgroundColor: tokens.colorNeutralBackground1,
  },
  tokenUsageDivider: {
    borderLeft: `1px solid ${tokens.colorNeutralStroke2}`,
    paddingLeft: '24px',
  },
});

interface Demo01Result {
  category?: string;
  priority?: string;
  reasoning?: string;
  usage?: { prompt: number; completion: number; total: number };
}

interface Demo02Result {
  answer?: string;
  confidence?: number;
  passages?: Array<{ content: string; score: number }>;
  isStreaming?: boolean;
  visualInsights?: string;
  usage?: { prompt: number; completion: number; total: number };
}

interface Demo03Result {
  answer?: string;
  toolCalls?: Array<{
    name: string;
    arguments: string;
    result: string;
  }>;
  conversationFlow?: Array<{
    role: string;
    content: string;
  }>;
  error?: string;
  hint?: string;
  usage?: { prompt: number; completion: number; total: number };
}

export default function App({ isDarkMode, onThemeToggle }: { isDarkMode: boolean; onThemeToggle: () => void }) {
  const styles = useStyles();
  const [selectedTab, setSelectedTab] = useState<'demo01' | 'demo02' | 'demo03' | 'demo06' | 'demo07' | 'demo09'>('demo01');
  const [streamingEnabled, setStreamingEnabled] = useState(false);
  const [expandedArchitecture, setExpandedArchitecture] = useState<string | null>(null);
  // Demo 01, 02, 03, 06, 07 state removed - managed by their hooks

  const [expandedSnippets, setExpandedSnippets] = useState<Set<string>>(new Set());

  // Update body class when dark mode changes
  useEffect(() => {
    if (isDarkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
  }, [isDarkMode]);

  const toggleArchitecture = (id: string) => {
    setExpandedArchitecture(expandedArchitecture === id ? null : id);
  };

  const toggleSnippet = (id: string) => {
    setExpandedSnippets(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  // Highlight code snippets when they expand
  useEffect(() => {
    Prism.highlightAll();
  }, [expandedSnippets]);

  const architectureDiagrams: Record<string, string> = {
    'demo01': '/diagrams/demo01_ai_triage.png',
    'demo02': '/diagrams/demo02_simple_rag.png',
    'demo03': '/diagrams/demo03_agent_tools.png',
    'demo06': '/diagrams/demo06_agentic_retrieval.png',
    'demo07': '/diagrams/demo07_multi_agent.png',
    'demo09': '/diagrams/demo09_hierarchical.png'
  };

  const handleTabChange = (tab: 'demo01' | 'demo02' | 'demo03' | 'demo06' | 'demo07' | 'demo09') => {
    setSelectedTab(tab);
    // All demo state is now managed by individual component hooks
    // No need to clear state here - each component manages its own state
  };

  // Demo 01, 02, 03, 06 handlers removed - now in their hooks

  // Demo 07 handler removed - managed by useDemo07 hook

  // Demo 02 image handlers removed - now in useDemo02 hook

  const fillQuestion = (demo: 'demo01' | 'demo02' | 'demo03' | 'demo06' | 'demo07' | 'demo09', text: string) => {
    // All demos now handle their own state via hooks
    // This function is passed to components that may need it for future extensibility
  };

  return (
    <div className={styles.container}>
            <div className={styles.header}>
        <img
          src={isDarkMode ? "/espc-dark.svg" : "/ESPC_logo_rgb_colour_navdock_2023.svg"}
          alt="ESPC 25"
          className={styles.logo}
        />
        <div className={styles.headerContent}>
          <div className={styles.headerTitle}>Smart Support Agents</div>
          <div className={styles.headerSubtitle}>Powered by Azure OpenAI & AI Search</div>
        </div>
        <Button
          appearance="subtle"
          icon={isDarkMode ? <WeatherSunny20Regular /> : <WeatherMoon20Regular />}
          onClick={onThemeToggle}
          className={styles.themeToggle}
          title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        />
      </div>

      <TabList selectedValue={selectedTab} onTabSelect={(_, data) => handleTabChange(data.value as any)}>
        <Tab icon={<Grid20Regular />} value="demo01">
          AI Triage
        </Tab>
        <Tab icon={<DocumentSearch20Regular />} value="demo02">
          Simple RAG
        </Tab>
        <Tab icon={<Wrench20Regular />} value="demo03">
          Agent Tools
        </Tab>
        <Tab icon={<Search20Regular />} value="demo06">
          Agentic Retrieval
        </Tab>
        <Tab icon={<BotSparkle20Regular />} value="demo07">
          Multi-Agent
        </Tab>
        <Tab icon={<Target20Regular />} value="demo09">
          Hierarchical
        </Tab>
      </TabList>

      {selectedTab === 'demo01' && (
        <>
          <Card className={styles.demoSection}>
            <Demo01Triage onFillExample={(text) => fillQuestion('demo01', text)} />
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
                  onClick={() => toggleArchitecture('demo01-how')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <BookInformation20Regular />
                    <Text className={styles.educationalCardHeader}>How It Works</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo01-how' && (
              <div style={{ padding: '16px' }}>
                <Text weight="semibold" block style={{ marginBottom: '8px' }}>Flow:</Text>
                <div className={styles.flowStep}>
                  <Text>Ticket Text</Text>
                  <ChevronRight20Regular />
                  <Text>System Prompt + GPT-5.1-chat</Text>
                  <ChevronRight20Regular />
                  <Text>JSON Classification</Text>
                </div>

                <Text weight="semibold" block style={{ marginTop: '16px', marginBottom: '8px' }}>Technology:</Text>
                <div className={styles.techItem}>
                  <Text>• Azure OpenAI Chat Completion API</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• GPT-5.1-chat reads ticket and classifies based on system prompt</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• No embeddings - pure text reasoning</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• System prompt defines categories (Access/Network/Billing/Software) and priorities</Text>
                </div>
              </div>
            )}
          </Card>

          <Card className={styles.educationalSection}>
            <CardHeader
              header={
                <Button
                  appearance="transparent"
                  onClick={() => toggleArchitecture('demo01-arch')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Flowchart20Regular />
                    <Text className={styles.educationalCardHeader}>Architecture Diagram</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo01-arch' && (
              <div style={{ padding: '16px', display: 'flex', justifyContent: 'center' }}>
                <img
                  src={architectureDiagrams['demo01']}
                  alt="Demo 01 Architecture"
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
                  onClick={() => toggleArchitecture('demo01-code')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Code20Regular />
                    <Text className={styles.educationalCardHeader}>Implementation Code</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo01-code' && (
              <div style={{ padding: '16px' }}>
                <Card style={{ marginBottom: '12px' }}>
                  <CardHeader
                    header={
                      <Button
                        appearance="transparent"
                        onClick={() => toggleSnippet('demo01-snippet1')}
                        style={{ width: '100%', justifyContent: 'flex-start' }}
                      >
                        <Text weight="semibold">Frontend: Ticket Submission</Text>
                      </Button>
                    }
                  />
                  {expandedSnippets.has('demo01-snippet1') && (
                    <div style={{ padding: '12px' }}>
                      <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                        Handles form submission, sends ticket text to the backend API, and updates UI with classification results.
                      </Text>
                      <pre style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '4px', overflow: 'auto' }}>
                        <code className="language-typescript">{`const handleDemo01Submit = async (e: React.FormEvent) => {
  e.preventDefault();
  setLoading01(true);
  const response = await fetch('/api/triage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticketText })
  });
  const data = await response.json();
  setResult01(data);
  setLoading01(false);
};`}</code>
                      </pre>
                    </div>
                  )}
                </Card>

                <Card style={{ marginBottom: '12px' }}>
                  <CardHeader
                    header={
                      <Button
                        appearance="transparent"
                        onClick={() => toggleSnippet('demo01-snippet2')}
                        style={{ width: '100%', justifyContent: 'flex-start' }}
                      >
                        <Text weight="semibold">Backend: AI Classification Logic</Text>
                      </Button>
                    }
                  />
                  {expandedSnippets.has('demo01-snippet2') && (
                    <div style={{ padding: '12px' }}>
                      <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                        Uses GPT-5.1-chat with a system prompt to classify support tickets into categories and priority levels, returning structured JSON.
                      </Text>
                      <pre style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '4px', overflow: 'auto' }}>
                        <code className="language-typescript">{`const response = await openai.chat.completions.create({
  model: "gpt-5-1-chat",
  messages: [
    {
      role: "system",
      content: \`You are a support ticket classification system.
Categories: Access, Network, Billing, Software, Other
Priorities: Low, Medium, High
Return JSON: {"category": "...", "priority": "...", "reasoning": "..."}\`
    },
    { role: "user", content: ticketText }
  ],
  response_format: { type: "json_object" }
});`}</code>
                      </pre>
                    </div>
                  )}
                </Card>
              </div>
            )}
          </Card>
        </>
      )}

      {selectedTab === 'demo02' && (
        <>
          <Card className={styles.demoSection}>
            <Demo02RagSearch onFillExample={(text) => fillQuestion('demo02', text)} />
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
                  onClick={() => toggleArchitecture('demo02-how')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <BookInformation20Regular />
                    <Text className={styles.educationalCardHeader}>How It Works</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo02-how' && (
              <div style={{ padding: '16px' }}>
                <Text weight="semibold" block style={{ marginBottom: '8px' }}>Flow:</Text>
                <div className={styles.flowStep}>
                  <Text>Question (+ optional Image)</Text>
                  <ChevronRight20Regular />
                  <Text>3072-dim Embedding</Text>
                  <ChevronRight20Regular />
                  <Text>Azure AI Search</Text>
                  <ChevronRight20Regular />
                  <Text>Top Passage</Text>
                  <ChevronRight20Regular />
                  <Text>GPT Answer</Text>
                </div>

                <Text weight="semibold" block style={{ marginTop: '16px', marginBottom: '8px' }}>Technology:</Text>
                <div className={styles.techItem}>
                  <Text>• GPT-4 Vision can analyze error screenshots, diagrams, or UI issues (multimodal mode)</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• text-embedding-3-large converts question to 3072-dimensional vector</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• Azure AI Search: Hybrid search (vector similarity + semantic ranking)</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• Top result scored (0-4 scale) → Confidence mapped to 0-1</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• GPT-5.1-chat generates natural language answer from best passage (with optional visual insights)</Text>
                </div>
              </div>
            )}
          </Card>

          <Card className={styles.educationalSection}>
            <CardHeader
              header={
                <Button
                  appearance="transparent"
                  onClick={() => toggleArchitecture('demo02-arch')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Flowchart20Regular />
                    <Text className={styles.educationalCardHeader}>Architecture Diagram</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo02-arch' && (
              <div style={{ padding: '16px', display: 'flex', justifyContent: 'center' }}>
                <img
                  src={architectureDiagrams['demo02']}
                  alt="Demo 02 Architecture"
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
                  onClick={() => toggleArchitecture('demo02-code')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Code20Regular />
                    <Text className={styles.educationalCardHeader}>Implementation Code</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo02-code' && (
              <div style={{ padding: '16px' }}>
                <Card style={{ marginBottom: '12px' }}>
                  <CardHeader
                    header={
                      <Button
                        appearance="transparent"
                        onClick={() => toggleSnippet('demo02-snippet1')}
                        style={{ width: '100%', justifyContent: 'flex-start' }}
                      >
                        <Text weight="semibold">Create Embedding from Query</Text>
                      </Button>
                    }
                  />
                  {expandedSnippets.has('demo02-snippet1') && (
                    <div style={{ padding: '12px' }}>
                      <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                        Converts the user's question into a 3072-dimensional vector representation using Azure OpenAI's text-embedding-3-large model for semantic search.
                      </Text>
                      <pre style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '4px', overflow: 'auto' }}>
                        <code className="language-typescript">{`const embeddingResponse = await openai.embeddings.create({
  model: "text-embedding-3-large",
  input: question,
  dimensions: 3072
});
const queryVector = embeddingResponse.data[0].embedding;`}</code>
                      </pre>
                    </div>
                  )}
                </Card>

                <Card style={{ marginBottom: '12px' }}>
                  <CardHeader
                    header={
                      <Button
                        appearance="transparent"
                        onClick={() => toggleSnippet('demo02-snippet2')}
                        style={{ width: '100%', justifyContent: 'flex-start' }}
                      >
                        <Text weight="semibold">Azure AI Search: Hybrid Query</Text>
                      </Button>
                    }
                  />
                  {expandedSnippets.has('demo02-snippet2') && (
                    <div style={{ padding: '12px' }}>
                      <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                        Performs hybrid search combining vector similarity with semantic ranking to find the top 5 most relevant knowledge base passages.
                      </Text>
                      <pre style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '4px', overflow: 'auto' }}>
                        <code className="language-typescript">{`const searchResults = await searchClient.search(question, {
  vectorQueries: [{
    kind: "vector",
    vector: queryVector,
    kNearestNeighborsCount: 50,
    fields: ["contentVector"]
  }],
  queryType: "semantic",
  semanticConfiguration: "default",
  top: 5
});`}</code>
                      </pre>
                    </div>
                  )}
                </Card>

                <Card style={{ marginBottom: '12px' }}>
                  <CardHeader
                    header={
                      <Button
                        appearance="transparent"
                        onClick={() => toggleSnippet('demo02-snippet3')}
                        style={{ width: '100%', justifyContent: 'flex-start' }}
                      >
                        <Text weight="semibold">Generate Answer from Top Result</Text>
                      </Button>
                    }
                  />
                  {expandedSnippets.has('demo02-snippet3') && (
                    <div style={{ padding: '12px' }}>
                      <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                        Uses GPT-5.1-chat to synthesize a natural language answer based on the retrieved passage context, with optional streaming support.
                      </Text>
                      <pre style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '4px', overflow: 'auto' }}>
                        <code className="language-typescript">{`const completion = await openai.chat.completions.create({
  model: "gpt-5-1-chat",
  messages: [
    {
      role: "system",
      content: "You are a helpful support assistant. Answer based on the context provided."
    },
    {
      role: "user",
      content: \`Context: \${topPassage}\\n\\nQuestion: \${question}\`
    }
  ],
  stream: streamingEnabled
});`}</code>
                      </pre>
                    </div>
                  )}
                </Card>
              </div>
            )}
          </Card>
        </>
      )}

      {selectedTab === 'demo03' && (
        <>
          <Card className={styles.demoSection}>
            <Demo03AgentTools onFillExample={(text) => fillQuestion('demo03', text)} />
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
                  onClick={() => toggleArchitecture('demo03-how')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <BookInformation20Regular />
                    <Text className={styles.educationalCardHeader}>How It Works</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo03-how' && (
              <div style={{ padding: '16px' }}>
                <Text weight="semibold" block style={{ marginBottom: '8px' }}>Flow:</Text>
                <div className={styles.flowStep}>
                  <Text>Question</Text>
                  <ChevronRight20Regular />
                  <Text>GPT decides tool</Text>
                  <ChevronRight20Regular />
                  <Text>Execute Function</Text>
                  <ChevronRight20Regular />
                  <Text>GPT final answer</Text>
                </div>

                <Text weight="semibold" block style={{ marginTop: '16px', marginBottom: '8px' }}>Technology:</Text>
                <div className={styles.techItem}>
                  <Text>• GPT-5.1-chat with Function Calling API</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• AI decides which Azure Function to call (GetOrderStatus/CreateTicket)</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• Azure Functions execute business logic and return real data</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• GPT synthesizes natural language response from function results</Text>
                </div>
              </div>
            )}
          </Card>

          <Card className={styles.educationalSection}>
            <CardHeader
              header={
                <Button
                  appearance="transparent"
                  onClick={() => toggleArchitecture('demo03-arch')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Flowchart20Regular />
                    <Text className={styles.educationalCardHeader}>Architecture Diagram</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo03-arch' && (
              <div style={{ padding: '16px', display: 'flex', justifyContent: 'center' }}>
                <img
                  src={architectureDiagrams['demo03']}
                  alt="Demo 03 Architecture"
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
                  onClick={() => toggleArchitecture('demo03-code')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Code20Regular />
                    <Text className={styles.educationalCardHeader}>Implementation Code</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo03-code' && (
              <div style={{ padding: '16px' }}>
                <Card style={{ marginBottom: '12px' }}>
                  <CardHeader
                    header={
                      <Button
                        appearance="transparent"
                        onClick={() => toggleSnippet('demo03-snippet1')}
                        style={{ width: '100%', justifyContent: 'flex-start' }}
                      >
                        <Text weight="semibold">Define Tools Schema</Text>
                      </Button>
                    }
                  />
                  {expandedSnippets.has('demo03-snippet1') && (
                    <div style={{ padding: '12px' }}>
                      <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                        Declares available functions with their parameters that the AI can call, enabling GPT to understand what tools it can use.
                      </Text>
                      <pre style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '4px', overflow: 'auto' }}>
                        <code className="language-typescript">{`const tools = [
  {
    type: "function",
    function: {
      name: "GetOrderStatus",
      description: "Retrieve order status by order ID",
      parameters: {
        type: "object",
        properties: {
          orderId: { type: "string", description: "Order ID" }
        },
        required: ["orderId"]
      }
    }
  }
];`}</code>
                      </pre>
                    </div>
                  )}
                </Card>

                <Card style={{ marginBottom: '12px' }}>
                  <CardHeader
                    header={
                      <Button
                        appearance="transparent"
                        onClick={() => toggleSnippet('demo03-snippet2')}
                        style={{ width: '100%', justifyContent: 'flex-start' }}
                      >
                        <Text weight="semibold">GPT Function Calling</Text>
                      </Button>
                    }
                  />
                  {expandedSnippets.has('demo03-snippet2') && (
                    <div style={{ padding: '12px' }}>
                      <Text size={200} style={{ display: 'block', marginBottom: '8px', color: tokens.colorNeutralForeground3 }}>
                        AI decides which tool to execute based on user intent, calls the function, and adds results back to the conversation for final response generation.
                      </Text>
                      <pre style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '4px', overflow: 'auto' }}>
                        <code className="language-typescript">{`const response = await openai.chat.completions.create({
  model: "gpt-5-1-chat",
  messages,
  tools,
  tool_choice: "auto"
});

if (response.choices[0].message.tool_calls) {
  // Execute the tool Azure Function called
  for (const toolCall of response.choices[0].message.tool_calls) {
    const functionResult = await executeTool(toolCall);
    messages.push({
      role: "tool",
      tool_call_id: toolCall.id,
      content: JSON.stringify(functionResult)
    });
  }
}`}</code>
                      </pre>
                    </div>
                  )}
                </Card>
              </div>
            )}
          </Card>
        </>
      )}

      {selectedTab === 'demo06' && (
        <Demo06AgenticRetrieval onFillExample={fillQuestion} />
      )}

      {selectedTab === 'demo07' && (
        <Demo07MultiAgent onFillExample={fillQuestion} />
      )}

      {selectedTab === 'demo09' && (
        <>
          <Card className={styles.demoSection}>
            <Demo09HierarchicalClassification />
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
                  onClick={() => toggleArchitecture('demo09-how')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <BookInformation20Regular />
                    <Text className={styles.educationalCardHeader}>How It Works</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo09-how' && (
              <div style={{ padding: '16px' }}>
                <Text weight="semibold" block style={{ marginBottom: '8px' }}>Three-Tier Hybrid Approach:</Text>
                <div className={styles.flowStep}>
                  <Text>1. Keyword Triage</Text>
                  <ChevronRight20Regular />
                  <Text>2. Vector Similarity</Text>
                  <ChevronRight20Regular />
                  <Text>3. LLM Validation</Text>
                </div>

                <Text weight="semibold" block style={{ marginTop: '16px', marginBottom: '8px' }}>Technology:</Text>
                <div className={styles.techItem}>
                  <Text>• <strong>Tier 1:</strong> Keyword matching (80% coverage, &lt;1ms, free)</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• <strong>Tier 2:</strong> Enriched embeddings (text-embedding-3-large) with cosine similarity</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• <strong>Tier 3:</strong> GPT-4o-mini validation with confidence boosting (1.5x EXCELLENT, 1.3x GOOD, 1.1x FAIR, 0.8x POOR)</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• 15 main categories, 125 subcategories with enriched user phrases</Text>
                </div>
                <div className={styles.techItem}>
                  <Text>• <strong>Results:</strong> 83.7% average confidence, 93% above 60% threshold</Text>
                </div>
              </div>
            )}
          </Card>

          <Card className={styles.educationalSection}>
            <CardHeader
              header={
                <Button
                  appearance="transparent"
                  onClick={() => toggleArchitecture('demo09-arch')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Flowchart20Regular />
                    <Text className={styles.educationalCardHeader}>Architecture</Text>
                  </div>
                </Button>
              }
            />
            {expandedArchitecture === 'demo09-arch' && (
              <div style={{ padding: '16px' }}>
                {architectureDiagrams['demo09'] && (
                  <img 
                    src={architectureDiagrams['demo09']} 
                    alt="Demo 09 Architecture" 
                    style={{ width: '100%', borderRadius: '8px', marginBottom: '16px' }}
                  />
                )}
                <Text block style={{ marginBottom: '8px' }}>
                  <strong>Enrichment Strategy:</strong> All 125 subcategories enriched with common user phrases
                </Text>
                <Text block style={{ marginBottom: '8px' }}>
                  Example: "Network: VPN. Common issues include: VPN, virtual private network, VPN disconnects, VPN keeps dropping, cannot connect VPN, VPN not working"
                </Text>
                <Text block>
                  <strong>Pre-computed Index:</strong> taxonomy_index.json (125 embeddings, 384,877 lines)
                </Text>
              </div>
            )}
          </Card>

          <Card className={styles.educationalSection}>
            <CardHeader
              header={
                <Button
                  appearance="transparent"
                  onClick={() => toggleSnippet('demo09-code')}
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '12px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Code20Regular />
                    <Text className={styles.educationalCardHeader}>Code Sample</Text>
                  </div>
                </Button>
              }
            />
            {expandedSnippets.has('demo09-code') && (
              <div style={{ padding: '16px' }}>
                <Text block style={{ marginBottom: '8px' }}>
                  <strong>Python Hierarchical Classifier (function_app.py):</strong>
                </Text>
                <pre className="language-python">
                  <code className="language-python">{`@app.route(route="hierarchical-classify", methods=["POST"], auth_level=func.AuthLevel.FUNCTION)
def hierarchical_classify(req: func.HttpRequest) -> func.HttpResponse:
    # Step 1: Parse request
    text = req.get_json().get('text')
    
    # Step 2: Vector similarity (base confidence 60-70%)
    classifier = HierarchicalClassifier()
    matches = classifier.classify(text, top_k=5)
    top_match = matches[0]
    base_confidence = top_match['confidence']
    
    # Step 3: LLM validation with GPT-4o-mini
    validation_prompt = f"""You are a ticket classification validator.
User's issue: "{text}"
Proposed: {top_match['mainCategory']} / {top_match['subCategory']}
Does this classification seem accurate? EXCELLENT/GOOD/FAIR/POOR"""
    
    validation = openai_client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": validation_prompt}],
        temperature=0,
        max_tokens=10
    )
    
    quality = validation.choices[0].message.content.strip().upper()
    
    # Step 4: Boost confidence based on validation
    if quality == "EXCELLENT":
        final_confidence = min(base_confidence * 1.5, 0.99)
    elif quality == "GOOD":
        final_confidence = min(base_confidence * 1.3, 0.95)
    elif quality == "FAIR":
        final_confidence = min(base_confidence * 1.1, 0.85)
    else:
        final_confidence = base_confidence * 0.8
    
    return func.HttpResponse(
        body=json.dumps({
            "mainCategory": top_match['mainCategory'],
            "subCategory": top_match['subCategory'],
            "confidence": final_confidence,
            "validationQuality": quality,
            "baseConfidence": base_confidence,
            "alternativeMatches": matches[1:]
        }),
        mimetype="application/json"
    )`}</code>
                </pre>
              </div>
            )}
          </Card>
        </>
      )}

      <div className={styles.footer}>
        Made with 💖 by <a href="https://m365princess.com" target="_blank" rel="noopener noreferrer" style={{color: 'inherit', textDecoration: 'underline'}}>Luise Freese</a>
      </div>
    </div>
  );
}

function formatMarkdown(text: string): string {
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
}
