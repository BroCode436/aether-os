import React, { useEffect, useMemo, useRef, useState } from 'react';
import { WALLPAPERS } from '../../constants/wallpapers';
import { DOCK_BOTTOM_RESERVE, TOPBAR_HEIGHT, useOS } from '../../context/OSContext';
import { VfsNode } from '../../types/os';
import { VfsIcon } from './VfsIcon';
import styles from './Desktop.module.css';

export const Desktop: React.FC = () => {
  const {
    settings,
    updateSettings,
    vfsNodes,
    desktopLayout,
    moveDesktopIcon,
    tidyDesktopIcons,
    createFolder,
    createFile,
    renameNode,
    moveNode,
    deleteNode,
    openVfsNode,
    openApp,
    openContextMenu,
    closeAllOverlays,
    pushNotification,
  } = useOS();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [marquee, setMarquee] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  const renameInputRef = useRef<HTMLInputElement>(null);

  const desktopFolder = useMemo(
    () => vfsNodes.find((n) => n.path === '/home/user/Desktop'),
    [vfsNodes]
  );

  const desktopItems = useMemo(() => {
    if (!desktopFolder) return [];
    return vfsNodes
      .filter((n) => n.parentId === desktopFolder.id)
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [desktopFolder, vfsNodes]);

  // Compute position for every desktop icon (saved or auto-columned)
  const resolvedPositions = useMemo(() => {
    const MARGIN_X = 18;
    const MARGIN_Y = TOPBAR_HEIGHT + 18;
    const GRID_X = 96;
    const GRID_Y = 104;
    const maxRows = Math.max(
      1,
      Math.floor((window.innerHeight - DOCK_BOTTOM_RESERVE - MARGIN_Y - 20) / GRID_Y)
    );

    const map: Record<string, { x: number; y: number }> = {};
    let fallbackIndex = 0;

    for (const item of desktopItems) {
      const saved = desktopLayout[item.id];
      if (saved) {
        map[item.id] = saved;
      } else {
        const col = Math.floor(fallbackIndex / maxRows);
        const row = fallbackIndex % maxRows;
        map[item.id] = {
          x: MARGIN_X + col * GRID_X,
          y: MARGIN_Y + row * GRID_Y,
        };
        fallbackIndex += 1;
      }
    }
    return map;
  }, [desktopItems, desktopLayout]);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  // Keyboard shortcuts when desktop is focused (F2 rename, Delete trash)
  const handleDesktopKeyDown = (e: React.KeyboardEvent) => {
    if (renamingId) return;
    if (e.key === 'F2' && selectedIds.length === 1) {
      const node = desktopItems.find((i) => i.id === selectedIds[0]);
      if (node) {
        setRenamingId(node.id);
        setRenameText(node.name);
      }
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
      selectedIds.forEach((id) => deleteNode(id));
      setSelectedIds([]);
    } else if (e.key === 'Enter' && selectedIds.length === 1) {
      const node = desktopItems.find((i) => i.id === selectedIds[0]);
      if (node) openVfsNode(node);
    }
  };

  const commitRename = () => {
    if (!renamingId) return;
    const res = renameNode(renamingId, renameText);
    if (!res.ok && res.error) {
      pushNotification({ title: 'Rename Failed', message: res.error, type: 'warning' });
    }
    setRenamingId(null);
  };

  const handleIconPointerDown = (e: React.PointerEvent, node: VfsNode) => {
    if (e.button !== 0 || renamingId === node.id) return;
    e.stopPropagation();

    if (e.metaKey || e.ctrlKey) {
      setSelectedIds((prev) =>
        prev.includes(node.id) ? prev.filter((id) => id !== node.id) : [...prev, node.id]
      );
    } else if (!selectedIds.includes(node.id)) {
      setSelectedIds([node.id]);
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = resolvedPositions[node.id] ?? { x: 20, y: 50 };
    let moved = false;
    let currentDropFolderId: string | null = null;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      setDraggingId(node.id);

      const nextX = orig.x + dx;
      const nextY = orig.y + dy;
      moveDesktopIcon(node.id, nextX, nextY);

      // Detect if hovering over another desktop folder
      const hoveredFolder = desktopItems.find((candidate) => {
        if (candidate.id === node.id || candidate.type !== 'folder') return false;
        const pos = resolvedPositions[candidate.id];
        if (!pos) return false;
        return (
          ev.clientX >= pos.x &&
          ev.clientX <= pos.x + 84 &&
          ev.clientY >= pos.y &&
          ev.clientY <= pos.y + 92
        );
      });
      currentDropFolderId = hoveredFolder?.id ?? null;
      setDropTargetId(currentDropFolderId);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDraggingId(null);
      setDropTargetId(null);

      if (moved && currentDropFolderId) {
        const res = moveNode(node.id, currentDropFolderId);
        if (res.ok) {
          const target = desktopItems.find((d) => d.id === currentDropFolderId);
          pushNotification({
            title: 'Moved Item',
            message: `Moved "${node.name}" into ${target?.name ?? 'folder'}.`,
            appId: 'explorer',
            type: 'info',
          });
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleDesktopPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    closeAllOverlays();
    setSelectedIds([]);

    const startX = e.clientX;
    const startY = e.clientY;
    let active = false;

    const onMove = (ev: PointerEvent) => {
      if (!active && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
      active = true;
      const rect = { x1: startX, y1: startY, x2: ev.clientX, y2: ev.clientY };
      setMarquee(rect);

      const minX = Math.min(rect.x1, rect.x2);
      const maxX = Math.max(rect.x1, rect.x2);
      const minY = Math.min(rect.y1, rect.y2);
      const maxY = Math.max(rect.y1, rect.y2);

      const hits = desktopItems
        .filter((item) => {
          const p = resolvedPositions[item.id];
          if (!p) return false;
          return p.x + 84 >= minX && p.x <= maxX && p.y + 88 >= minY && p.y <= maxY;
        })
        .map((i) => i.id);

      setSelectedIds(hits);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setMarquee(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleDesktopContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!desktopFolder) return;

    openContextMenu(e.clientX, e.clientY, [
      {
        id: 'desk-new-folder',
        label: 'New Folder',
        action: () => {
          const created = createFolder(desktopFolder.id, 'New Folder');
          if (created) {
            moveDesktopIcon(created.id, e.clientX - 40, e.clientY - 40);
            setSelectedIds([created.id]);
            setRenamingId(created.id);
            setRenameText(created.name);
          }
        },
      },
      {
        id: 'desk-new-file',
        label: 'New Text File',
        action: () => {
          const created = createFile(desktopFolder.id, 'Untitled.txt', '');
          if (created) {
            moveDesktopIcon(created.id, e.clientX - 40, e.clientY - 40);
            setSelectedIds([created.id]);
            setRenamingId(created.id);
            setRenameText(created.name);
          }
        },
      },
      {
        id: 'desk-open-terminal',
        label: 'Open Terminal Here',
        dividerBefore: true,
        action: () => openApp('terminal', { initialCwd: '/home/user/Desktop' }),
      },
      {
        id: 'desk-open-files',
        label: 'Open Desktop in Files',
        action: () => openApp('explorer', { initialPath: '/home/user/Desktop' }),
      },
      {
        id: 'desk-tidy',
        label: 'Clean Up & Align Icons',
        dividerBefore: true,
        action: () => tidyDesktopIcons(),
      },
      {
        id: 'desk-snap-toggle',
        label: settings.snapIconsToGrid ? 'Disable Icon Grid Snap' : 'Enable Icon Grid Snap',
        action: () => updateSettings({ snapIconsToGrid: !settings.snapIconsToGrid }),
      },
      {
        id: 'desk-show-toggle',
        label: settings.showDesktopIcons ? 'Hide Desktop Icons' : 'Show Desktop Icons',
        action: () => updateSettings({ showDesktopIcons: !settings.showDesktopIcons }),
      },
      {
        id: 'desk-wallpaper',
        label: 'Change Wallpaper...',
        dividerBefore: true,
        action: () => openApp('settings', { section: 'wallpaper' }),
      },
      {
        id: 'desk-settings',
        label: 'Desktop Preferences...',
        action: () => openApp('settings', { section: 'desktop' }),
      },
    ]);
  };

  const handleIconContextMenu = (e: React.MouseEvent, node: VfsNode) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIds([node.id]);

    openContextMenu(e.clientX, e.clientY, [
      {
        id: 'icon-open',
        label: 'Open',
        shortcut: 'Enter',
        action: () => openVfsNode(node),
      },
      {
        id: 'icon-rename',
        label: 'Rename',
        shortcut: 'F2',
        action: () => {
          setRenamingId(node.id);
          setRenameText(node.name);
        },
      },
      {
        id: 'icon-delete',
        label: 'Move to Trash',
        shortcut: 'Del',
        danger: true,
        dividerBefore: true,
        action: () => deleteNode(node.id),
      },
    ]);
  };

  const activeWallpaper =
    WALLPAPERS.find((w) => w.id === settings.wallpaperId) ?? WALLPAPERS[0];

  const wallpaperStyle: React.CSSProperties =
    settings.wallpaperId === 'custom' && settings.customWallpaperUrl
      ? { backgroundImage: `url(${settings.customWallpaperUrl})` }
      : { background: activeWallpaper.background };

  return (
    <div
      className={styles.desktop}
      tabIndex={-1}
      onKeyDown={handleDesktopKeyDown}
      onPointerDown={handleDesktopPointerDown}
      onContextMenu={handleDesktopContextMenu}
    >
      <div className={styles.wallpaperLayer} style={wallpaperStyle}>
        {activeWallpaper.overlaySvg && settings.wallpaperId !== 'custom' && (
          <div
            className={styles.wallpaperOverlay}
            dangerouslySetInnerHTML={{ __html: activeWallpaper.overlaySvg }}
          />
        )}
        <div className={styles.grain} />
      </div>

      {settings.showDesktopIcons && (
        <div className={styles.iconsLayer}>
          {desktopItems.map((node) => {
            const pos = resolvedPositions[node.id] ?? { x: 18, y: 50 };
            const isSelected = selectedIds.includes(node.id);
            const isDragging = draggingId === node.id;
            const isDropTarget = dropTargetId === node.id;
            const isRenaming = renamingId === node.id;

            return (
              <div
                key={node.id}
                role="button"
                tabIndex={0}
                className={[
                  styles.desktopIcon,
                  isSelected ? styles.selected : '',
                  isDragging ? styles.dragging : '',
                  isDropTarget ? styles.dropTarget : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{ left: pos.x, top: pos.y }}
                onPointerDown={(e) => handleIconPointerDown(e, node)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (!isRenaming) openVfsNode(node);
                }}
                onContextMenu={(e) => handleIconContextMenu(e, node)}
              >
                <div className={styles.iconGlyph}>
                  <VfsIcon node={node} size={38} />
                </div>
                {isRenaming ? (
                  <input
                    ref={renameInputRef}
                    className={styles.renameInput}
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    onBlur={commitRename}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') commitRename();
                      if (e.key === 'Escape') setRenamingId(null);
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                  />
                ) : (
                  <span className={styles.iconLabel}>{node.name}</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {marquee && (
        <div
          className={styles.marquee}
          style={{
            left: Math.min(marquee.x1, marquee.x2),
            top: Math.min(marquee.y1, marquee.y2),
            width: Math.abs(marquee.x2 - marquee.x1),
            height: Math.abs(marquee.y2 - marquee.y1),
          }}
        />
      )}
    </div>
  );
};
