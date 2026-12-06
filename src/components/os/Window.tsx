import React, { useRef, useState } from 'react';
import { Maximize2, Minimize2, Minus, PanelLeft, PanelRight, X } from 'lucide-react';
import { APPS } from '../../constants/apps';
import {
  clampWindowBounds,
  getSnapBounds,
  TOPBAR_HEIGHT,
  useOS,
} from '../../context/OSContext';
import { SnapZone, WindowInstance } from '../../types/os';
import { AppIcon } from './AppIcon';
import styles from './Window.module.css';

interface WindowProps {
  win: WindowInstance;
  children: React.ReactNode;
}

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';

export const Window: React.FC<WindowProps> = ({ win, children }) => {
  const {
    activeWindowId,
    closingWindowIds,
    focusWindow,
    closeWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    updateWindowBounds,
    snapWindow,
    openContextMenu,
  } = useOS();

  const [isInteracting, setIsInteracting] = useState(false);
  const [previewSnap, setPreviewSnap] = useState<SnapZone>(null);
  const appDef = APPS[win.appId];
  const isFocused = activeWindowId === win.id;
  const isClosing = closingWindowIds.includes(win.id);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origBounds: typeof win.bounds;
    wasSnappedOrMax: boolean;
  } | null>(null);

  const handleTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.button !== 0) return;

    focusWindow(win.id);
    e.preventDefault();

    const wasSnappedOrMax = win.isMaximized || Boolean(win.snapZone);
    const restoreW = win.restoreBounds?.width ?? appDef.defaultSize.width;
    const restoreH = win.restoreBounds?.height ?? appDef.defaultSize.height;

    const startBounds = wasSnappedOrMax
      ? {
          x: Math.round(e.clientX - restoreW / 2),
          y: Math.max(TOPBAR_HEIGHT, e.clientY - 18),
          width: restoreW,
          height: restoreH,
        }
      : { ...win.bounds };

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origBounds: startBounds,
      wasSnappedOrMax,
    };

    setIsInteracting(true);
    let latestBounds = startBounds;
    let detectedSnap: SnapZone = null;

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;

      if (dragRef.current.wasSnappedOrMax && Math.hypot(dx, dy) < 5) {
        return;
      }

      latestBounds = clampWindowBounds(
        {
          ...dragRef.current.origBounds,
          x: dragRef.current.origBounds.x + dx,
          y: dragRef.current.origBounds.y + dy,
        },
        appDef.minSize
      );

      updateWindowBounds(win.id, latestBounds, null);

      // Edge snap detection
      if (ev.clientX <= 16) {
        detectedSnap = 'left';
      } else if (ev.clientX >= window.innerWidth - 16) {
        detectedSnap = 'right';
      } else if (ev.clientY <= TOPBAR_HEIGHT + 10) {
        detectedSnap = 'maximize';
      } else {
        detectedSnap = null;
      }
      setPreviewSnap(detectedSnap);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dragRef.current = null;
      setIsInteracting(false);
      setPreviewSnap(null);

      if (detectedSnap) {
        snapWindow(win.id, detectedSnap);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleResizePointerDown = (dir: ResizeDir) => (e: React.PointerEvent) => {
    if (win.isMaximized || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    focusWindow(win.id);
    setIsInteracting(true);

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...win.bounds };
    const minW = appDef.minSize.width;
    const minH = appDef.minSize.height;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      let { x, y, width, height } = orig;

      if (dir.includes('e')) {
        width = Math.max(minW, orig.width + dx);
      }
      if (dir.includes('s')) {
        height = Math.max(minH, orig.height + dy);
      }
      if (dir.includes('w')) {
        const nextW = Math.max(minW, orig.width - dx);
        x = orig.x + (orig.width - nextW);
        width = nextW;
      }
      if (dir.includes('n')) {
        const nextH = Math.max(minH, orig.height - dy);
        const rawY = orig.y + (orig.height - nextH);
        if (rawY >= TOPBAR_HEIGHT) {
          y = rawY;
          height = nextH;
        } else {
          y = TOPBAR_HEIGHT;
          height = orig.y + orig.height - TOPBAR_HEIGHT;
        }
      }

      updateWindowBounds(win.id, clampWindowBounds({ x, y, width, height }, appDef.minSize), null);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setIsInteracting(false);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleTitleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    focusWindow(win.id);
    openContextMenu(e.clientX, e.clientY, [
      {
        id: 'win-min',
        label: 'Minimize',
        shortcut: 'Alt+M',
        action: () => minimizeWindow(win.id),
      },
      {
        id: 'win-max',
        label: win.isMaximized ? 'Restore Size' : 'Maximize',
        shortcut: 'Alt+Enter',
        action: () => toggleMaximizeWindow(win.id),
      },
      {
        id: 'win-snap-l',
        label: 'Snap Left Half',
        shortcut: 'Alt+←',
        dividerBefore: true,
        action: () => snapWindow(win.id, 'left'),
      },
      {
        id: 'win-snap-r',
        label: 'Snap Right Half',
        shortcut: 'Alt+→',
        action: () => snapWindow(win.id, 'right'),
      },
      {
        id: 'win-close',
        label: 'Close Window',
        shortcut: 'Alt+W',
        danger: true,
        dividerBefore: true,
        action: () => closeWindow(win.id),
      },
    ]);
  };

  const previewBounds = previewSnap ? getSnapBounds(previewSnap) : null;

  return (
    <>
      {previewBounds && (
        <div
          className={styles.snapPreview}
          style={{
            left: previewBounds.x,
            top: previewBounds.y,
            width: previewBounds.width,
            height: previewBounds.height,
          }}
        />
      )}

      <section
        role="dialog"
        aria-label={win.title}
        className={[
          styles.window,
          isFocused ? styles.focused : '',
          isInteracting ? styles.interacting : '',
          win.isMaximized ? styles.maximized : '',
          win.isMinimized ? styles.minimized : '',
          isClosing ? styles.closing : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{
          left: win.bounds.x,
          top: win.bounds.y,
          width: win.bounds.width,
          height: win.bounds.height,
          zIndex: win.zIndex,
        }}
        onPointerDown={() => {
          if (!isFocused) focusWindow(win.id);
        }}
      >
        <div
          className={styles.titlebar}
          onPointerDown={handleTitlePointerDown}
          onDoubleClick={() => toggleMaximizeWindow(win.id)}
          onContextMenu={handleTitleContextMenu}
        >
          <div className={styles.controls}>
            <button
              type="button"
              className={`${styles.controlBtn} ${styles.closeBtn}`}
              aria-label={`Close ${win.title}`}
              title="Close (Alt+W)"
              onClick={(e) => {
                e.stopPropagation();
                closeWindow(win.id);
              }}
            >
              <X size={8} strokeWidth={3} />
            </button>
            <button
              type="button"
              className={`${styles.controlBtn} ${styles.minBtn}`}
              aria-label={`Minimize ${win.title}`}
              title="Minimize (Alt+M)"
              onClick={(e) => {
                e.stopPropagation();
                minimizeWindow(win.id);
              }}
            >
              <Minus size={8} strokeWidth={3} />
            </button>
            <button
              type="button"
              className={`${styles.controlBtn} ${styles.maxBtn}`}
              aria-label={win.isMaximized ? `Restore ${win.title}` : `Maximize ${win.title}`}
              title={win.isMaximized ? 'Restore (Alt+Enter)' : 'Maximize (Alt+Enter)'}
              onClick={(e) => {
                e.stopPropagation();
                toggleMaximizeWindow(win.id);
              }}
            >
              {win.isMaximized ? (
                <Minimize2 size={7} strokeWidth={3} />
              ) : (
                <Maximize2 size={7} strokeWidth={3} />
              )}
            </button>
          </div>

          <div className={styles.titleCenter}>
            <AppIcon appId={win.appId} size={15} />
            <span className={styles.titleText}>{win.title}</span>
          </div>

          <div className={styles.titleActions}>
            <button
              type="button"
              className={styles.snapBtn}
              title="Snap Left (Alt+←)"
              aria-label="Snap Left"
              onClick={(e) => {
                e.stopPropagation();
                snapWindow(win.id, 'left');
              }}
            >
              <PanelLeft size={13} />
            </button>
            <button
              type="button"
              className={styles.snapBtn}
              title="Snap Right (Alt+→)"
              aria-label="Snap Right"
              onClick={(e) => {
                e.stopPropagation();
                snapWindow(win.id, 'right');
              }}
            >
              <PanelRight size={13} />
            </button>
          </div>
        </div>

        <div className={styles.content}>{children}</div>

        {!win.isMaximized && (
          <>
            {(['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'] as ResizeDir[]).map((dir) => (
              <div
                key={dir}
                className={`${styles.resizeHandle} ${styles[dir]}`}
                onPointerDown={handleResizePointerDown(dir)}
              />
            ))}
          </>
        )}
      </section>
    </>
  );
};
