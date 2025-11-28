// Shared UI component: Token Usage Display

import { Text } from '@fluentui/react-components';
import { makeStyles } from '@fluentui/react-components';
import type { TokenUsage } from '../../types';

const useStyles = makeStyles({
  tokenUsageBox: {
    marginTop: '16px',
    padding: '12px',
    backgroundColor: 'var(--colorNeutralBackground1)',
    borderRadius: '8px',
    border: '1px solid var(--colorNeutralStroke2)',
  },
});

interface TokenUsageDisplayProps {
  usage: TokenUsage;
  modelName?: string;
}

export function TokenUsageDisplay({ usage, modelName = 'gpt-5-1-chat' }: TokenUsageDisplayProps) {
  const styles = useStyles();

  // Cost calculation (GPT-4o mini pricing)
  const inputCostPer1M = 2.50;
  const outputCostPer1M = 10.00;
  const usdToEur = 0.92;

  const inputCostUSD = (usage.prompt / 1_000_000) * inputCostPer1M;
  const outputCostUSD = (usage.completion / 1_000_000) * outputCostPer1M;
  const totalCostUSD = inputCostUSD + outputCostUSD;
  const totalCostEUR = totalCostUSD * usdToEur;

  return (
    <div className={styles.tokenUsageBox}>
      <Text weight="semibold" size={300}>Token Usage & Cost</Text>
      <div style={{ display: 'flex', gap: '24px', marginTop: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <Text size={200}>
            <span style={{ fontWeight: 600 }}>Prompt:</span> {usage.prompt.toLocaleString()}
          </Text>
          <Text size={200}>
            <span style={{ fontWeight: 600 }}>Completion:</span> {usage.completion.toLocaleString()}
          </Text>
          <Text size={200}>
            <span style={{ fontWeight: 600 }}>Total:</span> {usage.total.toLocaleString()}
          </Text>
        </div>
        <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
          <Text size={200} style={{ display: 'block' }}>
            <span style={{ fontWeight: 600 }}>Cost:</span> ${totalCostUSD.toFixed(6)} ({totalCostEUR.toFixed(6)} €)
          </Text>
          <Text size={100} style={{ color: 'var(--colorNeutralForeground3)', display: 'block', marginTop: '2px' }}>
            {modelName}
          </Text>
        </div>
      </div>
    </div>
  );
}
