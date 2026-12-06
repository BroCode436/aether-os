import React, { useEffect, useState } from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { AppIcon } from '../../components/os/AppIcon';
import { APPS } from '../../constants/apps';
import { useOS } from '../../context/OSContext';
import { fetchPublicIp, measureLatencyMs } from '../../services/network';
import { formatBytes } from '../../services/vfs';
import { WindowInstance } from '../../types/os';
import styles from './ActivityMonitor.module.css';

interface ActivityMonitorProps {
  win: WindowInstance;
}

export const ActivityMonitor: React.FC<ActivityMonitorProps> = () => {
  const {
    isOnline,
    settings,
    updateSettings,
    windows,
    vfsNodes,
    focusWindow,
    closeWindow,
  } = useOS();

  const [publicIp, setPublicIp] = useState<string>('—');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [testingNet, setTestingNet] = useState(false);

  const totalBytes = vfsNodes.reduce((sum, n) => sum + n.size, 0);
  const folderCount = vfsNodes.filter((n) => n.type === 'folder').length;
  const fileCount = vfsNodes.filter((n) => n.type === 'file').length;
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;

  const runNetworkCheck = async () => {
    if (!isOnline) {
      setPublicIp('Offline');
      setLatencyMs(null);
      return;
    }
    setTestingNet(true);
    try {
      const [ip, ms] = await Promise.all([
        fetchPublicIp().catch(() => 'Unavailable'),
        measureLatencyMs('https://api.github.com').catch(() => -1),
      ]);
      setPublicIp(ip);
      setLatencyMs(ms >= 0 ? ms : null);
    } finally {
      setTestingNet(false);
    }
  };

  useEffect(() => {
    runNetworkCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  return (
    <div className={styles.monitor}>
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Open Windows</span>
          <span className={styles.statValue}>{windows.length}</span>
          <span className={styles.statSub}>
            {windows.filter((w) => w.isMinimized).length} minimized
          </span>
        </div>

        <div className={styles.statCard}>
          <span className={styles.statLabel}>VFS Storage</span>
          <span className={styles.statValue}>{formatBytes(totalBytes)}</span>
          <span className={styles.statSub}>
            {fileCount} files · {folderCount} folders
          </span>
        </div>

        <div className={styles.statCard}>
          <span className={styles.statLabel}>Host Hardware</span>
          <span className={styles.statValue}>{cores} Threads</span>
          <span className={styles.statSub}>
            {isOnline
              ? latencyMs !== null
                ? `Net ${latencyMs} ms`
                : 'Online'
              : 'Network Offline'}
          </span>
        </div>
      </div>

      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            {isOnline ? <Wifi size={14} color="var(--success)" /> : <WifiOff size={14} color="var(--danger)" />}
            Internet & Network
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={styles.btn}
              onClick={() => updateSettings({ wifiEnabled: !settings.wifiEnabled })}
            >
              {settings.wifiEnabled ? 'Disconnect Wi-Fi' : 'Connect Wi-Fi'}
            </button>
            <button
              type="button"
              className={styles.btn}
              disabled={testingNet || !isOnline}
              onClick={runNetworkCheck}
            >
              <RefreshCw size={12} />
              <span>{testingNet ? 'Testing...' : 'Test Ping'}</span>
            </button>
          </div>
        </div>
        <div className={styles.netGrid}>
          <div className={styles.netInfo}>
            <span>
              <strong>Status:</strong> {isOnline ? 'Connected to Internet' : 'Offline'}
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              <strong>Public IP:</strong> {publicIp}
            </span>
          </div>
          <div className={styles.netInfo}>
            <span>
              <strong>Latency (HTTPS):</strong> {latencyMs !== null ? `${latencyMs} ms` : '—'}
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              <strong>Storage Engine:</strong> IndexedDB (aether_os_db)
            </span>
          </div>
        </div>
      </div>

      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <span>Running Applications</span>
        </div>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Application</th>
              <th>State</th>
              <th>Geometry</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {windows.map((w) => {
              const app = APPS[w.appId];
              return (
                <tr key={w.id}>
                  <td>
                    <div className={styles.appCell}>
                      <AppIcon appId={w.appId} size={18} />
                      <span>{app?.name ?? w.title}</span>
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>
                    {w.isMinimized ? 'Minimized' : w.isMaximized ? 'Maximized' : 'Active'}
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>
                    {Math.round(w.bounds.width)}×{Math.round(w.bounds.height)}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      <button
                        type="button"
                        className={styles.btn}
                        onClick={() => focusWindow(w.id)}
                      >
                        Focus
                      </button>
                      <button
                        type="button"
                        className={styles.dangerBtn}
                        onClick={() => closeWindow(w.id)}
                      >
                        Quit
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
