import React, { useEffect, useRef } from 'react';
import {
  Activity,
  BellOff,
  Eye,
  Image as ImageIcon,
  Moon,
  Settings,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ACCENT_COLORS } from '../../constants/apps';
import { WALLPAPERS } from '../../constants/wallpapers';
import { useOS } from '../../context/OSContext';
import styles from './ControlCenter.module.css';

export const ControlCenter: React.FC = () => {
  const {
    isOnline,
    browserOnline,
    settings,
    updateSettings,
    controlCenterOpen,
    setControlCenterOpen,
    openApp,
  } = useOS();

  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!controlCenterOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        const topbar = document.querySelector('header[role="banner"]');
        if (topbar && topbar.contains(e.target as Node)) return;
        setControlCenterOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [controlCenterOpen, setControlCenterOpen]);

  if (!controlCenterOpen) return null;

  const builtInWallpapers = WALLPAPERS.filter((w) => w.id !== 'custom');
  const cycleWallpaper = () => {
    const idx = builtInWallpapers.findIndex((w) => w.id === settings.wallpaperId);
    const next = builtInWallpapers[(idx + 1) % builtInWallpapers.length];
    updateSettings({ wallpaperId: next.id });
  };

  return (
    <div ref={ref} className={styles.panel} role="dialog" aria-label="Control Center">
      <div className={styles.tileGrid}>
        <button
          type="button"
          className={`${styles.tile} ${isOnline ? styles.active : ''}`}
          onClick={() => updateSettings({ wifiEnabled: !settings.wifiEnabled })}
        >
          <div className={styles.tileIcon}>
            {isOnline ? <Wifi size={15} /> : <WifiOff size={15} />}
          </div>
          <div>
            <div className={styles.tileTitle}>Internet</div>
            <div className={styles.tileSub}>
              {!browserOnline
                ? 'No Link'
                : settings.wifiEnabled
                ? 'Connected'
                : 'Wi-Fi Off'}
            </div>
          </div>
        </button>

        <button
          type="button"
          className={`${styles.tile} ${settings.theme === 'dark' ? styles.active : ''}`}
          onClick={() =>
            updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
        >
          <div className={styles.tileIcon}>
            {settings.theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
          </div>
          <div>
            <div className={styles.tileTitle}>Theme</div>
            <div className={styles.tileSub}>
              {settings.theme === 'dark' ? 'Dark Glass' : 'Light Frost'}
            </div>
          </div>
        </button>

        <button
          type="button"
          className={`${styles.tile} ${settings.doNotDisturb ? styles.active : ''}`}
          onClick={() => updateSettings({ doNotDisturb: !settings.doNotDisturb })}
        >
          <div className={styles.tileIcon}>
            <BellOff size={15} />
          </div>
          <div>
            <div className={styles.tileTitle}>Focus</div>
            <div className={styles.tileSub}>
              {settings.doNotDisturb ? 'DND On' : 'Alerts On'}
            </div>
          </div>
        </button>

        <button
          type="button"
          className={`${styles.tile} ${settings.showDesktopIcons ? styles.active : ''}`}
          onClick={() =>
            updateSettings({ showDesktopIcons: !settings.showDesktopIcons })
          }
        >
          <div className={styles.tileIcon}>
            <Eye size={15} />
          </div>
          <div>
            <div className={styles.tileTitle}>Desktop</div>
            <div className={styles.tileSub}>
              {settings.showDesktopIcons ? 'Icons Visible' : 'Icons Hidden'}
            </div>
          </div>
        </button>

        <button type="button" className={styles.tile} onClick={cycleWallpaper}>
          <div className={styles.tileIcon}>
            <ImageIcon size={15} />
          </div>
          <div>
            <div className={styles.tileTitle}>Backdrop</div>
            <div className={styles.tileSub}>Next Wallpaper</div>
          </div>
        </button>

        <button
          type="button"
          className={styles.tile}
          onClick={() => openApp('monitor')}
        >
          <div className={styles.tileIcon}>
            <Activity size={15} />
          </div>
          <div>
            <div className={styles.tileTitle}>Activity</div>
            <div className={styles.tileSub}>Network & Tasks</div>
          </div>
        </button>
      </div>

      <div className={styles.box}>
        <div className={styles.boxLabel}>
          <span>System Volume</span>
          <span>{settings.isMuted ? 'Muted' : `${settings.volume}%`}</span>
        </div>
        <div className={styles.sliderRow}>
          <button
            type="button"
            onClick={() => updateSettings({ isMuted: !settings.isMuted })}
            aria-label="Toggle Mute"
          >
            {settings.isMuted || settings.volume === 0 ? (
              <VolumeX size={16} />
            ) : (
              <Volume2 size={16} />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={settings.isMuted ? 0 : settings.volume}
            style={{ flex: 1, accentColor: 'var(--accent)' }}
            onChange={(e) =>
              updateSettings({ volume: Number(e.target.value), isMuted: false })
            }
          />
        </div>
      </div>

      <div className={styles.box}>
        <div className={styles.boxLabel}>
          <span>Accent Color</span>
        </div>
        <div className={styles.swatches}>
          {ACCENT_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.name}
              className={`${styles.swatch} ${
                settings.accentColor.toLowerCase() === c.value.toLowerCase()
                  ? styles.active
                  : ''
              }`}
              style={{ background: c.value }}
              onClick={() => updateSettings({ accentColor: c.value })}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        className={styles.footerBtn}
        onClick={() => openApp('settings')}
      >
        <Settings size={14} />
        <span>All System Settings...</span>
      </button>
    </div>
  );
};
