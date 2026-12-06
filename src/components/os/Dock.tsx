import React from 'react';
import { LayoutGrid } from 'lucide-react';
import { APPS, APP_LIST } from '../../constants/apps';
import { useOS } from '../../context/OSContext';
import { AppId } from '../../types/os';
import { AppIcon } from './AppIcon';
import styles from './Dock.module.css';

export const Dock: React.FC = () => {
  const {
    settings,
    windows,
    activeWindowId,
    pinnedApps,
    openApp,
    focusWindow,
    minimizeWindow,
    closeWindow,
    togglePinApp,
    launcherOpen,
    setLauncherOpen,
    closeAllOverlays,
    openContextMenu,
  } = useOS();

  const iconSize =
    settings.dockSize === 'compact' ? 36 : settings.dockSize === 'large' ? 48 : 42;

  // Pinned apps + any open unpinned apps
  const openAppIds = Array.from(new Set(windows.map((w) => w.appId)));
  const dockAppIds: AppId[] = [
    ...pinnedApps,
    ...openAppIds.filter((id) => !pinnedApps.includes(id)),
  ].filter((id) => Boolean(APPS[id]));

  const handleDockClick = (appId: AppId) => {
    const appWindows = windows
      .filter((w) => w.appId === appId)
      .sort((a, b) => b.zIndex - a.zIndex);

    if (appWindows.length === 0) {
      openApp(appId);
      return;
    }

    const topWin = appWindows[0];
    if (topWin.isMinimized) {
      focusWindow(topWin.id);
      return;
    }

    if (topWin.id === activeWindowId && appWindows.length === 1) {
      minimizeWindow(topWin.id);
      return;
    }

    if (topWin.id === activeWindowId && appWindows.length > 1) {
      // Focus next window of same app
      const next = appWindows[1];
      focusWindow(next.id);
      return;
    }

    focusWindow(topWin.id);
  };

  const handleDockContextMenu = (e: React.MouseEvent, appId: AppId) => {
    e.preventDefault();
    e.stopPropagation();
    const app = APPS[appId];
    const appWindows = windows.filter((w) => w.appId === appId);
    const isPinned = pinnedApps.includes(appId);

    const items = [
      {
        id: 'dock-open',
        label: appWindows.length > 0 && app.allowMultiple ? `New ${app.name} Window` : `Open ${app.name}`,
        action: () => openApp(appId),
      },
      ...(appWindows.some((w) => w.isMinimized)
        ? [
            {
              id: 'dock-restore',
              label: 'Restore Minimized',
              action: () => {
                const minWin = appWindows.find((w) => w.isMinimized);
                if (minWin) focusWindow(minWin.id);
              },
            },
          ]
        : []),
      {
        id: 'dock-pin',
        label: isPinned ? 'Unpin from Dock' : 'Pin to Dock',
        dividerBefore: true,
        action: () => togglePinApp(appId),
      },
      ...(appWindows.length > 0
        ? [
            {
              id: 'dock-close-all',
              label: appWindows.length > 1 ? `Close All (${appWindows.length})` : 'Quit',
              danger: true,
              dividerBefore: true,
              action: () => appWindows.forEach((w) => closeWindow(w.id)),
            },
          ]
        : []),
    ];

    openContextMenu(e.clientX, e.clientY, items);
  };

  return (
    <div className={styles.dockWrapper}>
      <nav
        aria-label="Application Dock"
        className={[
          styles.dock,
          styles[settings.dockSize],
          settings.dockMagnification ? styles.magnify : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <button
          type="button"
          className={styles.itemBtn}
          aria-label="Application Launcher"
          onClick={() => {
            const next = !launcherOpen;
            closeAllOverlays();
            setLauncherOpen(next);
          }}
        >
          <span className={styles.tooltip}>Applications (Alt+L)</span>
          <div className={styles.launcherBtn}>
            <LayoutGrid size={Math.round(iconSize * 0.48)} strokeWidth={1.8} />
          </div>
        </button>

        <div className={styles.divider} />

        {dockAppIds.map((appId) => {
          const app = APPS[appId] ?? APP_LIST[0];
          const appWindows = windows.filter((w) => w.appId === appId);
          const isRunning = appWindows.length > 0;
          const isFocused = appWindows.some((w) => w.id === activeWindowId && !w.isMinimized);
          const allMinimized = isRunning && appWindows.every((w) => w.isMinimized);

          return (
            <button
              key={appId}
              type="button"
              className={styles.itemBtn}
              aria-label={app.name}
              onClick={() => handleDockClick(appId)}
              onContextMenu={(e) => handleDockContextMenu(e, appId)}
            >
              <span className={styles.tooltip}>
                {app.name}
                {appWindows.length > 1 ? ` (${appWindows.length})` : ''}
              </span>
              <AppIcon appId={appId} size={iconSize} />
              {isRunning && (
                <div className={styles.indicatorRow}>
                  <span
                    className={[
                      styles.dot,
                      isFocused ? styles.focused : '',
                      allMinimized ? styles.minimized : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  />
                </div>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
