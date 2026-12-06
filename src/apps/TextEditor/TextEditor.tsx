import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  FilePlus,
  FolderOpen,
  Plus,
  Save,
  Search,
  Type,
  WrapText,
  X,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { getBaseName, getParentPath, isAudioFileName } from '../../services/vfs';
import { WindowInstance } from '../../types/os';
import styles from './TextEditor.module.css';

interface TextEditorProps {
  win: WindowInstance;
}

interface EditorDoc {
  id: string;
  nodeId: string | null;
  path: string | null;
  name: string;
  content: string;
  savedContent: string;
}

export const TextEditor: React.FC<TextEditorProps> = ({ win }) => {
  const {
    vfsNodes,
    getNodeByPath,
    getNodeById,
    createFile,
    writeFileContent,
    pushNotification,
  } = useOS();

  const [docs, setDocs] = useState<EditorDoc[]>(() => {
    const fp = win.launchData?.filePath as string | undefined;
    if (fp) {
      const node = getNodeByPath(fp);
      if (node && node.type === 'file') {
        const text = node.content ?? '';
        return [
          {
            id: `doc-${Date.now()}`,
            nodeId: node.id,
            path: node.path,
            name: node.name,
            content: text,
            savedContent: text,
          },
        ];
      }
    }
    return [
      {
        id: `doc-${Date.now()}`,
        nodeId: null,
        path: null,
        name: 'Untitled.txt',
        content: '',
        savedContent: '',
      },
    ];
  });

  const [activeDocId, setActiveDocId] = useState<string>(docs[0].id);
  const [monoFont, setMonoFont] = useState(true);
  const [wordWrap, setWordWrap] = useState(true);
  const [previewMd, setPreviewMd] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [pickerMode, setPickerMode] = useState<'open' | 'saveAs' | null>(null);
  const [saveFolderPath, setSaveFolderPath] = useState('/home/user/Documents');
  const [saveFileName, setSaveFileName] = useState('Untitled.txt');
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const activeDoc = docs.find((d) => d.id === activeDocId) ?? docs[0];

  // Open file when launched from Desktop / Explorer / Spotlight into existing Editor window
  useEffect(() => {
    const fp = win.launchData?.filePath as string | undefined;
    if (!fp) return;
    const node = getNodeByPath(fp);
    if (!node || node.type !== 'file') return;

    setDocs((prev) => {
      const existing = prev.find((d) => d.nodeId === node.id || d.path === node.path);
      if (existing) {
        setActiveDocId(existing.id);
        return prev;
      }
      const text = node.content ?? '';
      const newDoc: EditorDoc = {
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nodeId: node.id,
        path: node.path,
        name: node.name,
        content: text,
        savedContent: text,
      };
      setActiveDocId(newDoc.id);
      return [...prev, newDoc];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.launchData?._nonce]);

  const handleNewTab = () => {
    const newDoc: EditorDoc = {
      id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nodeId: null,
      path: null,
      name: `Untitled-${docs.length + 1}.txt`,
      content: '',
      savedContent: '',
    };
    setDocs((prev) => [...prev, newDoc]);
    setActiveDocId(newDoc.id);
  };

  const handleCloseTab = (docId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (docs.length === 1) {
      const blank: EditorDoc = {
        id: `doc-${Date.now()}`,
        nodeId: null,
        path: null,
        name: 'Untitled.txt',
        content: '',
        savedContent: '',
      };
      setDocs([blank]);
      setActiveDocId(blank.id);
      return;
    }

    const idx = docs.findIndex((d) => d.id === docId);
    const next = docs.filter((d) => d.id !== docId);
    setDocs(next);
    if (activeDocId === docId) {
      setActiveDocId(next[Math.max(0, idx - 1)].id);
    }
  };

  const handleSave = () => {
    if (!activeDoc) return;
    if (activeDoc.nodeId && getNodeById(activeDoc.nodeId)) {
      writeFileContent(activeDoc.nodeId, activeDoc.content);
      setDocs((prev) =>
        prev.map((d) => (d.id === activeDoc.id ? { ...d, savedContent: d.content } : d))
      );
      pushNotification({
        title: 'File Saved',
        message: `Saved ${activeDoc.name} to ${getParentPath(activeDoc.path || '/home/user')}.`,
        appId: 'editor',
        type: 'success',
      });
      return;
    }

    // Open Save As modal
    setSaveFileName(activeDoc.name);
    setSaveFolderPath('/home/user/Documents');
    setPickerMode('saveAs');
  };

  const handleConfirmSaveAs = () => {
    if (!activeDoc) return;
    const folder = getNodeByPath(saveFolderPath);
    if (!folder || folder.type !== 'folder') return;

    const cleanName = saveFileName.trim() || 'Untitled.txt';
    const existing = vfsNodes.find(
      (n) => n.parentId === folder.id && n.name === cleanName && n.type === 'file'
    );

    let savedNodeId: string;
    let savedPath: string;
    let savedName: string;

    if (existing) {
      writeFileContent(existing.id, activeDoc.content);
      savedNodeId = existing.id;
      savedPath = existing.path;
      savedName = existing.name;
    } else {
      const created = createFile(folder.id, cleanName, activeDoc.content);
      if (!created) return;
      savedNodeId = created.id;
      savedPath = created.path;
      savedName = created.name;
    }

    setDocs((prev) =>
      prev.map((d) =>
        d.id === activeDoc.id
          ? {
              ...d,
              nodeId: savedNodeId,
              path: savedPath,
              name: savedName,
              savedContent: activeDoc.content,
            }
          : d
      )
    );
    setPickerMode(null);
    pushNotification({
      title: 'File Saved',
      message: `Saved ${savedPath}`,
      appId: 'editor',
      type: 'success',
    });
  };

  const handleOpenVfsFile = (nodeId: string) => {
    const node = getNodeById(nodeId);
    if (!node || node.type !== 'file') return;

    const existing = docs.find((d) => d.nodeId === node.id);
    if (existing) {
      setActiveDocId(existing.id);
      setPickerMode(null);
      return;
    }

    const text = node.content ?? '';
    const newDoc: EditorDoc = {
      id: `doc-${Date.now()}`,
      nodeId: node.id,
      path: node.path,
      name: node.name,
      content: text,
      savedContent: text,
    };
    setDocs((prev) => [...prev, newDoc]);
    setActiveDocId(newDoc.id);
    setPickerMode(null);
  };

  const handleReplaceAll = () => {
    if (!findQuery || !activeDoc) return;
    const replaced = activeDoc.content.split(findQuery).join(replaceQuery);
    setDocs((prev) =>
      prev.map((d) => (d.id === activeDoc.id ? { ...d, content: replaced } : d))
    );
  };

  const updateCursor = () => {
    const el = textareaRef.current;
    if (!el) return;
    const pos = el.selectionStart ?? 0;
    const upTo = el.value.slice(0, pos);
    const lines = upTo.split('\n');
    setCursorPos({
      line: lines.length,
      col: lines[lines.length - 1].length + 1,
    });
  };

  const lineCount = useMemo(
    () => (activeDoc ? activeDoc.content.split('\n').length : 1),
    [activeDoc]
  );

  const wordCount = useMemo(() => {
    if (!activeDoc || !activeDoc.content.trim()) return 0;
    return activeDoc.content.trim().split(/\s+/).length;
  }, [activeDoc]);

  const editableFiles = useMemo(
    () =>
      vfsNodes
        .filter(
          (n) =>
            n.type === 'file' &&
            !n.binaryData &&
            !isAudioFileName(n.name) &&
            !n.meta?.targetAppId &&
            !n.path.startsWith('/Trash/')
        )
        .sort((a, b) => a.path.localeCompare(b.path)),
    [vfsNodes]
  );

  const folders = useMemo(
    () =>
      vfsNodes
        .filter((n) => n.type === 'folder' && !n.path.startsWith('/Trash'))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [vfsNodes]
  );

  return (
    <div
      className={styles.editor}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          handleSave();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
          e.preventDefault();
          setFindOpen((v) => !v);
        }
      }}
    >
      <div className={styles.tabBar}>
        {docs.map((doc) => {
          const isDirty = doc.content !== doc.savedContent;
          const isActive = doc.id === activeDoc.id;
          return (
            <div
              key={doc.id}
              role="tab"
              aria-selected={isActive}
              className={`${styles.tab} ${isActive ? styles.active : ''}`}
              onClick={() => setActiveDocId(doc.id)}
            >
              {isDirty && <span className={styles.dirtyDot} title="Unsaved changes" />}
              <span className={styles.tabName}>{doc.name}</span>
              <button
                type="button"
                className={styles.tabClose}
                aria-label={`Close ${doc.name}`}
                onClick={(e) => handleCloseTab(doc.id, e)}
              >
                <X size={11} />
              </button>
            </div>
          );
        })}
        <button
          type="button"
          className={styles.newTabBtn}
          title="New Document"
          onClick={handleNewTab}
        >
          <Plus size={14} />
        </button>
      </div>

      <div className={styles.toolbar}>
        <button type="button" className={styles.toolBtn} onClick={handleNewTab}>
          <FilePlus size={14} />
          <span>New</span>
        </button>
        <button
          type="button"
          className={styles.toolBtn}
          onClick={() => setPickerMode('open')}
        >
          <FolderOpen size={14} />
          <span>Open</span>
        </button>
        <button type="button" className={styles.toolBtn} onClick={handleSave}>
          <Save size={14} />
          <span>Save</span>
        </button>
        <button
          type="button"
          className={styles.toolBtn}
          onClick={() => {
            setSaveFileName(activeDoc.name);
            setSaveFolderPath(
              activeDoc.path ? getParentPath(activeDoc.path) : '/home/user/Documents'
            );
            setPickerMode('saveAs');
          }}
        >
          <span>Save As</span>
        </button>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
          <button
            type="button"
            className={`${styles.toolBtn} ${previewMd ? styles.active : ''}`}
            onClick={() => setPreviewMd((v) => !v)}
            title="Toggle Markdown Preview"
          >
            <Eye size={13.5} />
            <span>Preview</span>
          </button>
          <button
            type="button"
            className={`${styles.toolBtn} ${findOpen ? styles.active : ''}`}
            onClick={() => setFindOpen((v) => !v)}
            title="Find & Replace (Ctrl+F)"
          >
            <Search size={13.5} />
            <span>Find</span>
          </button>
          <button
            type="button"
            className={`${styles.toolBtn} ${monoFont ? styles.active : ''}`}
            onClick={() => setMonoFont((v) => !v)}
            title="Toggle Monospace Font"
          >
            <Type size={13.5} />
          </button>
          <button
            type="button"
            className={`${styles.toolBtn} ${wordWrap ? styles.active : ''}`}
            onClick={() => setWordWrap((v) => !v)}
            title="Toggle Word Wrap"
          >
            <WrapText size={13.5} />
          </button>
        </div>
      </div>

      {findOpen && (
        <div className={styles.findBar}>
          <input
            type="text"
            className={styles.findInput}
            placeholder="Find..."
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            autoFocus
          />
          <input
            type="text"
            className={styles.findInput}
            placeholder="Replace with..."
            value={replaceQuery}
            onChange={(e) => setReplaceQuery(e.target.value)}
          />
          <button type="button" className={styles.actionBtn} onClick={handleReplaceAll}>
            Replace All
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => setFindOpen(false)}
          >
            <X size={13} />
          </button>
        </div>
      )}

      <div className={styles.editorArea}>
        {previewMd ? (
          <div className={styles.previewPane}>
            {activeDoc.content.split('\n').map((line, i) => {
              if (line.startsWith('### ')) return <h3 key={i}>{line.slice(4)}</h3>;
              if (line.startsWith('## ')) return <h2 key={i}>{line.slice(3)}</h2>;
              if (line.startsWith('# ')) return <h1 key={i}>{line.slice(2)}</h1>;
              if (line.startsWith('- ') || line.startsWith('* ')) {
                return (
                  <ul key={i} style={{ margin: '2px 0' }}>
                    <li>{line.slice(2).replace(/\*\*(.*?)\*\*/g, '$1')}</li>
                  </ul>
                );
              }
              if (!line.trim()) return <div key={i} style={{ height: 8 }} />;
              return <p key={i}>{line.replace(/\*\*(.*?)\*\*/g, '$1')}</p>;
            })}
          </div>
        ) : (
          <>
            <div ref={gutterRef} className={styles.gutter} aria-hidden="true">
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              ref={textareaRef}
              className={[
                styles.textarea,
                monoFont ? styles.mono : styles.sans,
                !wordWrap ? styles.nowrap : '',
              ]
                .filter(Boolean)
                .join(' ')}
              value={activeDoc.content}
              placeholder="Start typing..."
              spellCheck={!monoFont}
              onChange={(e) => {
                const val = e.target.value;
                setDocs((prev) =>
                  prev.map((d) => (d.id === activeDoc.id ? { ...d, content: val } : d))
                );
                updateCursor();
              }}
              onClick={updateCursor}
              onKeyUp={updateCursor}
              onScroll={() => {
                if (gutterRef.current && textareaRef.current) {
                  gutterRef.current.scrollTop = textareaRef.current.scrollTop;
                }
              }}
            />
          </>
        )}
      </div>

      <div className={styles.statusbar}>
        <div className={styles.statusGroup}>
          <span>{activeDoc.path ?? 'Unsaved Document'}</span>
        </div>
        <div className={styles.statusGroup}>
          <span>
            Ln {cursorPos.line}, Col {cursorPos.col}
          </span>
          <span>{wordCount} words</span>
          <span>{activeDoc.content.length} chars</span>
        </div>
      </div>

      {pickerMode === 'open' && (
        <div className={styles.modalBackdrop} onClick={() => setPickerMode(null)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <span>Open File from VFS</span>
              <button type="button" onClick={() => setPickerMode(null)}>
                <X size={15} />
              </button>
            </div>
            <div className={styles.fileList}>
              {editableFiles.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={styles.fileRow}
                  onClick={() => handleOpenVfsFile(f.id)}
                >
                  <span>{getBaseName(f.path)}</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{f.path}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {pickerMode === 'saveAs' && (
        <div className={styles.modalBackdrop} onClick={() => setPickerMode(null)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <span>Save Document As</span>
              <button type="button" onClick={() => setPickerMode(null)}>
                <X size={15} />
              </button>
            </div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Destination Folder
              <select
                value={saveFolderPath}
                onChange={(e) => setSaveFolderPath(e.target.value)}
                style={{
                  width: '100%',
                  marginTop: 5,
                  padding: '6px 8px',
                  borderRadius: 7,
                  background: 'var(--surface-input)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 12,
                }}
              >
                {folders.map((f) => (
                  <option key={f.id} value={f.path}>
                    {f.path}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              File Name
              <input
                type="text"
                value={saveFileName}
                onChange={(e) => setSaveFileName(e.target.value)}
                style={{
                  width: '100%',
                  marginTop: 5,
                  padding: '6px 8px',
                  borderRadius: 7,
                  background: 'var(--surface-input)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 12,
                }}
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button type="button" className={styles.actionBtn} onClick={() => setPickerMode(null)}>
                Cancel
              </button>
              <button type="button" className={styles.primaryBtn} onClick={handleConfirmSaveAs}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
