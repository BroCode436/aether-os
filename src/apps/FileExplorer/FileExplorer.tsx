import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronRight,
  Download,
  FilePlus,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Monitor,
  Music,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { VfsIcon } from '../../components/os/VfsIcon';
import { useOS } from '../../context/OSContext';
import { formatBytes, isImageFileName, isTextFileName } from '../../services/vfs';
import { VfsNode, WindowInstance } from '../../types/os';
import styles from './FileExplorer.module.css';

interface FileExplorerProps {
  win: WindowInstance;
}

type SortKey = 'name' | 'size' | 'updatedAt';

const PLACES = [
  { label: 'Home', path: '/home/user', icon: Home },
  { label: 'Desktop', path: '/home/user/Desktop', icon: Monitor },
  { label: 'Documents', path: '/home/user/Documents', icon: FolderOpen },
  { label: 'Music', path: '/home/user/Music', icon: Music },
  { label: 'Pictures', path: '/home/user/Pictures', icon: ImageIcon },
  { label: 'Downloads', path: '/home/user/Downloads', icon: Download },
];

export const FileExplorer: React.FC<FileExplorerProps> = ({ win }) => {
  const {
    vfsNodes,
    getNodeByPath,
    getChildren,
    createFile,
    createFolder,
    renameNode,
    moveNode,
    copyNode,
    deleteNode,
    restoreNode,
    emptyTrash,
    openVfsNode,
    openContextMenu,
    pushNotification,
    updateSettings,
  } = useOS();

  const initialPath = (win.launchData?.initialPath as string) || '/home/user';
  const [history, setHistory] = useState<string[]>([initialPath]);
  const [histIndex, setHistIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [clipboard, setClipboard] = useState<{ mode: 'copy' | 'cut'; ids: string[] } | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [propsNode, setPropsNode] = useState<VfsNode | null>(null);
  const [previewNode, setPreviewNode] = useState<VfsNode | null>(null);

  const uploadRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const currentPath = history[histIndex] ?? '/home/user';
  const currentFolder = getNodeByPath(currentPath) ?? getNodeByPath('/home/user');

  // Respond to new initialPath if launched again
  useEffect(() => {
    const p = win.launchData?.initialPath as string | undefined;
    if (p && p !== currentPath) {
      navigateTo(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.launchData?._nonce]);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  const navigateTo = (path: string) => {
    const target = getNodeByPath(path);
    if (!target || target.type !== 'folder') return;
    setSelectedIds([]);
    setRenamingId(null);
    setSearchQuery('');
    setHistory((prev) => {
      const next = prev.slice(0, histIndex + 1);
      if (next[next.length - 1] === target.path) return prev;
      return [...next, target.path];
    });
    setHistIndex((idx) => idx + 1);
  };

  const goBack = () => {
    if (histIndex > 0) {
      setHistIndex((i) => i - 1);
      setSelectedIds([]);
    }
  };

  const goForward = () => {
    if (histIndex < history.length - 1) {
      setHistIndex((i) => i + 1);
      setSelectedIds([]);
    }
  };

  const goUp = () => {
    if (!currentFolder || currentFolder.path === '/') return;
    const parent = vfsNodes.find((n) => n.id === currentFolder.parentId);
    if (parent) navigateTo(parent.path);
  };

  const displayedItems = useMemo(() => {
    if (!currentFolder) return [];
    const q = searchQuery.trim().toLowerCase();

    let items: VfsNode[];
    if (q) {
      const prefix = currentFolder.path === '/' ? '/' : currentFolder.path + '/';
      items = vfsNodes.filter(
        (n) =>
          n.id !== currentFolder.id &&
          (currentFolder.path === '/' || n.path.startsWith(prefix)) &&
          n.name.toLowerCase().includes(q)
      );
    } else {
      items = getChildren(currentFolder.id);
    }

    return [...items].sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      if (sortBy === 'size') return b.size - a.size;
      if (sortBy === 'updatedAt') return b.updatedAt - a.updatedAt;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  }, [currentFolder, getChildren, searchQuery, sortBy, vfsNodes]);

  const breadcrumbSegments = useMemo(() => {
    if (!currentFolder) return [];
    if (currentFolder.path === '/') return [{ label: 'Root', path: '/' }];
    const parts = currentFolder.path.split('/').filter(Boolean);
    const list = [{ label: 'Root', path: '/' }];
    let acc = '';
    for (const part of parts) {
      acc += '/' + part;
      list.push({ label: part, path: acc });
    }
    return list;
  }, [currentFolder]);

  const trashFolder = useMemo(() => getNodeByPath('/Trash'), [getNodeByPath]);
  const trashCount = useMemo(
    () => (trashFolder ? vfsNodes.filter((n) => n.parentId === trashFolder.id).length : 0),
    [trashFolder, vfsNodes]
  );

  const handleOpenItem = (node: VfsNode) => {
    if (node.type === 'folder') {
      navigateTo(node.path);
      return;
    }
    if (isImageFileName(node.name)) {
      setPreviewNode(node);
      return;
    }
    openVfsNode(node);
  };

  const handleCreateFolder = () => {
    if (!currentFolder) return;
    const created = createFolder(currentFolder.id, 'New Folder');
    if (created) {
      setSelectedIds([created.id]);
      setRenamingId(created.id);
      setRenameValue(created.name);
    }
  };

  const handleCreateFile = () => {
    if (!currentFolder) return;
    const created = createFile(currentFolder.id, 'Untitled.txt', '');
    if (created) {
      setSelectedIds([created.id]);
      setRenamingId(created.id);
      setRenameValue(created.name);
    }
  };

  const commitRename = () => {
    if (!renamingId) return;
    const res = renameNode(renamingId, renameValue);
    if (!res.ok && res.error) {
      pushNotification({ title: 'Rename Failed', message: res.error, appId: 'explorer', type: 'warning' });
    }
    setRenamingId(null);
  };

  const handlePaste = (targetFolderId?: string) => {
    const destId = targetFolderId ?? currentFolder?.id;
    if (!clipboard || !destId) return;

    if (clipboard.mode === 'copy') {
      clipboard.ids.forEach((id) => copyNode(id, destId));
    } else {
      clipboard.ids.forEach((id) => moveNode(id, destId));
      setClipboard(null);
    }
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || !currentFolder) return;
    for (const file of Array.from(files)) {
      if (isTextFileName(file.name)) {
        const text = await file.text();
        createFile(currentFolder.id, file.name, text);
      } else {
        const buf = await file.arrayBuffer();
        createFile(currentFolder.id, file.name, '', undefined, buf);
      }
    }
    pushNotification({
      title: 'Upload Complete',
      message: `Added ${files.length} file(s) to ${currentFolder.name}.`,
      appId: 'explorer',
      type: 'success',
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (renamingId) return;
    if (e.key === 'F2' && selectedIds.length === 1) {
      const node = displayedItems.find((i) => i.id === selectedIds[0]);
      if (node) {
        setRenamingId(node.id);
        setRenameValue(node.name);
      }
    } else if (e.key === 'Delete' && selectedIds.length > 0) {
      selectedIds.forEach((id) => deleteNode(id));
      setSelectedIds([]);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && selectedIds.length > 0) {
      setClipboard({ mode: 'copy', ids: selectedIds });
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x' && selectedIds.length > 0) {
      setClipboard({ mode: 'cut', ids: selectedIds });
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && clipboard) {
      handlePaste();
    } else if (e.key === 'Enter' && selectedIds.length === 1) {
      const node = displayedItems.find((i) => i.id === selectedIds[0]);
      if (node) handleOpenItem(node);
    }
  };

  const openItemMenu = (e: React.MouseEvent, node: VfsNode) => {
    e.preventDefault();
    e.stopPropagation();
    const activeSelection = selectedIds.includes(node.id) ? selectedIds : [node.id];
    setSelectedIds(activeSelection);
    const inTrash = currentFolder?.path === '/Trash';

    if (inTrash) {
      openContextMenu(e.clientX, e.clientY, [
        {
          id: 'exp-restore',
          label: 'Restore',
          action: () => activeSelection.forEach((id) => restoreNode(id)),
        },
        {
          id: 'exp-perm-del',
          label: 'Delete Permanently',
          danger: true,
          dividerBefore: true,
          action: () => {
            activeSelection.forEach((id) => deleteNode(id, true));
            setSelectedIds([]);
          },
        },
      ]);
      return;
    }

    openContextMenu(e.clientX, e.clientY, [
      {
        id: 'exp-open',
        label: 'Open',
        shortcut: 'Enter',
        action: () => handleOpenItem(node),
      },
      {
        id: 'exp-rename',
        label: 'Rename',
        shortcut: 'F2',
        disabled: activeSelection.length !== 1,
        action: () => {
          setRenamingId(node.id);
          setRenameValue(node.name);
        },
      },
      {
        id: 'exp-cut',
        label: 'Cut',
        shortcut: 'Ctrl+X',
        dividerBefore: true,
        action: () => setClipboard({ mode: 'cut', ids: activeSelection }),
      },
      {
        id: 'exp-copy',
        label: 'Copy',
        shortcut: 'Ctrl+C',
        action: () => setClipboard({ mode: 'copy', ids: activeSelection }),
      },
      ...(node.type === 'folder' && clipboard
        ? [
            {
              id: 'exp-paste-into',
              label: 'Paste Into Folder',
              action: () => handlePaste(node.id),
            },
          ]
        : []),
      {
        id: 'exp-props',
        label: 'Properties',
        dividerBefore: true,
        action: () => setPropsNode(node),
      },
      {
        id: 'exp-trash',
        label: 'Move to Trash',
        shortcut: 'Del',
        danger: true,
        dividerBefore: true,
        action: () => {
          activeSelection.forEach((id) => deleteNode(id));
          setSelectedIds([]);
        },
      },
    ]);
  };

  const openAreaMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!currentFolder) return;
    if (currentFolder.path === '/Trash') {
      openContextMenu(e.clientX, e.clientY, [
        {
          id: 'area-empty-trash',
          label: 'Empty Trash',
          danger: true,
          disabled: trashCount === 0,
          action: emptyTrash,
        },
      ]);
      return;
    }
    openContextMenu(e.clientX, e.clientY, [
      { id: 'area-new-folder', label: 'New Folder', action: handleCreateFolder },
      { id: 'area-new-file', label: 'New Text File', action: handleCreateFile },
      {
        id: 'area-upload',
        label: 'Upload File(s)...',
        dividerBefore: true,
        action: () => uploadRef.current?.click(),
      },
      {
        id: 'area-paste',
        label: 'Paste',
        shortcut: 'Ctrl+V',
        disabled: !clipboard,
        dividerBefore: true,
        action: () => handlePaste(),
      },
    ]);
  };

  const previewUrl = useMemo(() => {
    if (!previewNode) return null;
    if (previewNode.content && previewNode.name.endsWith('.svg')) {
      return `data:image/svg+xml;utf8,${encodeURIComponent(previewNode.content)}`;
    }
    if (previewNode.binaryData) {
      const blob = new Blob([previewNode.binaryData], {
        type: previewNode.mimeType || 'image/png',
      });
      return URL.createObjectURL(blob);
    }
    return null;
  }, [previewNode]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  return (
    <div className={styles.container} tabIndex={0} onKeyDown={handleKeyDown}>
      <aside className={styles.sidebar}>
        <div>
          <div className={styles.sideSectionTitle}>Places</div>
          {PLACES.map((place) => {
            const Icon = place.icon;
            const node = getNodeByPath(place.path);
            const active = currentFolder?.path === place.path;
            return (
              <button
                key={place.path}
                type="button"
                className={`${styles.sideItem} ${active ? styles.active : ''} ${
                  node && dragOverId === node.id ? styles.dropOver : ''
                }`}
                onClick={() => navigateTo(place.path)}
                onDragOver={(e) => {
                  if (!node) return;
                  e.preventDefault();
                  setDragOverId(node.id);
                }}
                onDragLeave={() => setDragOverId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverId(null);
                  const id = e.dataTransfer.getData('text/vfs-id');
                  if (id && node) moveNode(id, node.id);
                }}
              >
                <Icon size={15} />
                <span>{place.label}</span>
              </button>
            );
          })}
        </div>

        <div>
          <div className={styles.sideSectionTitle}>System</div>
          <button
            type="button"
            className={`${styles.sideItem} ${currentFolder?.path === '/' ? styles.active : ''}`}
            onClick={() => navigateTo('/')}
          >
            <HardDrive size={15} />
            <span>Root (/)</span>
          </button>
          <button
            type="button"
            className={`${styles.sideItem} ${currentFolder?.path === '/Trash' ? styles.active : ''} ${
              trashFolder && dragOverId === trashFolder.id ? styles.dropOver : ''
            }`}
            onClick={() => navigateTo('/Trash')}
            onDragOver={(e) => {
              if (!trashFolder) return;
              e.preventDefault();
              setDragOverId(trashFolder.id);
            }}
            onDragLeave={() => setDragOverId(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverId(null);
              const id = e.dataTransfer.getData('text/vfs-id');
              if (id) deleteNode(id);
            }}
          >
            <Trash2 size={15} />
            <span>Trash</span>
            {trashCount > 0 && <span className={styles.sideBadge}>{trashCount}</span>}
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <div className={styles.toolbar}>
          <div className={styles.navBtns}>
            <button
              type="button"
              className={styles.toolBtn}
              disabled={histIndex <= 0}
              title="Back"
              onClick={goBack}
            >
              <ArrowLeft size={14} />
            </button>
            <button
              type="button"
              className={styles.toolBtn}
              disabled={histIndex >= history.length - 1}
              title="Forward"
              onClick={goForward}
            >
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              className={styles.toolBtn}
              disabled={!currentFolder || currentFolder.path === '/'}
              title="Up Folder"
              onClick={goUp}
            >
              <ArrowUp size={14} />
            </button>
          </div>

          <div className={styles.breadcrumbs} aria-label="Breadcrumb">
            {breadcrumbSegments.map((seg, i) => (
              <React.Fragment key={seg.path}>
                {i > 0 && (
                  <span className={styles.crumbSep}>
                    <ChevronRight size={12} />
                  </span>
                )}
                <button
                  type="button"
                  className={`${styles.crumbBtn} ${
                    i === breadcrumbSegments.length - 1 ? styles.current : ''
                  }`}
                  onClick={() => navigateTo(seg.path)}
                >
                  {seg.label}
                </button>
              </React.Fragment>
            ))}
          </div>

          <div className={styles.searchWrap}>
            <Search size={13} className={styles.searchIcon} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search folder..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearSearch}
                onClick={() => setSearchQuery('')}
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className={styles.navBtns}>
            <button
              type="button"
              className={`${styles.toolBtn} ${viewMode === 'grid' ? styles.active : ''}`}
              title="Grid View"
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              className={`${styles.toolBtn} ${viewMode === 'list' ? styles.active : ''}`}
              title="List View"
              onClick={() => setViewMode('list')}
            >
              <List size={14} />
            </button>
          </div>
        </div>

        <div className={styles.actionRow}>
          <button
            type="button"
            className={styles.toolBtn}
            disabled={currentFolder?.path === '/Trash'}
            onClick={handleCreateFolder}
          >
            <FolderPlus size={14} />
            <span>New Folder</span>
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            disabled={currentFolder?.path === '/Trash'}
            onClick={handleCreateFile}
          >
            <FilePlus size={14} />
            <span>New File</span>
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            disabled={currentFolder?.path === '/Trash'}
            onClick={() => uploadRef.current?.click()}
          >
            <Upload size={14} />
            <span>Upload</span>
          </button>
          <input
            ref={uploadRef}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              handleUploadFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              style={{
                background: 'var(--surface-input)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 6,
                padding: '2px 6px',
                fontSize: 11.5,
              }}
            >
              <option value="name">Name</option>
              <option value="updatedAt">Modified</option>
              <option value="size">Size</option>
            </select>
          </div>
        </div>

        {currentFolder?.path === '/Trash' && (
          <div className={styles.trashBanner}>
            <span>Items in Trash can be restored or permanently deleted.</span>
            <button
              type="button"
              className={styles.dangerBtn}
              disabled={trashCount === 0}
              onClick={emptyTrash}
            >
              Empty Trash
            </button>
          </div>
        )}

        <div
          className={styles.contentArea}
          onClick={() => setSelectedIds([])}
          onContextMenu={openAreaMenu}
        >
          {displayedItems.length === 0 ? (
            <div className={styles.emptyState}>
              <FolderOpen size={34} strokeWidth={1.3} />
              <span>{searchQuery ? 'No matching files found.' : 'This folder is empty.'}</span>
            </div>
          ) : viewMode === 'grid' ? (
            <div className={styles.grid}>
              {displayedItems.map((node) => {
                const isSelected = selectedIds.includes(node.id);
                const isCut = clipboard?.mode === 'cut' && clipboard.ids.includes(node.id);
                const isRenaming = renamingId === node.id;

                return (
                  <div
                    key={node.id}
                    draggable={!isRenaming}
                    onDragStart={(e) => e.dataTransfer.setData('text/vfs-id', node.id)}
                    onDragOver={(e) => {
                      if (node.type === 'folder') {
                        e.preventDefault();
                        setDragOverId(node.id);
                      }
                    }}
                    onDragLeave={() => setDragOverId(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverId(null);
                      const draggedId = e.dataTransfer.getData('text/vfs-id');
                      if (draggedId && draggedId !== node.id && node.type === 'folder') {
                        moveNode(draggedId, node.id);
                      }
                    }}
                    className={[
                      styles.gridItem,
                      isSelected ? styles.selected : '',
                      dragOverId === node.id ? styles.dropOver : '',
                      isCut ? styles.cut : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (e.ctrlKey || e.metaKey) {
                        setSelectedIds((prev) =>
                          prev.includes(node.id)
                            ? prev.filter((id) => id !== node.id)
                            : [...prev, node.id]
                        );
                      } else {
                        setSelectedIds([node.id]);
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (!isRenaming) handleOpenItem(node);
                    }}
                    onContextMenu={(e) => openItemMenu(e, node)}
                  >
                    <VfsIcon node={node} size={36} />
                    {isRenaming ? (
                      <input
                        ref={renameInputRef}
                        className={styles.renameInput}
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={commitRename}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Enter') commitRename();
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                      />
                    ) : (
                      <span className={styles.itemName}>{node.name}</span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <table className={styles.listTable}>
              <thead>
                <tr className={styles.listHeader}>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Size</th>
                  <th>Modified</th>
                </tr>
              </thead>
              <tbody>
                {displayedItems.map((node) => {
                  const isSelected = selectedIds.includes(node.id);
                  const isCut = clipboard?.mode === 'cut' && clipboard.ids.includes(node.id);
                  const isRenaming = renamingId === node.id;

                  return (
                    <tr
                      key={node.id}
                      draggable={!isRenaming}
                      onDragStart={(e) => e.dataTransfer.setData('text/vfs-id', node.id)}
                      onDragOver={(e) => {
                        if (node.type === 'folder') {
                          e.preventDefault();
                          setDragOverId(node.id);
                        }
                      }}
                      onDragLeave={() => setDragOverId(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverId(null);
                        const draggedId = e.dataTransfer.getData('text/vfs-id');
                        if (draggedId && draggedId !== node.id && node.type === 'folder') {
                          moveNode(draggedId, node.id);
                        }
                      }}
                      className={[
                        styles.listRow,
                        isSelected ? styles.selected : '',
                        dragOverId === node.id ? styles.dropOver : '',
                        isCut ? styles.cut : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedIds([node.id]);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (!isRenaming) handleOpenItem(node);
                      }}
                      onContextMenu={(e) => openItemMenu(e, node)}
                    >
                      <td>
                        <div className={styles.listNameCell}>
                          <VfsIcon node={node} size={18} />
                          {isRenaming ? (
                            <input
                              ref={renameInputRef}
                              className={styles.renameInput}
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              onBlur={commitRename}
                              onKeyDown={(e) => {
                                e.stopPropagation();
                                if (e.key === 'Enter') commitRename();
                                if (e.key === 'Escape') setRenamingId(null);
                              }}
                            />
                          ) : (
                            <span>{node.name}</span>
                          )}
                        </div>
                      </td>
                      <td className={styles.mutedCell}>
                        {node.type === 'folder' ? 'Folder' : node.mimeType || 'File'}
                      </td>
                      <td className={styles.mutedCell}>
                        {node.type === 'folder' ? '—' : formatBytes(node.size)}
                      </td>
                      <td className={styles.mutedCell}>
                        {new Date(node.updatedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className={styles.statusbar}>
          <span>
            {displayedItems.length} item{displayedItems.length === 1 ? '' : 's'}
            {selectedIds.length > 0 ? ` · ${selectedIds.length} selected` : ''}
          </span>
          <span>{currentFolder?.path}</span>
        </div>

        {propsNode && (
          <div className={styles.modalBackdrop} onClick={() => setPropsNode(null)}>
            <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <span>Properties</span>
                <button type="button" onClick={() => setPropsNode(null)}>
                  <X size={15} />
                </button>
              </div>
              <div className={styles.propRow}>
                <span className={styles.propLabel}>Name</span>
                <span className={styles.propValue}>{propsNode.name}</span>
              </div>
              <div className={styles.propRow}>
                <span className={styles.propLabel}>Path</span>
                <span className={styles.propValue}>{propsNode.path}</span>
              </div>
              <div className={styles.propRow}>
                <span className={styles.propLabel}>Type</span>
                <span className={styles.propValue}>
                  {propsNode.type === 'folder' ? 'Folder' : propsNode.mimeType || 'File'}
                </span>
              </div>
              <div className={styles.propRow}>
                <span className={styles.propLabel}>Size</span>
                <span className={styles.propValue}>
                  {propsNode.type === 'folder' ? '—' : formatBytes(propsNode.size)}
                </span>
              </div>
              <div className={styles.propRow}>
                <span className={styles.propLabel}>Modified</span>
                <span className={styles.propValue}>
                  {new Date(propsNode.updatedAt).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        )}

        {previewNode && (
          <div className={styles.modalBackdrop} onClick={() => setPreviewNode(null)}>
            <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <span>{previewNode.name}</span>
                <button type="button" onClick={() => setPreviewNode(null)}>
                  <X size={15} />
                </button>
              </div>
              {previewUrl && (
                <img src={previewUrl} alt={previewNode.name} className={styles.previewImg} />
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                {previewUrl && (
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={() => {
                      updateSettings({
                        wallpaperId: 'custom',
                        customWallpaperUrl: previewUrl,
                      });
                      pushNotification({
                        title: 'Wallpaper Updated',
                        message: `Set "${previewNode.name}" as desktop wallpaper.`,
                        appId: 'settings',
                        type: 'success',
                      });
                      setPreviewNode(null);
                    }}
                  >
                    Set as Wallpaper
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
