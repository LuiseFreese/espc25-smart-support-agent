import React, { useEffect, useRef } from 'react';
import Prism from 'prismjs';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-json';
import { tokens, makeStyles, shorthands } from '@fluentui/react-components';

const useStyles = makeStyles({
  codeBlock: {
    backgroundColor: tokens.colorNeutralBackground3,
    ...shorthands.padding('12px'),
    ...shorthands.borderRadius('4px'),
    ...shorthands.overflow('auto'),
    ...shorthands.border('1px', 'solid', tokens.colorNeutralStroke2),
    fontFamily: 'Consolas, Monaco, "Courier New", monospace',
    fontSize: '13px',
    lineHeight: '1.5',
    '& code': {
      fontFamily: 'inherit',
      backgroundColor: 'transparent',
    },
    // Base text color
    '& code[class*="language-"], & pre[class*="language-"]': {
      color: tokens.colorNeutralForeground1,
    },
    // Comments - muted
    '& .token.comment, & .token.prolog, & .token.doctype, & .token.cdata': {
      color: tokens.colorNeutralForeground3,
      fontStyle: 'italic',
    },
    // Punctuation - normal text
    '& .token.punctuation': {
      color: tokens.colorNeutralForeground2,
    },
    // Keywords (const, await, async, return) - vibrant blue
    '& .token.keyword': {
      color: tokens.colorPaletteBlueForeground2,
      fontWeight: '600',
    },
    // Strings - bright green
    '& .token.string, & .token.char, & .token.attr-value': {
      color: tokens.colorPaletteGreenForeground2,
    },
    // Numbers - purple
    '& .token.number, & .token.boolean': {
      color: tokens.colorPalettePurpleForeground2,
    },
    // Functions and class names - yellow/gold
    '& .token.function, & .token.class-name': {
      color: tokens.colorPaletteGoldForeground2,
      fontWeight: '600',
    },
    // Properties and tags - pink/magenta
    '& .token.property, & .token.tag, & .token.constant, & .token.symbol': {
      color: tokens.colorPaletteMagentaForeground2,
    },
    // Operators - cyan
    '& .token.operator, & .token.entity, & .token.url': {
      color: tokens.colorPaletteTealForeground2,
    },
    // Variables - light blue
    '& .token.variable': {
      color: tokens.colorPaletteBlueForeground2,
    },
    // Selectors and attributes - green
    '& .token.selector, & .token.attr-name, & .token.builtin, & .token.inserted': {
      color: tokens.colorPaletteGreenForeground1,
    },
    // Regex and important - orange
    '& .token.regex, & .token.important': {
      color: tokens.colorPaletteDarkOrangeForeground2,
    },
    // Deleted - red
    '& .token.deleted': {
      color: tokens.colorPaletteRedForeground2,
    },
    '& .token.important, & .token.bold': {
      fontWeight: 'bold',
    },
    '& .token.italic': {
      fontStyle: 'italic',
    },
  },
});

interface CodeBlockProps {
  code: string;
  language: 'typescript' | 'javascript' | 'python' | 'json';
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ code, language }) => {
  const styles = useStyles();
  const codeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (codeRef.current) {
      Prism.highlightElement(codeRef.current);
    }
  }, [code, language]);

  return (
    <pre className={styles.codeBlock}>
      <code ref={codeRef} className={`language-${language}`}>
        {code}
      </code>
    </pre>
  );
};
