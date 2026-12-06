import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Image as ImageIcon,
  Keyboard,
  Layout,
  Palette,
  RotateCcw,
  Upload,
  Volume2,
} from 'lucide-react';
import { ACCENT_COLORS } from '../../constants/apps';
import { WALLPAPERS } from '../../constants/wallpapers';
import { useOS } from '../../context/OSContext';
import { estimateStorageUsage } from '../../services/db';
import { formatBytes } from '../../services/vfs';
import { WindowInstance } from '../../types/os';
import styles from './Settings.module.css';

interface SettingsProps {
  win: WindowInstance;
}

type Section = 'appearance' | 'wallpaper' | 'desktop' | 'sound' | 'system';

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string }> = ({
  checked,
  onChange,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    className={`${styles.switch} ${checked ? styles.on : ''}`}
    onClick={() => onChange(!checked)}
  >
    <span className={styles.switchKnob} />
  </button>
);

export const Settings: React.FC<SettingsProps> = ({ win }) => {
  const { settings, updateSettings, tidyDesktopIcons, pushNotification, resetOS } = useOS();

  const initialSection = (win.launchData?.section as Section) || 'appearance';
  const [section, setSection] = useState<Section>(initialSection);
  const [storageStats, setStorageStats] = useState<{ vfsCount: number; vfsBytes: number }>({
    vfsCount: 0,
    vfsBytes: 0,
  });
  const [confirmReset, setConfirmReset] = useState(false);

  const wallUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const req = win.launchData?.section as Section | undefined;
    if (req) setSection(req);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.launchData?._nonce]);

  useEffect(() => {
    if (section === 'system') {
      estimateStorageUsage().then(setStorageStats).catch(() => {});
    }
  }, [section]);

  const handleUploadWallpaper = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSettings({
          wallpaperId: 'custom',
          customWallpaperUrl: reader.result,
        });
        pushNotification({
          title: 'Wallpaper Updated',
          message: `Applied custom wallpaper "${file.name}".`,
          appId: 'settings',
          type: 'success',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className={styles.settings}>
      <aside className={styles.sidebar}>
        <button
          type="button"
          className={`${styles.navItem} ${section === 'appearance' ? styles.active : ''}`}
          onClick={() => setSection('appearance')}
        >
          <Palette size={15} />
          <span>Appearance</span>
        </button>
        <button
          type="button"
          className={`${styles.navItem} ${section === 'wallpaper' ? styles.active : ''}`}
          onClick={() => setSection('wallpaper')}
        >
          <ImageIcon size={15} />
          <span>Wallpaper</span>
        </button>
        <button
          type="button"
          className={`${styles.navItem} ${section === 'desktop' ? styles.active : ''}`}
          onClick={() => setSection('desktop')}
        >
          <Layout size={15} />
          <span>Desktop & Dock</span>
        </button>
        <button
          type="button"
          className={`${styles.navItem} ${section === 'sound' ? styles.active : ''}`}
          onClick={() => setSection('sound')}
        >
          <Volume2 size={15} />
          <span>Sound & Focus</span>
        </button>
        <button
          type="button"
          className={`${styles.navItem} ${section === 'system' ? styles.active : ''}`}
          onClick={() => setSection('system')}
        >
          <Keyboard size={15} />
          <span>Shortcuts & System</span>
        </button>
      </aside>

      <div className={styles.body}>
        {section === 'appearance' && (
          <>
            <div>
              <h2 className={styles.sectionTitle}>Appearance</h2>
              <p className={styles.sectionSub}>
                Configure system theme, accent highlights, and glass translucency.
              </p>
            </div>

            <div className={styles.themeGrid}>
              <button
                type="button"
                className={`${styles.themeCard} ${settings.theme === 'dark' ? styles.active : ''}`}
                onClick={() => updateSettings({ theme: 'dark' })}
              >
                <div
                  className={styles.themePreview}
                  style={{ background: 'linear-gradient(135deg, #0b1020, #161d31)' }}
                >
                  <span
                    style={{
                      width: 28,
                      height: 14,
                      borderRadius: 4,
                      background: 'rgba(255,255,255,0.14)',
                    }}
                  />
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 4,
                      background: settings.accentColor,
                    }}
                  />
                </div>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>Dark Glass</span>
              </button>

              <button
                type="button"
                className={`${styles.themeCard} ${settings.theme === 'light' ? styles.active : ''}`}
                onClick={() => updateSettings({ theme: 'light' })}
              >
                <div
                  className={styles.themePreview}
                  style={{ background: 'linear-gradient(135deg, #e7edf6, #f8fafc)' }}
                >
                  <span
                    style={{
                      width: 28,
                      height: 14,
                      borderRadius: 4,
                      background: 'rgba(15,23,42,0.12)',
                    }}
                  />
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 4,
                      background: settings.accentColor,
                    }}
                  />
                </div>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>Light Frost</span>
              </button>
            </div>

            <div className={styles.group}>
              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Accent Color</div>
                  <div className={styles.rowDesc}>Applied to active controls, selections, and focus rings</div>
                </div>
                <div className={styles.accentRow}>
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
                  <input
                    type="color"
                    aria-label="Custom accent color"
                    value={settings.accentColor}
                    onChange={(e) => updateSettings({ accentColor: e.target.value })}
                    style={{
                      width: 26,
                      height: 26,
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                </div>
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Glass Blur Intensity</div>
                  <div className={styles.rowDesc}>Adjust backdrop blur depth across windows and dock</div>
                </div>
                <div className={styles.segmented}>
                  {(['subtle', 'balanced', 'rich'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`${styles.segBtn} ${
                        settings.glassOpacity === lvl ? styles.active : ''
                      }`}
                      onClick={() => updateSettings({ glassOpacity: lvl })}
                    >
                      {lvl[0].toUpperCase() + lvl.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Reduce Motion</div>
                  <div className={styles.rowDesc}>Minimize window open, close, and snap animations</div>
                </div>
                <Toggle
                  label="Reduce Motion"
                  checked={settings.reduceMotion}
                  onChange={(v) => updateSettings({ reduceMotion: v })}
                />
              </div>
            </div>
          </>
        )}

        {section === 'wallpaper' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <h2 className={styles.sectionTitle}>Wallpaper</h2>
                <p className={styles.sectionSub}>
                  Choose a curated atmospheric backdrop or upload your own image.
                </p>
              </div>
              <button
                type="button"
                className={styles.btn}
                onClick={() => wallUploadRef.current?.click()}
              >
                <Upload size={14} />
                <span>Upload Image</span>
              </button>
              <input
                ref={wallUploadRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  handleUploadWallpaper(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>

            <div className={styles.wallpaperGrid}>
              {WALLPAPERS.filter((w) => w.id !== 'custom' || settings.customWallpaperUrl).map((w) => {
                const active = settings.wallpaperId === w.id;
                const thumbStyle: React.CSSProperties =
                  w.id === 'custom' && settings.customWallpaperUrl
                    ? { backgroundImage: `url(${settings.customWallpaperUrl})` }
                    : { background: w.background };

                return (
                  <button
                    key={w.id}
                    type="button"
                    className={`${styles.wallCard} ${active ? styles.active : ''}`}
                    onClick={() => updateSettings({ wallpaperId: w.id })}
                  >
                    <div className={styles.wallThumb} style={thumbStyle} />
                    <div className={styles.wallInfo}>
                      <div className={styles.wallName}>{w.name}</div>
                      <div className={styles.wallSub}>{w.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {section === 'desktop' && (
          <>
            <div>
              <h2 className={styles.sectionTitle}>Desktop & Dock</h2>
              <p className={styles.sectionSub}>
                Organize desktop icons, dock proportions, and menu bar clock display.
              </p>
            </div>

            <div className={styles.group}>
              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Show Desktop Icons</div>
                  <div className={styles.rowDesc}>Display items from /home/user/Desktop on wallpaper</div>
                </div>
                <Toggle
                  label="Show Desktop Icons"
                  checked={settings.showDesktopIcons}
                  onChange={(v) => updateSettings({ showDesktopIcons: v })}
                />
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Snap Desktop Icons to Grid</div>
                  <div className={styles.rowDesc}>Automatically align dragged icons to neat columns</div>
                </div>
                <Toggle
                  label="Snap Desktop Icons to Grid"
                  checked={settings.snapIconsToGrid}
                  onChange={(v) => updateSettings({ snapIconsToGrid: v })}
                />
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Align Desktop Icons Now</div>
                  <div className={styles.rowDesc}>Cleanly arrange all icons along the left edge</div>
                </div>
                <button type="button" className={styles.btn} onClick={tidyDesktopIcons}>
                  Clean Up Icons
                </button>
              </div>
            </div>

            <div className={styles.group}>
              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Dock Size</div>
                  <div className={styles.rowDesc}>Adjust icon scale in the application dock</div>
                </div>
                <div className={styles.segmented}>
                  {(['compact', 'medium', 'large'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`${styles.segBtn} ${settings.dockSize === sz ? styles.active : ''}`}
                      onClick={() => updateSettings({ dockSize: sz })}
                    >
                      {sz[0].toUpperCase() + sz.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Dock Hover Magnification</div>
                  <div className={styles.rowDesc}>Lift and scale icons when hovering over the dock</div>
                </div>
                <Toggle
                  label="Dock Magnification"
                  checked={settings.dockMagnification}
                  onChange={(v) => updateSettings({ dockMagnification: v })}
                />
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>24-Hour Clock</div>
                  <div className={styles.rowDesc}>Display menu bar time in 24-hour format</div>
                </div>
                <Toggle
                  label="24-Hour Clock"
                  checked={settings.clock24Hour}
                  onChange={(v) => updateSettings({ clock24Hour: v })}
                />
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Show Seconds in Clock</div>
                  <div className={styles.rowDesc}>Include live seconds ticking in the top menu bar</div>
                </div>
                <Toggle
                  label="Show Seconds"
                  checked={settings.showSeconds}
                  onChange={(v) => updateSettings({ showSeconds: v })}
                />
              </div>
            </div>
          </>
        )}

        {section === 'sound' && (
          <>
            <div>
              <h2 className={styles.sectionTitle}>Sound & Focus</h2>
              <p className={styles.sectionSub}>
                Control master audio output and notification interruptions.
              </p>
            </div>

            <div className={styles.group}>
              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Master Volume ({settings.volume}%)</div>
                  <div className={styles.rowDesc}>Controls Music Player and system audio level</div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.volume}
                  style={{ width: 160, accentColor: 'var(--accent)' }}
                  onChange={(e) =>
                    updateSettings({ volume: Number(e.target.value), isMuted: false })
                  }
                />
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Mute System Audio</div>
                  <div className={styles.rowDesc}>Silence all playback without changing volume level</div>
                </div>
                <Toggle
                  label="Mute Audio"
                  checked={settings.isMuted}
                  onChange={(v) => updateSettings({ isMuted: v })}
                />
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Do Not Disturb</div>
                  <div className={styles.rowDesc}>Suppress popup notification banners while keeping history</div>
                </div>
                <Toggle
                  label="Do Not Disturb"
                  checked={settings.doNotDisturb}
                  onChange={(v) => updateSettings({ doNotDisturb: v })}
                />
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Test Notification</div>
                  <div className={styles.rowDesc}>Preview how notifications appear in the system</div>
                </div>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() =>
                    pushNotification({
                      title: 'Test Notification',
                      message: 'Notifications and toast alerts are working properly.',
                      appId: 'settings',
                      type: 'info',
                    })
                  }
                >
                  <Bell size={13} />
                  <span>Send Test</span>
                </button>
              </div>
            </div>
          </>
        )}

        {section === 'system' && (
          <>
            <div>
              <h2 className={styles.sectionTitle}>Shortcuts & System</h2>
              <p className={styles.sectionSub}>
                Keyboard navigation reference, IndexedDB storage metrics, and workspace reset.
              </p>
            </div>

            <div className={styles.group}>
              {[
                ['Global Search (Spotlight)', 'Ctrl+K / Alt+Space'],
                ['Application Launcher', 'Alt+L'],
                ['Notification Center', 'Alt+N'],
                ['Open File Explorer', 'Alt+E'],
                ['Open Browser', 'Alt+B'],
                ['Open Terminal', 'Alt+T'],
                ['Snap Window Left / Right', 'Alt+← / Alt+→'],
                ['Maximize / Restore Window', 'Alt+Enter'],
                ['Minimize / Close Window', 'Alt+M / Alt+W'],
                ['Cycle Windows', 'Alt+Tab'],
              ].map(([label, keys]) => (
                <div key={label} className={styles.row}>
                  <span className={styles.rowTitle}>{label}</span>
                  <span className={styles.kbd}>{keys}</span>
                </div>
              ))}
            </div>

            <div className={styles.group}>
              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Virtual Filesystem Storage</div>
                  <div className={styles.rowDesc}>
                    {storageStats.vfsCount} objects stored locally in IndexedDB (
                    {formatBytes(storageStats.vfsBytes)})
                  </div>
                </div>
              </div>

              <div className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Factory Reset AetherOS</div>
                  <div className={styles.rowDesc}>
                    Restore default files, settings, and clear open windows from IndexedDB
                  </div>
                </div>
                {confirmReset ? (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className={styles.btn}
                      onClick={() => setConfirmReset(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className={styles.dangerBtn}
                      onClick={() => {
                        setConfirmReset(false);
                        resetOS();
                      }}
                    >
                      Confirm Reset
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    onClick={() => setConfirmReset(true)}
                  >
                    <RotateCcw size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                    Reset OS
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
