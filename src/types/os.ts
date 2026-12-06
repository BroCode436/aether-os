export type AppId =
  | 'explorer'
  | 'browser'
  | 'terminal'
  | 'editor'
  | 'music'
  | 'calculator'
  | 'monitor'
  | 'settings';

export type ThemeMode = 'dark' | 'light';

export type SnapZone = 'left' | 'right' | 'maximize' | null;

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowInstance {
  id: string;
  appId: AppId;
  title: string;
  bounds: WindowBounds;
  restoreBounds?: WindowBounds;
  isMinimized: boolean;
  isMaximized: boolean;
  snapZone: SnapZone;
  zIndex: number;
  /** Optional app-specific payload (e.g., initial file path or folder path) */
  launchData?: Record<string, unknown>;
  createdAt: number;
}

export interface AppDefinition {
  id: AppId;
  name: string;
  description: string;
  category: 'System' | 'Productivity' | 'Media' | 'Utilities';
  defaultSize: { width: number; height: number };
  minSize: { width: number; height: number };
  allowMultiple: boolean;
  pinnedByDefault: boolean;
  shortcut?: string;
}

export type VfsNodeType = 'file' | 'folder';

export interface VfsNode {
  id: string;
  name: string;
  type: VfsNodeType;
  parentId: string | null;
  /** Cached full POSIX path, e.g. /home/user/Documents/Notes.txt */
  path: string;
  createdAt: number;
  updatedAt: number;
  /** Text content for text files */
  content?: string;
  /** MIME type for binary/media files or text files */
  mimeType?: string;
  /** Data URL or Blob stored separately/inline for binary files */
  binaryData?: ArrayBuffer;
  /** Track metadata for audio files */
  meta?: {
    artist?: string;
    album?: string;
    duration?: number;
    coverHue?: number;
    targetAppId?: AppId;
    shortcutPath?: string;
    originalParentId?: string | null;
    originalPath?: string;
  };
  size: number;
}

export interface DesktopIconLayout {
  nodeId: string;
  x: number;
  y: number;
}

export interface SystemSettings {
  theme: ThemeMode;
  accentColor: string;
  wallpaperId: string;
  customWallpaperUrl?: string;
  volume: number; // 0 to 100
  isMuted: boolean;
  showDesktopIcons: boolean;
  snapIconsToGrid: boolean;
  dockSize: 'compact' | 'medium' | 'large';
  dockMagnification: boolean;
  reduceMotion: boolean;
  glassOpacity: 'subtle' | 'balanced' | 'rich';
  clock24Hour: boolean;
  showSeconds: boolean;
  doNotDisturb: boolean;
  wifiEnabled: boolean;
}

export interface OsNotification {
  id: string;
  title: string;
  message: string;
  appId?: AppId;
  timestamp: number;
  read: boolean;
  type?: 'info' | 'success' | 'warning' | 'error';
}

export interface ContextMenuItem {
  id: string;
  label: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
  action: () => void;
}

export interface ContextMenuState {
  x: number;
  y: number;
  items: ContextMenuItem[];
}
