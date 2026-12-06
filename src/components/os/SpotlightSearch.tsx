import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Moon, Search, Sparkles, Sun } from 'lucide-react';
import { APP_LIST } from '../../constants/apps';
import { useOS } from '../../context/OSContext';
import { AppIcon } from './AppIcon';
import { VfsIcon } from './VfsIcon';
import styles from './SpotlightSearch.module.css';

interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  kind: 'Math' | 'App' | 'File' | 'Action';
  icon: React.ReactNode;
  run: () => void;
}

function tryEvalSimpleMath(raw: string): string | null {
  const cleaned = raw.trim();
  if (!/^[\d\s+\-*/().%]+$/.test(cleaned)) return null;
  if (!/[+\-*/%]/.test(cleaned)) return null;
  try {
    // Safe token parser for basic arithmetic
    const tokens = cleaned.match(/\d+(\.\d+)?|[+\-*/()%]/g);
    if (!tokens) return null;
    let idx = 0;
    const parseExpr = (): number => {
      let left = parseTerm();
      while (tokens[idx] === '+' || tokens[idx] === '-') {
        const op = tokens[idx++];
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };
    const parseTerm = (): number => {
      let left = parseFactor();
      while (tokens[idx] === '*' || tokens[idx] === '/' || tokens[idx] === '%') {
        const op = tokens[idx++];
        const right = parseFactor();
        if (op === '*') left *= right;
        else if (op === '/') {
          if (right === 0) throw new Error('div0');
          left /= right;
        } else left %= right;
      }
      return left;
    };
    const parseFactor = (): number => {
      if (tokens[idx] === '(') {
        idx++;
        const v = parseExpr();
        if (tokens[idx] === ')') idx++;
        return v;
      }
      if (tokens[idx] === '-') {
        idx++;
        return -parseFactor();
      }
      const num = parseFloat(tokens[idx++]);
      if (!Number.isFinite(num)) throw new Error('nan');
      return num;
    };
    const val = parseExpr();
    if (idx < tokens.length || !Number.isFinite(val)) return null;
    return String(Math.round(val * 1e8) / 1e8);
  } catch {
    return null;
  }
}

export const SpotlightSearch: React.FC = () => {
  const {
    spotlightOpen,
    setSpotlightOpen,
    vfsNodes,
    settings,
    updateSettings,
    openApp,
    openVfsNode,
    tidyDesktopIcons,
  } = useOS();

  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (spotlightOpen) {
      setQuery('');
      setSelectedIdx(0);
    }
  }, [spotlightOpen]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchResult[] = [];

    // Instant math
    if (q) {
      const mathResult = tryEvalSimpleMath(query);
      if (mathResult !== null) {
        list.push({
          id: 'math-eval',
          title: `= ${mathResult}`,
          subtitle: `Copy or open Calculator (${query.trim()})`,
          kind: 'Math',
          icon: <Calculator size={22} color="var(--accent)" />,
          run: () => {
            navigator.clipboard?.writeText(mathResult).catch(() => {});
            openApp('calculator');
          },
        });
      }
    }

    // Applications
    for (const app of APP_LIST) {
      if (
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q)
      ) {
        list.push({
          id: `app-${app.id}`,
          title: app.name,
          subtitle: app.description,
          kind: 'App',
          icon: <AppIcon appId={app.id} size={26} />,
          run: () => openApp(app.id),
        });
      }
    }

    // System Actions
    const actions: SearchResult[] = [
      {
        id: 'act-theme',
        title: settings.theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        subtitle: 'Toggle system appearance mode',
        kind: 'Action',
        icon:
          settings.theme === 'dark' ? (
            <Sun size={20} color="#f59e0b" />
          ) : (
            <Moon size={20} color="#6366f1" />
          ),
        run: () => {
          updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
          setSpotlightOpen(false);
        },
      },
      {
        id: 'act-tidy',
        title: 'Clean Up Desktop Icons',
        subtitle: 'Align all desktop icons neatly to the grid',
        kind: 'Action',
        icon: <Sparkles size={20} color="var(--accent)" />,
        run: () => {
          tidyDesktopIcons();
          setSpotlightOpen(false);
        },
      },
    ];

    for (const act of actions) {
      if (!q || act.title.toLowerCase().includes(q) || act.subtitle.toLowerCase().includes(q)) {
        list.push(act);
      }
    }

    // VFS Files & Folders
    if (q) {
      const vfsMatches = vfsNodes
        .filter(
          (n) =>
            n.path !== '/' &&
            !n.path.startsWith('/Trash/') &&
            (n.name.toLowerCase().includes(q) || n.path.toLowerCase().includes(q))
        )
        .slice(0, 12);

      for (const node of vfsMatches) {
        list.push({
          id: `vfs-${node.id}`,
          title: node.name,
          subtitle: node.path,
          kind: 'File',
          icon: <VfsIcon node={node} size={24} />,
          run: () => openVfsNode(node),
        });
      }
    }

    return list;
  }, [
    openApp,
    openVfsNode,
    query,
    setSpotlightOpen,
    settings.theme,
    tidyDesktopIcons,
    updateSettings,
    vfsNodes,
  ]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!spotlightOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) =>
        results.length === 0 ? 0 : (i - 1 + results.length) % results.length
      );
    } else if (e.key === 'Enter' && results[selectedIdx]) {
      e.preventDefault();
      results[selectedIdx].run();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSpotlightOpen(false);
    }
  };

  return (
    <div
      className={styles.backdrop}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) setSpotlightOpen(false);
      }}
    >
      <div className={styles.panel} role="dialog" aria-label="Global Search">
        <div className={styles.inputRow}>
          <Search size={18} color="var(--text-muted)" />
          <input
            type="text"
            className={styles.input}
            placeholder="Search apps, files, commands, or calculate..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
          />
          <span className={styles.escBadge}>ESC</span>
        </div>

        <div className={styles.results}>
          {results.length === 0 ? (
            <div className={styles.empty}>No matching applications or files found.</div>
          ) : (
            results.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`${styles.resultItem} ${idx === selectedIdx ? styles.selected : ''}`}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={item.run}
              >
                {item.icon}
                <div className={styles.resultInfo}>
                  <div className={styles.resultTitle}>{item.title}</div>
                  <div className={styles.resultSub}>{item.subtitle}</div>
                </div>
                <span className={styles.kindTag}>{item.kind}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
