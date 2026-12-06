import React from 'react';
import { ActivityMonitor } from './apps/ActivityMonitor/ActivityMonitor';
import { Browser } from './apps/Browser/Browser';
import { Calculator } from './apps/Calculator/Calculator';
import { FileExplorer } from './apps/FileExplorer/FileExplorer';
import { MusicPlayer } from './apps/MusicPlayer/MusicPlayer';
import { Settings } from './apps/Settings/Settings';
import { Terminal } from './apps/Terminal/Terminal';
import { TextEditor } from './apps/TextEditor/TextEditor';
import { AboutModal } from './components/os/AboutModal';
import { AppLauncher } from './components/os/AppLauncher';
import { CalendarPopover } from './components/os/CalendarPopover';
import { ContextMenu } from './components/os/ContextMenu';
import { ControlCenter } from './components/os/ControlCenter';
import { Desktop } from './components/os/Desktop';
import { Dock } from './components/os/Dock';
import { NotificationCenter } from './components/os/NotificationCenter';
import { SpotlightSearch } from './components/os/SpotlightSearch';
import { TopBar } from './components/os/TopBar';
import { Window } from './components/os/Window';
import { OSProvider, useOS } from './context/OSContext';
import { WindowInstance } from './types/os';

function renderAppContent(win: WindowInstance): React.ReactNode {
  switch (win.appId) {
    case 'explorer':
      return <FileExplorer win={win} />;
    case 'browser':
      return <Browser win={win} />;
    case 'terminal':
      return <Terminal win={win} />;
    case 'editor':
      return <TextEditor win={win} />;
    case 'music':
      return <MusicPlayer win={win} />;
    case 'calculator':
      return <Calculator win={win} />;
    case 'monitor':
      return <ActivityMonitor win={win} />;
    case 'settings':
      return <Settings win={win} />;
  }
}

const OSShell: React.FC = () => {
  const { isBooted, windows } = useOS();

  if (!isBooted) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: '#07090f',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          color: '#e2e8f0',
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: '50%',
            background: 'conic-gradient(from 210deg, #4f8cff, #a78bfa, #06b6d4, #4f8cff)',
            animation: 'spin 1.6s linear infinite',
          }}
        />
        <span style={{ fontSize: 13, letterSpacing: '0.04em', opacity: 0.75 }}>
          Starting AetherOS...
        </span>
      </div>
    );
  }

  return (
    <>
      <Desktop />
      <TopBar />

      <main aria-label="Open Application Windows">
        {windows.map((win) => (
          <Window key={win.id} win={win}>
            {renderAppContent(win)}
          </Window>
        ))}
      </main>

      <Dock />
      <SpotlightSearch />
      <AppLauncher />
      <ControlCenter />
      <NotificationCenter />
      <CalendarPopover />
      <AboutModal />
      <ContextMenu />
    </>
  );
};

export function App() {
  return (
    <OSProvider>
      <OSShell />
    </OSProvider>
  );
}

export default App;
