import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { APP_LIST } from '../../constants/apps';
import { useOS } from '../../context/OSContext';
import { AppIcon } from './AppIcon';
import styles from './AppLauncher.module.css';

export const AppLauncher: React.FC = () => {
  const { launcherOpen, setLauncherOpen, openApp } = useOS();
  const [filter, setFilter] = useState('');

  useEffect(() => {
    if (launcherOpen) setFilter('');
  }, [launcherOpen]);

  if (!launcherOpen) return null;

  const q = filter.trim().toLowerCase();
  const filtered = APP_LIST.filter(
    (a) =>
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q) ||
      a.description.toLowerCase().includes(q)
  );

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-label="Application Launcher"
      onClick={(e) => {
        if (e.target === e.currentTarget) setLauncherOpen(false);
      }}
    >
      <div className={styles.searchBox} onClick={(e) => e.stopPropagation()}>
        <Search size={16} color="var(--text-muted)" />
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Filter applications..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && filtered.length > 0) {
              openApp(filtered[0].id);
            } else if (e.key === 'Escape') {
              setLauncherOpen(false);
            }
          }}
          autoFocus
        />
      </div>

      <div className={styles.grid}>
        {filtered.map((app) => (
          <button
            key={app.id}
            type="button"
            className={styles.tile}
            onClick={() => openApp(app.id)}
          >
            <AppIcon appId={app.id} size={58} />
            <div style={{ textAlign: 'center' }}>
              <div className={styles.tileName}>{app.name}</div>
              <div className={styles.tileCat}>{app.category}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
