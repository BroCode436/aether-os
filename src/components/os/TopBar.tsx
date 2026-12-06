import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { APPS } from '../../constants/apps';
import { useOS } from '../../context/OSContext';
import styles from './TopBar.module.css';

export const TopBar: React.FC = () => {
  const {
    isOnline,
    settings,
    windows,
    activeWindowId,
    openApp,
    closeWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    snapWindow,
    notifications,
    spotlightOpen,
    setSpotlightOpen,
    setLauncherOpen,
    notificationsOpen,
    setNotificationsOpen,
    controlCenterOpen,
    setControlCenterOpen,
    calendarOpen,
    setCalendarOpen,
    setAboutOpen,
    closeAllOverlays,
  } = useOS();

  const [now, setNow] = useState(() => new Date());
  const [openMenu, setOpenMenu] = useState<'os' | 'window' | null>(null);
  const menuAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: PointerEvent) => {
      if (menuAreaRef.current && !menuAreaRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [openMenu]);

  const activeWin = windows.find((w) => w.id === activeWindowId && !w.isMinimized) ?? null;
  const activeApp = activeWin ? APPS[activeWin.appId] : null;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const dateText = now.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const timeText = now.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: settings.showSeconds ? '2-digit' : undefined,
    hour12: !settings.clock24Hour,
  });

  return (
    <header className={styles.topbar} role="banner">
      <div className={styles.left} ref={menuAreaRef}>
        <button
          type="button"
          className={`${styles.brandBtn} ${openMenu === 'os' ? styles.active : ''}`}
          onClick={() => {
            closeAllOverlays();
            setOpenMenu((m) => (m === 'os' ? null : 'os'));
          }}
        >
          <span className={styles.logoDot} />
          <span>AetherOS</span>
        </button>

        {activeApp ? (
          <button
            type="button"
            className={`${styles.menuTrigger} ${styles.appName} ${
              openMenu === 'window' ? styles.active : ''
            }`}
            onClick={() => {
              closeAllOverlays();
              setOpenMenu((m) => (m === 'window' ? null : 'window'));
            }}
          >
            {activeApp.name}
          </button>
        ) : (
          <span className={`${styles.menuTrigger} ${styles.appName}`}>Desktop</span>
        )}

        <button
          type="button"
          className={styles.menuTrigger}
          onClick={() => {
            setOpenMenu(null);
            openApp('explorer');
          }}
        >
          Files
        </button>
        <button
          type="button"
          className={styles.menuTrigger}
          onClick={() => {
            setOpenMenu(null);
            openApp('browser');
          }}
        >
          Browser
        </button>
        <button
          type="button"
          className={styles.menuTrigger}
          onClick={() => {
            setOpenMenu(null);
            openApp('terminal');
          }}
        >
          Terminal
        </button>

        {openMenu === 'os' && (
          <div className={styles.dropdown} style={{ left: 10 }}>
            <button
              type="button"
              className={styles.dropItem}
              onClick={() => {
                setOpenMenu(null);
                setAboutOpen(true);
              }}
            >
              <span>About AetherOS</span>
            </button>
            <div className={styles.dropDivider} />
            <button
              type="button"
              className={styles.dropItem}
              onClick={() => {
                setOpenMenu(null);
                openApp('settings');
              }}
            >
              <span>System Settings...</span>
              <span className={styles.dropShortcut}>Alt+,</span>
            </button>
            <button
              type="button"
              className={styles.dropItem}
              onClick={() => {
                setOpenMenu(null);
                setSpotlightOpen(true);
              }}
            >
              <span>Global Search</span>
              <span className={styles.dropShortcut}>Ctrl+K</span>
            </button>
            <button
              type="button"
              className={styles.dropItem}
              onClick={() => {
                setOpenMenu(null);
                setLauncherOpen(true);
              }}
            >
              <span>Application Launcher</span>
              <span className={styles.dropShortcut}>Alt+L</span>
            </button>
          </div>
        )}

        {openMenu === 'window' && activeWin && activeApp && (
          <div className={styles.dropdown} style={{ left: 105 }}>
            {activeApp.allowMultiple && (
              <>
                <button
                  type="button"
                  className={styles.dropItem}
                  onClick={() => {
                    setOpenMenu(null);
                    openApp(activeApp.id);
                  }}
                >
                  <span>New {activeApp.name} Window</span>
                </button>
                <div className={styles.dropDivider} />
              </>
            )}
            <button
              type="button"
              className={styles.dropItem}
              onClick={() => {
                setOpenMenu(null);
                minimizeWindow(activeWin.id);
              }}
            >
              <span>Minimize</span>
              <span className={styles.dropShortcut}>Alt+M</span>
            </button>
            <button
              type="button"
              className={styles.dropItem}
              onClick={() => {
                setOpenMenu(null);
                toggleMaximizeWindow(activeWin.id);
              }}
            >
              <span>{activeWin.isMaximized ? 'Restore' : 'Maximize'}</span>
              <span className={styles.dropShortcut}>Alt+Enter</span>
            </button>
            <button
              type="button"
              className={styles.dropItem}
              onClick={() => {
                setOpenMenu(null);
                snapWindow(activeWin.id, 'left');
              }}
            >
              <span>Snap Left</span>
              <span className={styles.dropShortcut}>Alt+←</span>
            </button>
            <button
              type="button"
              className={styles.dropItem}
              onClick={() => {
                setOpenMenu(null);
                snapWindow(activeWin.id, 'right');
              }}
            >
              <span>Snap Right</span>
              <span className={styles.dropShortcut}>Alt+→</span>
            </button>
            <div className={styles.dropDivider} />
            <button
              type="button"
              className={styles.dropItem}
              onClick={() => {
                setOpenMenu(null);
                closeWindow(activeWin.id);
              }}
            >
              <span>Close Window</span>
              <span className={styles.dropShortcut}>Alt+W</span>
            </button>
          </div>
        )}
      </div>

      <div className={styles.right}>
        <button
          type="button"
          className={`${styles.iconBtn} ${spotlightOpen ? styles.active : ''}`}
          title="Global Search (Ctrl+K)"
          aria-label="Global Search"
          onClick={() => {
            setOpenMenu(null);
            setLauncherOpen(false);
            setNotificationsOpen(false);
            setControlCenterOpen(false);
            setCalendarOpen(false);
            setSpotlightOpen((v) => !v);
          }}
        >
          <Search size={13} />
          <span className={styles.searchHint}>Ctrl+K</span>
        </button>

        <button
          type="button"
          className={`${styles.iconBtn} ${controlCenterOpen ? styles.active : ''}`}
          title={isOnline ? 'Control Center · Connected' : 'Control Center · Offline'}
          aria-label="Control Center"
          onClick={() => {
            setOpenMenu(null);
            setSpotlightOpen(false);
            setLauncherOpen(false);
            setNotificationsOpen(false);
            setCalendarOpen(false);
            setControlCenterOpen((v) => !v);
          }}
        >
          {isOnline ? (
            <Wifi size={13.5} />
          ) : (
            <WifiOff size={13.5} color="var(--danger)" />
          )}
          {settings.isMuted || settings.volume === 0 ? (
            <VolumeX size={13.5} />
          ) : (
            <Volume2 size={13.5} />
          )}
          {settings.theme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
          <SlidersHorizontal size={13} />
        </button>

        <button
          type="button"
          className={`${styles.iconBtn} ${notificationsOpen ? styles.active : ''}`}
          title="Notification Center (Alt+N)"
          aria-label="Notification Center"
          onClick={() => {
            setOpenMenu(null);
            setSpotlightOpen(false);
            setLauncherOpen(false);
            setControlCenterOpen(false);
            setCalendarOpen(false);
            setNotificationsOpen((v) => !v);
          }}
        >
          <Bell size={13.5} />
          {unreadCount > 0 && <span className={styles.unreadBadge} />}
        </button>

        <button
          type="button"
          className={`${styles.clockBtn} ${calendarOpen ? styles.active : ''}`}
          title="Date & Calendar"
          onClick={() => {
            setOpenMenu(null);
            setSpotlightOpen(false);
            setLauncherOpen(false);
            setNotificationsOpen(false);
            setControlCenterOpen(false);
            setCalendarOpen((v) => !v);
          }}
        >
          <span>{dateText}</span>
          <span>{timeText}</span>
        </button>
      </div>
    </header>
  );
};
