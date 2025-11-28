// Utility functions for formatting

export function formatMarkdown(text: string): string {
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
