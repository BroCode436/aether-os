import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { APPS } from '../constants/apps';
import {
  clearAllStorage,
  kvGet,
  kvSet,
  vfsDeleteMany,
  vfsGetAll,
  vfsPutMany,
} from '../services/db';
import {
  collectSubtreeIds,
  createInitialVfs,
  isAudioFileName,
  isImageFileName,
  joinPath,
  makeId,
  normalizePath,
  recomputeSubtreePaths,
  uniqueChildName,
} from '../services/vfs';
import {
  AppId,
  ContextMenuItem,
  ContextMenuState,
  OsNotification,
  SnapZone,
  SystemSettings,
  VfsNode,
  WindowBounds,
  WindowInstance,
} from '../types/os';

export const TOPBAR_HEIGHT = 32;
export const DOCK_BOTTOM_RESERVE = 78;

const DEFAULT_SETTINGS: SystemSettings = {
  theme: 'dark',
  accentColor: '#4f8cff',
  wallpaperId: 'obsidian-aurora',
  volume: 75,
  isMuted: false,
  showDesktopIcons: true,
  snapIconsToGrid: true,
  dockSize: 'medium',
  dockMagnification: true,
  reduceMotion: false,
  glassOpacity: 'balanced',
  clock24Hour: false,
  showSeconds: false,
  doNotDisturb: false,
  wifiEnabled: true,
};

const DEFAULT_PINNED_APPS: AppId[] = [
  'explorer',
  'browser',
  'terminal',
  'editor',
  'music',
  'calculator',
  'monitor',
  'settings',
];

export function clampWindowBounds(
  bounds: WindowBounds,
  minSize: { width: number; height: number } = { width: 320, height: 240 }
): WindowBounds {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  const maxW = Math.max(280, vw - 16);
  const maxH = Math.max(220, vh - TOPBAR_HEIGHT - 16);
  const width = Math.min(Math.max(bounds.width, Math.min(minSize.width, maxW)), maxW);
  const height = Math.min(Math.max(bounds.height, Math.min(minSize.height, maxH)), maxH);

  // Keep titlebar reachable inside viewport
  const minVisibleX = Math.min(120, width * 0.4);
  const x = Math.max(-(width - minVisibleX), Math.min(bounds.x, vw - minVisibleX));
  const y = Math.max(TOPBAR_HEIGHT, Math.min(bounds.y, vh - 56));

  return { x, y, width, height };
}

export function getSnapBounds(zone: Exclude<SnapZone, null>): WindowBounds {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const usableHeight = vh - TOPBAR_HEIGHT - DOCK_BOTTOM_RESERVE;
  const pad = 8;

  if (zone === 'maximize') {
    return {
      x: 0,
      y: TOPBAR_HEIGHT,
      width: vw,
      height: vh - TOPBAR_HEIGHT - DOCK_BOTTOM_RESERVE + 4,
    };
  }
  if (zone === 'left') {
    return {
      x: pad,
      y: TOPBAR_HEIGHT + pad,
      width: Math.floor(vw / 2 - pad * 1.5),
      height: usableHeight - pad * 2,
    };
  }
  return {
    x: Math.ceil(vw / 2 + pad * 0.5),
    y: TOPBAR_HEIGHT + pad,
    width: Math.floor(vw / 2 - pad * 1.5),
    height: usableHeight - pad * 2,
  };
}

interface OSContextValue {
  isBooted: boolean;
  isOnline: boolean;
  browserOnline: boolean;
  settings: SystemSettings;
  updateSettings: (patch: Partial<SystemSettings>) => void;

  // Windows
  windows: WindowInstance[];
  closingWindowIds: string[];
  activeWindowId: string | null;
  openApp: (appId: AppId, launchData?: Record<string, unknown>) => string;
  closeWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  toggleMaximizeWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  updateWindowBounds: (id: string, bounds: WindowBounds, snapZone?: SnapZone) => void;
  snapWindow: (id: string, zone: Exclude<SnapZone, null>) => void;
  cycleWindows: () => void;

  // Dock
  pinnedApps: AppId[];
  togglePinApp: (appId: AppId) => void;

  // VFS
  vfsNodes: VfsNode[];
  getNodeById: (id: string) => VfsNode | undefined;
  getNodeByPath: (path: string, cwd?: string) => VfsNode | undefined;
  getChildren: (parentId: string) => VfsNode[];
  createFile: (
    parentId: string,
    desiredName: string,
    content?: string,
    meta?: VfsNode['meta'],
    binaryData?: ArrayBuffer
  ) => VfsNode | null;
  createFolder: (parentId: string, desiredName: string) => VfsNode | null;
  renameNode: (id: string, newName: string) => { ok: boolean; error?: string };
  moveNode: (id: string, targetParentId: string) => { ok: boolean; error?: string };
  copyNode: (id: string, targetParentId: string) => VfsNode | null;
  writeFileContent: (id: string, content: string) => void;
  deleteNode: (id: string, permanent?: boolean) => void;
  restoreNode: (id: string) => void;
  emptyTrash: () => void;
  openVfsNode: (node: VfsNode) => void;

  // Desktop icons
  desktopLayout: Record<string, { x: number; y: number }>;
  moveDesktopIcon: (nodeId: string, x: number, y: number) => void;
  tidyDesktopIcons: () => void;

  // Notifications
  notifications: OsNotification[];
  toasts: OsNotification[];
  pushNotification: (
    input: Omit<OsNotification, 'id' | 'timestamp' | 'read'>
  ) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;
  clearNotifications: () => void;

  // System overlays & menus
  spotlightOpen: boolean;
  setSpotlightOpen: React.Dispatch<React.SetStateAction<boolean>>;
  launcherOpen: boolean;
  setLauncherOpen: React.Dispatch<React.SetStateAction<boolean>>;
  notificationsOpen: boolean;
  setNotificationsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  controlCenterOpen: boolean;
  setControlCenterOpen: React.Dispatch<React.SetStateAction<boolean>>;
  calendarOpen: boolean;
  setCalendarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  aboutOpen: boolean;
  setAboutOpen: React.Dispatch<React.SetStateAction<boolean>>;
  closeAllOverlays: () => void;

  contextMenu: ContextMenuState | null;
  openContextMenu: (x: number, y: number, items: ContextMenuItem[]) => void;
  closeContextMenu: () => void;

  // Reset
  resetOS: () => Promise<void>;
}

const OSContext = createContext<OSContextValue | null>(null);

export const OSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isBooted, setIsBooted] = useState(false);
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [windows, setWindows] = useState<WindowInstance[]>([]);
  const [closingWindowIds, setClosingWindowIds] = useState<string[]>([]);
  const [activeWindowId, setActiveWindowId] = useState<string | null>(null);
  const [pinnedApps, setPinnedApps] = useState<AppId[]>(DEFAULT_PINNED_APPS);
  const [vfsNodes, setVfsNodes] = useState<VfsNode[]>([]);
  const [desktopLayout, setDesktopLayout] = useState<Record<string, { x: number; y: number }>>({});
  const [notifications, setNotifications] = useState<OsNotification[]>([]);
  const [toasts, setToasts] = useState<OsNotification[]>([]);

  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [controlCenterOpen, setControlCenterOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const zCounterRef = useRef(10);
  const vfsNodesRef = useRef<VfsNode[]>(vfsNodes);
  vfsNodesRef.current = vfsNodes;

  // Boot & hydrate from IndexedDB
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const [
          savedSettings,
          savedWindows,
          savedActiveId,
          savedPinned,
          savedDockVer,
          savedLayout,
          savedNotifications,
          existingVfs,
        ] = await Promise.all([
          kvGet<SystemSettings>('settings'),
          kvGet<WindowInstance[]>('windows'),
          kvGet<string | null>('activeWindowId'),
          kvGet<AppId[]>('pinnedApps'),
          kvGet<number>('dockVersion'),
          kvGet<Record<string, { x: number; y: number }>>('desktopLayout'),
          kvGet<OsNotification[]>('notifications'),
          vfsGetAll<VfsNode>(),
        ]);

        if (cancelled) return;

        if (savedSettings) {
          setSettings({ ...DEFAULT_SETTINGS, ...savedSettings });
        }

        if (existingVfs && existingVfs.length > 0) {
          setVfsNodes(existingVfs);
        } else {
          const seeded = createInitialVfs();
          await vfsPutMany(seeded);
          if (!cancelled) setVfsNodes(seeded);
        }

        if (savedPinned && savedPinned.length > 0) {
          if ((savedDockVer ?? 1) < 2) {
            const merged = [...savedPinned];
            if (!merged.includes('browser')) merged.splice(1, 0, 'browser');
            if (!merged.includes('monitor')) merged.splice(merged.length - 1, 0, 'monitor');
            setPinnedApps(merged);
            kvSet('dockVersion', 2).catch(console.error);
          } else {
            setPinnedApps(savedPinned);
          }
        } else {
          kvSet('dockVersion', 2).catch(console.error);
        }

        if (savedLayout) {
          setDesktopLayout(savedLayout);
        }

        if (savedNotifications) {
          setNotifications(savedNotifications);
        }

        if (savedWindows && savedWindows.length > 0) {
          const clamped = savedWindows.map((w) => {
            const appDef = APPS[w.appId];
            return {
              ...w,
              bounds: w.isMaximized
                ? getSnapBounds('maximize')
                : clampWindowBounds(w.bounds, appDef?.minSize),
            };
          });
          const maxZ = clamped.reduce((m, w) => Math.max(m, w.zIndex), 10);
          zCounterRef.current = maxZ + 1;
          setWindows(clamped);
          setActiveWindowId(savedActiveId ?? clamped[clamped.length - 1]?.id ?? null);
        } else {
          // Open a welcoming Files or Text Editor window? Keep desktop clean or open Welcome.md on very first boot!
          const welcomeWin: WindowInstance = {
            id: `win-${Date.now()}`,
            appId: 'editor',
            title: 'Text Editor — Welcome.md',
            bounds: clampWindowBounds({
              x: Math.max(40, Math.round((window.innerWidth - 760) / 2)),
              y: Math.max(TOPBAR_HEIGHT + 24, Math.round((window.innerHeight - 520) / 2) - 10),
              width: 760,
              height: 500,
            }),
            isMinimized: false,
            isMaximized: false,
            snapZone: null,
            zIndex: 11,
            launchData: { filePath: '/home/user/Desktop/Welcome.md' },
            createdAt: Date.now(),
          };
          zCounterRef.current = 12;
          setWindows([welcomeWin]);
          setActiveWindowId(welcomeWin.id);
        }
      } catch (err) {
        console.error('Boot failed, falling back to clean memory state:', err);
        setVfsNodes(createInitialVfs());
      } finally {
        if (!cancelled) setIsBooted(true);
      }
    }

    boot();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync theme, accent color, glass, reduce-motion to documentElement
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    root.setAttribute('data-glass', settings.glassOpacity);
    root.setAttribute('data-reduce-motion', String(settings.reduceMotion));
    root.style.setProperty('--accent', settings.accentColor);
  }, [settings.theme, settings.accentColor, settings.glassOpacity, settings.reduceMotion]);

  // Persist state slices once booted
  useEffect(() => {
    if (!isBooted) return;
    kvSet('settings', settings).catch(console.error);
  }, [isBooted, settings]);

  useEffect(() => {
    if (!isBooted) return;
    const t = window.setTimeout(() => {
      kvSet('windows', windows).catch(console.error);
      kvSet('activeWindowId', activeWindowId).catch(console.error);
    }, 220);
    return () => window.clearTimeout(t);
  }, [isBooted, windows, activeWindowId]);

  useEffect(() => {
    if (!isBooted) return;
    kvSet('pinnedApps', pinnedApps).catch(console.error);
  }, [isBooted, pinnedApps]);

  useEffect(() => {
    if (!isBooted) return;
    const t = window.setTimeout(() => {
      kvSet('desktopLayout', desktopLayout).catch(console.error);
    }, 220);
    return () => window.clearTimeout(t);
  }, [isBooted, desktopLayout]);

  useEffect(() => {
    if (!isBooted) return;
    kvSet('notifications', notifications).catch(console.error);
  }, [isBooted, notifications]);

  // Keep windows reachable when browser viewport resizes
  useEffect(() => {
    const handleResize = () => {
      setWindows((prev) =>
        prev.map((w) => {
          const minSize = APPS[w.appId]?.minSize;
          if (w.isMaximized) {
            return { ...w, bounds: getSnapBounds('maximize') };
          }
          if (w.snapZone === 'left' || w.snapZone === 'right') {
            return { ...w, bounds: getSnapBounds(w.snapZone) };
          }
          return { ...w, bounds: clampWindowBounds(w.bounds, minSize) };
        })
      );
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const updateSettings = useCallback((patch: Partial<SystemSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const closeAllOverlays = useCallback(() => {
    setSpotlightOpen(false);
    setLauncherOpen(false);
    setNotificationsOpen(false);
    setControlCenterOpen(false);
    setCalendarOpen(false);
    setContextMenu(null);
  }, []);

  const openContextMenu = useCallback((x: number, y: number, items: ContextMenuItem[]) => {
    setSpotlightOpen(false);
    setControlCenterOpen(false);
    setCalendarOpen(false);
    setContextMenu({ x, y, items });
  }, []);

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  // Notifications
  const pushNotification = useCallback(
    (input: Omit<OsNotification, 'id' | 'timestamp' | 'read'>) => {
      const note: OsNotification = {
        ...input,
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        read: false,
      };
      setNotifications((prev) => [note, ...prev].slice(0, 40));

      if (!settings.doNotDisturb) {
        setToasts((prev) => [...prev, note].slice(-3));
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== note.id));
        }, 4200);
      }
    },
    [settings.doNotDisturb]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    setToasts([]);
  }, []);

  // Window Management
  const focusWindow = useCallback((id: string) => {
    zCounterRef.current += 1;
    const nextZ = zCounterRef.current;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, zIndex: nextZ, isMinimized: false } : w))
    );
    setActiveWindowId(id);
  }, []);

  const openApp = useCallback(
    (appId: AppId, launchData?: Record<string, unknown>): string => {
      const app = APPS[appId];
      closeAllOverlays();

      let targetId = '';
      setWindows((prev) => {
        if (!app.allowMultiple) {
          const existing = prev.find((w) => w.appId === appId);
          if (existing) {
            targetId = existing.id;
            zCounterRef.current += 1;
            const nextZ = zCounterRef.current;
            return prev.map((w) =>
              w.id === existing.id
                ? {
                    ...w,
                    isMinimized: false,
                    zIndex: nextZ,
                    launchData: launchData ? { ...w.launchData, ...launchData, _nonce: Date.now() } : w.launchData,
                  }
                : w
            );
          }
        }

        // If editor/explorer opens a specific file or path on an existing single-tab?
        // For editor: if an editor window is open and launchData.filePath is set, reuse the focused/latest editor window so it opens in a new tab!
        if (appId === 'editor' && launchData?.filePath) {
          const existingEditor = [...prev]
            .filter((w) => w.appId === 'editor')
            .sort((a, b) => b.zIndex - a.zIndex)[0];
          if (existingEditor) {
            targetId = existingEditor.id;
            zCounterRef.current += 1;
            const nextZ = zCounterRef.current;
            return prev.map((w) =>
              w.id === existingEditor.id
                ? {
                    ...w,
                    isMinimized: false,
                    zIndex: nextZ,
                    launchData: { ...launchData, _nonce: Date.now() },
                  }
                : w
            );
          }
        }

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const offset = (prev.length % 6) * 26;
        const rawX = Math.round((vw - app.defaultSize.width) / 2) + offset - 30;
        const rawY =
          Math.round((vh - TOPBAR_HEIGHT - DOCK_BOTTOM_RESERVE - app.defaultSize.height) / 2) +
          TOPBAR_HEIGHT +
          offset -
          20;

        const id = `win-${appId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        targetId = id;
        zCounterRef.current += 1;

        const newWin: WindowInstance = {
          id,
          appId,
          title: app.name,
          bounds: clampWindowBounds(
            {
              x: rawX,
              y: rawY,
              width: app.defaultSize.width,
              height: app.defaultSize.height,
            },
            app.minSize
          ),
          isMinimized: false,
          isMaximized: false,
          snapZone: null,
          zIndex: zCounterRef.current,
          launchData: launchData ? { ...launchData, _nonce: Date.now() } : undefined,
          createdAt: Date.now(),
        };

        return [...prev, newWin];
      });

      setActiveWindowId(targetId);
      return targetId;
    },
    [closeAllOverlays]
  );

  const closeWindow = useCallback(
    (id: string) => {
      if (settings.reduceMotion) {
        setWindows((prev) => {
          const next = prev.filter((w) => w.id !== id);
          if (activeWindowId === id) {
            const top = [...next].filter((w) => !w.isMinimized).sort((a, b) => b.zIndex - a.zIndex)[0];
            setActiveWindowId(top?.id ?? null);
          }
          return next;
        });
        return;
      }

      setClosingWindowIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      window.setTimeout(() => {
        setClosingWindowIds((prev) => prev.filter((cid) => cid !== id));
        setWindows((prev) => {
          const next = prev.filter((w) => w.id !== id);
          const top = [...next].filter((w) => !w.isMinimized).sort((a, b) => b.zIndex - a.zIndex)[0];
          setActiveWindowId((curr) => (curr === id ? top?.id ?? null : curr));
          return next;
        });
      }, 150);
    },
    [activeWindowId, settings.reduceMotion]
  );

  const minimizeWindow = useCallback((id: string) => {
    setWindows((prev) => {
      const next = prev.map((w) => (w.id === id ? { ...w, isMinimized: true } : w));
      const top = [...next].filter((w) => !w.isMinimized).sort((a, b) => b.zIndex - a.zIndex)[0];
      setActiveWindowId((curr) => (curr === id ? top?.id ?? null : curr));
      return next;
    });
  }, []);

  const toggleMaximizeWindow = useCallback((id: string) => {
    zCounterRef.current += 1;
    const nextZ = zCounterRef.current;
    setWindows((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w;
        if (w.isMaximized) {
          const restored = w.restoreBounds ?? clampWindowBounds(w.bounds, APPS[w.appId].minSize);
          return {
            ...w,
            isMaximized: false,
            snapZone: null,
            bounds: clampWindowBounds(restored, APPS[w.appId].minSize),
            restoreBounds: undefined,
            zIndex: nextZ,
          };
        }
        return {
          ...w,
          isMaximized: true,
          snapZone: 'maximize',
          restoreBounds: w.snapZone ? w.restoreBounds ?? w.bounds : w.bounds,
          bounds: getSnapBounds('maximize'),
          zIndex: nextZ,
        };
      })
    );
    setActiveWindowId(id);
  }, []);

  const updateWindowBounds = useCallback(
    (id: string, bounds: WindowBounds, snapZone: SnapZone = null) => {
      setWindows((prev) =>
        prev.map((w) => {
          if (w.id !== id) return w;
          return {
            ...w,
            bounds: clampWindowBounds(bounds, APPS[w.appId]?.minSize),
            isMaximized: snapZone === 'maximize',
            snapZone,
          };
        })
      );
    },
    []
  );

  const snapWindow = useCallback((id: string, zone: Exclude<SnapZone, null>) => {
    zCounterRef.current += 1;
    const nextZ = zCounterRef.current;
    setWindows((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w;
        return {
          ...w,
          restoreBounds: w.snapZone ? w.restoreBounds ?? w.bounds : w.bounds,
          bounds: getSnapBounds(zone),
          isMaximized: zone === 'maximize',
          snapZone: zone,
          isMinimized: false,
          zIndex: nextZ,
        };
      })
    );
    setActiveWindowId(id);
  }, []);

  const cycleWindows = useCallback(() => {
    setWindows((prev) => {
      const visible = [...prev].sort((a, b) => b.zIndex - a.zIndex);
      if (visible.length === 0) return prev;
      const currentIdx = visible.findIndex((w) => w.id === activeWindowId);
      const nextWin = visible[(currentIdx + 1) % visible.length];
      zCounterRef.current += 1;
      const nextZ = zCounterRef.current;
      setActiveWindowId(nextWin.id);
      return prev.map((w) =>
        w.id === nextWin.id ? { ...w, isMinimized: false, zIndex: nextZ } : w
      );
    });
  }, [activeWindowId]);

  const togglePinApp = useCallback((appId: AppId) => {
    setPinnedApps((prev) =>
      prev.includes(appId) ? prev.filter((id) => id !== appId) : [...prev, appId]
    );
  }, []);

  // VFS Operations
  const getNodeById = useCallback(
    (id: string) => vfsNodes.find((n) => n.id === id),
    [vfsNodes]
  );

  const getNodeByPath = useCallback(
    (inputPath: string, cwd = '/home/user') => {
      const norm = normalizePath(inputPath, cwd);
      return vfsNodes.find((n) => n.path === norm);
    },
    [vfsNodes]
  );

  const getChildren = useCallback(
    (parentId: string) =>
      vfsNodes
        .filter((n) => n.parentId === parentId)
        .sort((a, b) => {
          if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
          return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        }),
    [vfsNodes]
  );

  const createFile = useCallback(
    (
      parentId: string,
      desiredName: string,
      content = '',
      meta?: VfsNode['meta'],
      binaryData?: ArrayBuffer
    ): VfsNode | null => {
      const current = vfsNodesRef.current;
      const parent = current.find((n) => n.id === parentId && n.type === 'folder');
      if (!parent) return null;

      const siblings = current.filter((n) => n.parentId === parentId);
      const safeName = uniqueChildName(siblings, desiredName.trim() || 'Untitled.txt', 'file');
      const now = Date.now();
      const newNode: VfsNode = {
        id: makeId(),
        name: safeName,
        type: 'file',
        parentId,
        path: joinPath(parent.path, safeName),
        createdAt: now,
        updatedAt: now,
        content: binaryData ? undefined : content,
        binaryData,
        meta,
        size: binaryData ? binaryData.byteLength : new Blob([content]).size,
      };

      setVfsNodes((prev) => [...prev, newNode]);
      vfsPutMany([newNode]).catch(console.error);
      return newNode;
    },
    []
  );

  const createFolder = useCallback((parentId: string, desiredName: string): VfsNode | null => {
    const current = vfsNodesRef.current;
    const parent = current.find((n) => n.id === parentId && n.type === 'folder');
    if (!parent) return null;

    const siblings = current.filter((n) => n.parentId === parentId);
    const safeName = uniqueChildName(siblings, desiredName.trim() || 'New Folder', 'folder');
    const now = Date.now();
    const newNode: VfsNode = {
      id: makeId(),
      name: safeName,
      type: 'folder',
      parentId,
      path: joinPath(parent.path, safeName),
      createdAt: now,
      updatedAt: now,
      size: 0,
    };

    setVfsNodes((prev) => [...prev, newNode]);
    vfsPutMany([newNode]).catch(console.error);
    return newNode;
  }, []);

  const renameNode = useCallback((id: string, rawName: string): { ok: boolean; error?: string } => {
    const trimmed = rawName.trim();
    if (!trimmed || trimmed.includes('/')) {
      return { ok: false, error: 'Invalid name. Slashes and empty names are not allowed.' };
    }

    const current = vfsNodesRef.current;
    const target = current.find((n) => n.id === id);
    if (!target || !target.parentId) {
      return { ok: false, error: 'Cannot rename system root.' };
    }

    const parent = current.find((n) => n.id === target.parentId);
    if (!parent) return { ok: false, error: 'Parent folder not found.' };

    const duplicate = current.some(
      (n) => n.parentId === target.parentId && n.id !== id && n.name === trimmed
    );
    if (duplicate) {
      return { ok: false, error: `An item named "${trimmed}" already exists here.` };
    }

    const newPath = joinPath(parent.path, trimmed);
    const updated = recomputeSubtreePaths(
      current.map((n) => (n.id === id ? { ...n, name: trimmed, updatedAt: Date.now() } : n)),
      id,
      newPath
    );

    const changedIds = new Set(collectSubtreeIds(current, id));
    const changedNodes = updated.filter((n) => changedIds.has(n.id));
    setVfsNodes(updated);
    vfsPutMany(changedNodes).catch(console.error);
    return { ok: true };
  }, []);

  const moveNode = useCallback(
    (id: string, targetParentId: string): { ok: boolean; error?: string } => {
      const current = vfsNodesRef.current;
      const target = current.find((n) => n.id === id);
      const destParent = current.find((n) => n.id === targetParentId && n.type === 'folder');
      if (!target || !destParent) return { ok: false, error: 'Destination folder not found.' };
      if (target.id === destParent.id) return { ok: false, error: 'Cannot move into itself.' };

      const subtreeIds = collectSubtreeIds(current, id);
      if (subtreeIds.includes(targetParentId)) {
        return { ok: false, error: 'Cannot move a folder into its own subfolder.' };
      }
      if (target.parentId === targetParentId) return { ok: true };

      const siblings = current.filter((n) => n.parentId === targetParentId);
      const uniqueName = uniqueChildName(siblings, target.name, target.type);
      const newPath = joinPath(destParent.path, uniqueName);

      const updated = recomputeSubtreePaths(
        current.map((n) =>
          n.id === id
            ? { ...n, parentId: targetParentId, name: uniqueName, updatedAt: Date.now() }
            : n
        ),
        id,
        newPath
      );

      const changedSet = new Set(subtreeIds);
      setVfsNodes(updated);
      vfsPutMany(updated.filter((n) => changedSet.has(n.id))).catch(console.error);
      return { ok: true };
    },
    []
  );

  const copyNode = useCallback((id: string, targetParentId: string): VfsNode | null => {
    const current = vfsNodesRef.current;
    const source = current.find((n) => n.id === id);
    const destParent = current.find((n) => n.id === targetParentId && n.type === 'folder');
    if (!source || !destParent) return null;

    const clones: VfsNode[] = [];
    const cloneRecursive = (src: VfsNode, newParentId: string, parentPath: string, desiredName: string): VfsNode => {
      const siblings = [...current, ...clones].filter((n) => n.parentId === newParentId);
      const safeName = uniqueChildName(siblings, desiredName, src.type);
      const now = Date.now();
      const cloned: VfsNode = {
        ...src,
        id: makeId(),
        name: safeName,
        parentId: newParentId,
        path: joinPath(parentPath, safeName),
        createdAt: now,
        updatedAt: now,
      };
      clones.push(cloned);

      if (src.type === 'folder') {
        const children = current.filter((n) => n.parentId === src.id);
        for (const child of children) {
          cloneRecursive(child, cloned.id, cloned.path, child.name);
        }
      }
      return cloned;
    };

    const rootName = source.parentId === targetParentId ? `${source.name} copy` : source.name;
    const rootClone = cloneRecursive(source, targetParentId, destParent.path, rootName);

    setVfsNodes((prev) => [...prev, ...clones]);
    vfsPutMany(clones).catch(console.error);
    return rootClone;
  }, []);

  const writeFileContent = useCallback((id: string, content: string) => {
    const now = Date.now();
    const size = new Blob([content]).size;
    setVfsNodes((prev) => {
      const updated = prev.map((n) =>
        n.id === id ? { ...n, content, updatedAt: now, size } : n
      );
      const changed = updated.find((n) => n.id === id);
      if (changed) vfsPutMany([changed]).catch(console.error);
      return updated;
    });
  }, []);

  const deleteNode = useCallback((id: string, permanent = false) => {
    const current = vfsNodesRef.current;
    const target = current.find((n) => n.id === id);
    if (!target || target.parentId === null || target.id === 'trash') return;

    const protectedIds = new Set(['root', 'home', 'user', 'desktop', 'documents', 'music', 'pictures', 'downloads', 'trash']);
    if (protectedIds.has(id)) return;

    const inTrash = target.path.startsWith('/Trash/');
    if (permanent || inTrash) {
      const idsToDelete = collectSubtreeIds(current, id);
      const idSet = new Set(idsToDelete);
      setVfsNodes((prev) => prev.filter((n) => !idSet.has(n.id)));
      vfsDeleteMany(idsToDelete).catch(console.error);
      return;
    }

    // Move to /Trash preserving original parent for restore
    const trash = current.find((n) => n.id === 'trash' || n.path === '/Trash');
    if (!trash) return;

    const trashSiblings = current.filter((n) => n.parentId === trash.id);
    const safeName = uniqueChildName(trashSiblings, target.name, target.type);
    const newPath = joinPath(trash.path, safeName);
    const subtreeIds = new Set(collectSubtreeIds(current, id));

    const updated = recomputeSubtreePaths(
      current.map((n) =>
        n.id === id
          ? {
              ...n,
              parentId: trash.id,
              name: safeName,
              meta: {
                ...n.meta,
                originalParentId: target.parentId,
                originalPath: target.path,
              },
              updatedAt: Date.now(),
            }
          : n
      ),
      id,
      newPath
    );

    setVfsNodes(updated);
    vfsPutMany(updated.filter((n) => subtreeIds.has(n.id))).catch(console.error);
  }, []);

  const restoreNode = useCallback((id: string) => {
    const current = vfsNodesRef.current;
    const target = current.find((n) => n.id === id);
    if (!target || !target.path.startsWith('/Trash/')) return;

    const fallbackHome = current.find((n) => n.path === '/home/user') ?? current.find((n) => n.path === '/');
    const desiredParent =
      current.find((n) => n.id === target.meta?.originalParentId && n.type === 'folder') ??
      fallbackHome;
    if (!desiredParent) return;

    const siblings = current.filter((n) => n.parentId === desiredParent.id);
    const safeName = uniqueChildName(siblings, target.name, target.type);
    const newPath = joinPath(desiredParent.path, safeName);
    const subtreeIds = new Set(collectSubtreeIds(current, id));

    const updated = recomputeSubtreePaths(
      current.map((n) =>
        n.id === id
          ? {
              ...n,
              parentId: desiredParent.id,
              name: safeName,
              updatedAt: Date.now(),
            }
          : n
      ),
      id,
      newPath
    );

    setVfsNodes(updated);
    vfsPutMany(updated.filter((n) => subtreeIds.has(n.id))).catch(console.error);
  }, []);

  const emptyTrash = useCallback(() => {
    const current = vfsNodesRef.current;
    const trash = current.find((n) => n.id === 'trash' || n.path === '/Trash');
    if (!trash) return;

    const trashChildren = current.filter((n) => n.parentId === trash.id);
    const idsToDelete: string[] = [];
    for (const child of trashChildren) {
      idsToDelete.push(...collectSubtreeIds(current, child.id));
    }
    if (idsToDelete.length === 0) return;

    const idSet = new Set(idsToDelete);
    setVfsNodes((prev) => prev.filter((n) => !idSet.has(n.id)));
    vfsDeleteMany(idsToDelete).catch(console.error);
  }, []);

  const openVfsNode = useCallback(
    (node: VfsNode) => {
      if (node.type === 'folder') {
        openApp('explorer', { initialPath: node.path });
        return;
      }
      if (node.meta?.targetAppId) {
        openApp(node.meta.targetAppId);
        return;
      }
      if (isAudioFileName(node.name)) {
        openApp('music', { trackId: node.id });
        return;
      }
      if (isImageFileName(node.name) && node.name.endsWith('.svg')) {
        openApp('editor', { filePath: node.path });
        return;
      }
      openApp('editor', { filePath: node.path });
    },
    [openApp]
  );

  // Desktop Icon Positioning
  const moveDesktopIcon = useCallback(
    (nodeId: string, x: number, y: number) => {
      const GRID_X = 96;
      const GRID_Y = 104;
      const MARGIN_X = 18;
      const MARGIN_Y = TOPBAR_HEIGHT + 18;
      const maxX = Math.max(MARGIN_X, window.innerWidth - 104);
      const maxY = Math.max(MARGIN_Y, window.innerHeight - DOCK_BOTTOM_RESERVE - 96);

      let nextX = Math.max(MARGIN_X, Math.min(x, maxX));
      let nextY = Math.max(MARGIN_Y, Math.min(y, maxY));

      if (settings.snapIconsToGrid) {
        nextX = Math.round((nextX - MARGIN_X) / GRID_X) * GRID_X + MARGIN_X;
        nextY = Math.round((nextY - MARGIN_Y) / GRID_Y) * GRID_Y + MARGIN_Y;
        nextX = Math.max(MARGIN_X, Math.min(nextX, maxX));
        nextY = Math.max(MARGIN_Y, Math.min(nextY, maxY));
      }

      setDesktopLayout((prev) => ({
        ...prev,
        [nodeId]: { x: nextX, y: nextY },
      }));
    },
    [settings.snapIconsToGrid]
  );

  const tidyDesktopIcons = useCallback(() => {
    const desktopFolder = vfsNodesRef.current.find((n) => n.path === '/home/user/Desktop');
    if (!desktopFolder) return;

    const items = vfsNodesRef.current
      .filter((n) => n.parentId === desktopFolder.id)
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    const MARGIN_X = 18;
    const MARGIN_Y = TOPBAR_HEIGHT + 18;
    const GRID_X = 96;
    const GRID_Y = 104;
    const maxRows = Math.max(1, Math.floor((window.innerHeight - DOCK_BOTTOM_RESERVE - MARGIN_Y - 20) / GRID_Y));

    const nextLayout: Record<string, { x: number; y: number }> = {};
    items.forEach((item, idx) => {
      const col = Math.floor(idx / maxRows);
      const row = idx % maxRows;
      nextLayout[item.id] = {
        x: MARGIN_X + col * GRID_X,
        y: MARGIN_Y + row * GRID_Y,
      };
    });

    setDesktopLayout(nextLayout);
  }, []);

  const resetOS = useCallback(async () => {
    await clearAllStorage();
    const seeded = createInitialVfs();
    await vfsPutMany(seeded);
    setSettings(DEFAULT_SETTINGS);
    setPinnedApps(DEFAULT_PINNED_APPS);
    setDesktopLayout({});
    setNotifications([]);
    setToasts([]);
    setVfsNodes(seeded);
    setWindows([]);
    setActiveWindowId(null);
    closeAllOverlays();
    pushNotification({
      title: 'System Reset',
      message: 'AetherOS has been restored to factory defaults.',
      appId: 'settings',
      type: 'info',
    });
  }, [closeAllOverlays, pushNotification]);

  // Global OS Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrMeta = e.ctrlKey || e.metaKey;

      // Spotlight Search: Ctrl+K or Alt+Space
      if ((isCtrlOrMeta && e.key.toLowerCase() === 'k') || (e.altKey && e.code === 'Space')) {
        e.preventDefault();
        setLauncherOpen(false);
        setNotificationsOpen(false);
        setControlCenterOpen(false);
        setCalendarOpen(false);
        setSpotlightOpen((prev) => !prev);
        return;
      }

      // App Launcher: Alt+L
      if (e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setSpotlightOpen(false);
        setNotificationsOpen(false);
        setControlCenterOpen(false);
        setLauncherOpen((prev) => !prev);
        return;
      }

      // Notification Center: Alt+N
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setSpotlightOpen(false);
        setLauncherOpen(false);
        setControlCenterOpen(false);
        setNotificationsOpen((prev) => !prev);
        return;
      }

      // Quick Launchers: Alt+E (Files), Alt+B (Browser), Alt+T (Terminal), Alt+, (Settings)
      if (e.altKey && !e.shiftKey && !e.ctrlKey) {
        const lower = e.key.toLowerCase();
        if (lower === 'e') {
          e.preventDefault();
          openApp('explorer');
          return;
        }
        if (lower === 'b') {
          e.preventDefault();
          openApp('browser');
          return;
        }
        if (lower === 't') {
          e.preventDefault();
          openApp('terminal');
          return;
        }
        if (e.key === ',') {
          e.preventDefault();
          openApp('settings');
          return;
        }
      }

      // Window management shortcuts for active window
      if (activeWindowId && e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === 'w') {
          e.preventDefault();
          closeWindow(activeWindowId);
          return;
        }
        if (lower === 'm') {
          e.preventDefault();
          minimizeWindow(activeWindowId);
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          toggleMaximizeWindow(activeWindowId);
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          snapWindow(activeWindowId, 'left');
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          snapWindow(activeWindowId, 'right');
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          snapWindow(activeWindowId, 'maximize');
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          cycleWindows();
          return;
        }
      }

      if (e.key === 'Escape') {
        closeAllOverlays();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeWindowId,
    closeAllOverlays,
    closeWindow,
    cycleWindows,
    minimizeWindow,
    openApp,
    snapWindow,
    toggleMaximizeWindow,
  ]);

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const isOnline = browserOnline && settings.wifiEnabled;

  const value = useMemo<OSContextValue>(
    () => ({
      isBooted,
      isOnline,
      browserOnline,
      settings,
      updateSettings,
      windows,
      closingWindowIds,
      activeWindowId,
      openApp,
      closeWindow,
      minimizeWindow,
      toggleMaximizeWindow,
      focusWindow,
      updateWindowBounds,
      snapWindow,
      cycleWindows,
      pinnedApps,
      togglePinApp,
      vfsNodes,
      getNodeById,
      getNodeByPath,
      getChildren,
      createFile,
      createFolder,
      renameNode,
      moveNode,
      copyNode,
      writeFileContent,
      deleteNode,
      restoreNode,
      emptyTrash,
      openVfsNode,
      desktopLayout,
      moveDesktopIcon,
      tidyDesktopIcons,
      notifications,
      toasts,
      pushNotification,
      markAllNotificationsRead,
      dismissNotification,
      clearNotifications,
      spotlightOpen,
      setSpotlightOpen,
      launcherOpen,
      setLauncherOpen,
      notificationsOpen,
      setNotificationsOpen,
      controlCenterOpen,
      setControlCenterOpen,
      calendarOpen,
      setCalendarOpen,
      aboutOpen,
      setAboutOpen,
      closeAllOverlays,
      contextMenu,
      openContextMenu,
      closeContextMenu,
      resetOS,
    }),
    [
      isBooted,
      isOnline,
      browserOnline,
      settings,
      updateSettings,
      windows,
      closingWindowIds,
      activeWindowId,
      openApp,
      closeWindow,
      minimizeWindow,
      toggleMaximizeWindow,
      focusWindow,
      updateWindowBounds,
      snapWindow,
      cycleWindows,
      pinnedApps,
      togglePinApp,
      vfsNodes,
      getNodeById,
      getNodeByPath,
      getChildren,
      createFile,
      createFolder,
      renameNode,
      moveNode,
      copyNode,
      writeFileContent,
      deleteNode,
      restoreNode,
      emptyTrash,
      openVfsNode,
      desktopLayout,
      moveDesktopIcon,
      tidyDesktopIcons,
      notifications,
      toasts,
      pushNotification,
      markAllNotificationsRead,
      dismissNotification,
      clearNotifications,
      spotlightOpen,
      launcherOpen,
      notificationsOpen,
      controlCenterOpen,
      calendarOpen,
      aboutOpen,
      closeAllOverlays,
      contextMenu,
      openContextMenu,
      closeContextMenu,
      resetOS,
    ]
  );

  return <OSContext.Provider value={value}>{children}</OSContext.Provider>;
};

export function useOS(): OSContextValue {
  const ctx = useContext(OSContext);
  if (!ctx) {
    throw new Error('useOS must be used within OSProvider');
  }
  return ctx;
}
