import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { FluentProvider, webLightTheme, webDarkTheme } from '@fluentui/react-components';
import App from './App';
import './index.css';

function Root() {
  const [isDarkMode, setIsDarkMode] = useState(false);

  return (
    <React.StrictMode>
      <FluentProvider theme={isDarkMode ? webDarkTheme : webLightTheme}>
        <App isDarkMode={isDarkMode} onThemeToggle={() => setIsDarkMode(!isDarkMode)} />
      </FluentProvider>
    </React.StrictMode>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(<Root />);
