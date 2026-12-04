import React from 'react';
import ReactDOM from 'react-dom/client';
import { useSettings } from '../hooks/useSettings';
import { SettingsModal } from '../components/SettingsModal';
import '../index.css';

const OptionsPage: React.FC = () => {
  const { settings, updateSettings, updateAISettings, error } = useSettings();

  return (
    <main className="h-dvh bg-[var(--app-bg)] sm:p-4">
      <SettingsModal
        isOpen={true}
        variant="page"
        onClose={() => { void chrome.tabs.getCurrent().then(tab => { if (tab?.id) return chrome.tabs.remove(tab.id); }); }}
        settings={settings}
        error={error}
        onUpdateSettings={updateSettings}
        onUpdateAISettings={updateAISettings}
      />
    </main>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <OptionsPage />
  </React.StrictMode>
);
