import { BUILTIN_TRACKS, synthesizeTrackWav } from './audioSynth';
import { VfsNode, VfsNodeType } from '../types/os';

export function normalizePath(inputPath: string, cwd = '/home/user'): string {
  let raw = inputPath.trim();
  if (!raw || raw === '~') return '/home/user';
  if (raw.startsWith('~/')) {
    raw = '/home/user/' + raw.slice(2);
  } else if (!raw.startsWith('/')) {
    raw = (cwd === '/' ? '' : cwd) + '/' + raw;
  }

  const parts = raw.split('/').filter(Boolean);
  const stack: string[] = [];
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return '/' + stack.join('/');
}

export function getParentPath(path: string): string {
  const norm = normalizePath(path, '/');
  if (norm === '/') return '/';
  const idx = norm.lastIndexOf('/');
  return idx <= 0 ? '/' : norm.slice(0, idx);
}

export function getBaseName(path: string): string {
  const norm = normalizePath(path, '/');
  if (norm === '/') return '/';
  const idx = norm.lastIndexOf('/');
  return norm.slice(idx + 1);
}

export function joinPath(parentPath: string, name: string): string {
  if (parentPath === '/') return '/' + name;
  return `${parentPath}/${name}`;
}

export function makeId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `node-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function isTextFileName(name: string): boolean {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  return [
    'txt',
    'md',
    'json',
    'js',
    'ts',
    'tsx',
    'jsx',
    'css',
    'html',
    'xml',
    'yaml',
    'yml',
    'log',
    'sh',
    'csv',
    'ini',
    'conf',
  ].includes(ext);
}

export function isAudioFileName(name: string): boolean {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  return ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'webm'].includes(ext);
}

export function isImageFileName(name: string): boolean {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  return ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext);
}

export function inferMimeType(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    txt: 'text/plain',
    md: 'text/markdown',
    json: 'application/json',
    js: 'text/javascript',
    ts: 'text/typescript',
    css: 'text/css',
    html: 'text/html',
    svg: 'image/svg+xml',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    wav: 'audio/wav',
    mp3: 'audio/mpeg',
    ogg: 'audio/ogg',
  };
  return map[ext] ?? 'application/octet-stream';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function createInitialVfs(): VfsNode[] {
  const now = Date.now();
  const nodes: VfsNode[] = [];

  const addFolder = (id: string, name: string, parentId: string | null, path: string): VfsNode => {
    const node: VfsNode = {
      id,
      name,
      type: 'folder',
      parentId,
      path,
      createdAt: now,
      updatedAt: now,
      size: 0,
    };
    nodes.push(node);
    return node;
  };

  const addFile = (
    id: string,
    name: string,
    parentId: string,
    parentPath: string,
    content: string,
    meta?: VfsNode['meta'],
    binaryData?: ArrayBuffer
  ): VfsNode => {
    const size = binaryData ? binaryData.byteLength : new Blob([content]).size;
    const node: VfsNode = {
      id,
      name,
      type: 'file',
      parentId,
      path: joinPath(parentPath, name),
      createdAt: now,
      updatedAt: now,
      content: binaryData ? undefined : content,
      binaryData,
      mimeType: inferMimeType(name),
      meta,
      size,
    };
    nodes.push(node);
    return node;
  };

  // Root filesystem hierarchy
  addFolder('root', '/', null, '/');
  addFolder('home', 'home', 'root', '/home');
  addFolder('user', 'user', 'home', '/home/user');
  addFolder('desktop', 'Desktop', 'user', '/home/user/Desktop');
  addFolder('documents', 'Documents', 'user', '/home/user/Documents');
  addFolder('music', 'Music', 'user', '/home/user/Music');
  addFolder('pictures', 'Pictures', 'user', '/home/user/Pictures');
  addFolder('downloads', 'Downloads', 'user', '/home/user/Downloads');
  addFolder('trash', 'Trash', 'root', '/Trash');

  // Desktop items & app shortcuts
  addFile(
    'desktop-welcome',
    'Welcome.md',
    'desktop',
    '/home/user/Desktop',
    `# Welcome to AetherOS

AetherOS is a browser-based desktop environment built with React, TypeScript, and IndexedDB.

## Quick Tips
- **Double-click** icons on the desktop or use the **Dock** below to launch applications.
- **Right-click** the desktop, icons, or dock items for context menus.
- Press **Ctrl+K** or **Alt+Space** to open Global Spotlight Search.
- Drag windows to the **left**, **right**, or **top** edges of the screen to snap or maximize them.
- Everything you create, edit, or customize is saved automatically in IndexedDB.
`
  );

  addFile(
    'desktop-shortcut-terminal',
    'Terminal.app',
    'desktop',
    '/home/user/Desktop',
    'AetherOS Application Shortcut: Terminal',
    { targetAppId: 'terminal' }
  );

  addFile(
    'desktop-shortcut-explorer',
    'Files.app',
    'desktop',
    '/home/user/Desktop',
    'AetherOS Application Shortcut: Files',
    { targetAppId: 'explorer' }
  );

  addFile(
    'desktop-shortcut-browser',
    'Browser.app',
    'desktop',
    '/home/user/Desktop',
    'AetherOS Application Shortcut: Browser',
    { targetAppId: 'browser' }
  );

  addFolder('desktop-projects', 'Projects', 'desktop', '/home/user/Desktop/Projects');
  addFile(
    'projects-roadmap',
    'roadmap.txt',
    'desktop-projects',
    '/home/user/Desktop/Projects',
    `AetherOS Project Notes
======================
[x] Virtual Filesystem backed by IndexedDB
[x] Multi-window compositor with edge snapping
[x] Built-in Terminal, Editor, Files, Music, Calculator & Settings
[x] Persistent desktop state across browser reloads
`
  );

  // Documents
  addFile(
    'doc-shortcuts',
    'Keyboard Shortcuts.md',
    'documents',
    '/home/user/Documents',
    `# AetherOS Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl+K / Alt+Space | Open Global Search |
| Alt+L | Toggle Application Launcher |
| Alt+N | Toggle Notification Center |
| Alt+E | Open File Explorer |
| Alt+T | Open Terminal |
| Alt+W | Close Active Window |
| Alt+M | Minimize Active Window |
| Alt+Enter | Maximize / Restore Active Window |
| Alt+ArrowLeft / Right | Snap Window Left / Right |
| Alt+Tab | Cycle Open Windows |
`
  );

  addFile(
    'doc-config',
    'system.json',
    'documents',
    '/home/user/Documents',
    JSON.stringify(
      {
        os: 'AetherOS',
        version: '1.0.0',
        kernel: 'WebVFS-IDB 2.4',
        shell: 'aether-sh',
        theme: 'dark-glass',
      },
      null,
      2
    )
  );

  addFile(
    'doc-notes',
    'Scratchpad.txt',
    'documents',
    '/home/user/Documents',
    `Personal Scratchpad
-------------------
Try editing this file in the Text Editor, or inspect it from Terminal with:
  cat ~/Documents/Scratchpad.txt
  echo "New line from terminal" >> ~/Documents/Scratchpad.txt
`
  );

  // Pictures
  addFile(
    'pic-prism',
    'prism-wave.svg',
    'pictures',
    '/home/user/Pictures',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1022"/>
      <stop offset="50%" stop-color="#1e1b4b"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <linearGradient id="glow" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#4f8cff"/>
      <stop offset="50%" stop-color="#8b5cf6"/>
      <stop offset="100%" stop-color="#06b6d4"/>
    </linearGradient>
  </defs>
  <rect width="800" height="500" fill="url(#bg)"/>
  <path d="M0 330 Q200 220 400 300 T800 250 L800 500 L0 500 Z" fill="url(#glow)" opacity="0.28"/>
  <path d="M0 370 Q240 280 480 350 T800 310 L800 500 L0 500 Z" fill="url(#glow)" opacity="0.22"/>
  <circle cx="590" cy="140" r="68" fill="#4f8cff" opacity="0.24"/>
</svg>`
  );

  // Music tracks synthesized in memory as real WAV files
  for (const track of BUILTIN_TRACKS) {
    const wavBuffer = synthesizeTrackWav(track);
    addFile(
      track.id,
      track.fileName,
      'music',
      '/home/user/Music',
      '',
      {
        artist: track.artist,
        album: track.album,
        duration: track.durationSec,
        coverHue: track.coverHue,
      },
      wavBuffer
    );
  }

  return nodes;
}

export function recomputeSubtreePaths(
  nodes: VfsNode[],
  rootId: string,
  newPath: string
): VfsNode[] {
  const byId = new Map(nodes.map((n) => [n.id, { ...n }]));
  const root = byId.get(rootId);
  if (!root) return nodes;

  const oldPath = root.path;
  root.path = newPath;
  root.updatedAt = Date.now();

  if (root.type === 'folder') {
    const prefix = oldPath === '/' ? '/' : oldPath + '/';
    for (const node of byId.values()) {
      if (node.id !== rootId && node.path.startsWith(prefix)) {
        const suffix = node.path.slice(oldPath.length);
        node.path = (newPath === '/' ? '' : newPath) + suffix;
      }
    }
  }

  return Array.from(byId.values());
}

export function collectSubtreeIds(nodes: VfsNode[], rootId: string): string[] {
  const childrenMap = new Map<string, string[]>();
  for (const node of nodes) {
    if (node.parentId) {
      const list = childrenMap.get(node.parentId) ?? [];
      list.push(node.id);
      childrenMap.set(node.parentId, list);
    }
  }

  const result: string[] = [];
  const stack = [rootId];
  while (stack.length > 0) {
    const current = stack.pop()!;
    result.push(current);
    const children = childrenMap.get(current);
    if (children) {
      stack.push(...children);
    }
  }
  return result;
}

export function uniqueChildName(
  siblings: VfsNode[],
  desiredName: string,
  type: VfsNodeType
): string {
  const names = new Set(siblings.map((s) => s.name));
  if (!names.has(desiredName)) return desiredName;

  if (type === 'folder' || !desiredName.includes('.')) {
    let i = 2;
    while (names.has(`${desiredName} (${i})`)) i++;
    return `${desiredName} (${i})`;
  }

  const dotIdx = desiredName.lastIndexOf('.');
  const stem = desiredName.slice(0, dotIdx);
  const ext = desiredName.slice(dotIdx);
  let i = 2;
  while (names.has(`${stem} (${i})${ext}`)) i++;
  return `${stem} (${i})${ext}`;
}
