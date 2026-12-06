import React, { useEffect, useRef } from 'react';
import { Bell, BellOff, Info, X } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { AppIcon } from './AppIcon';
import styles from './NotificationCenter.module.css';

function formatTimeAgo(ts: number): string {
  const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diff < 10) return 'Just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const NotificationCenter: React.FC = () => {
  const {
    settings,
    updateSettings,
    notifications,
    toasts,
    notificationsOpen,
    setNotificationsOpen,
    markAllNotificationsRead,
    dismissNotification,
    clearNotifications,
  } = useOS();

  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (notificationsOpen) {
      markAllNotificationsRead();
    }
  }, [notificationsOpen, markAllNotificationsRead]);

  useEffect(() => {
    if (!notificationsOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        const topbar = document.querySelector('header[role="banner"]');
        if (topbar && topbar.contains(e.target as Node)) return;
        setNotificationsOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [notificationsOpen, setNotificationsOpen]);

  return (
    <>
      {toasts.length > 0 && !notificationsOpen && (
        <div className={styles.toastStack} aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={styles.toast}>
              {toast.appId ? (
                <AppIcon appId={toast.appId} size={24} />
              ) : (
                <Info size={18} color="var(--accent)" />
              )}
              <div className={styles.cardBody}>
                <div className={styles.cardTitle}>
                  <span>{toast.title}</span>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => dismissNotification(toast.id)}
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <X size={13} />
                  </button>
                </div>
                <div className={styles.cardMsg}>{toast.message}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {notificationsOpen && (
        <aside ref={drawerRef} className={styles.drawer} aria-label="Notification Center">
          <div className={styles.header}>
            <span className={styles.title}>Notifications</span>
            <div className={styles.headerActions}>
              <button
                type="button"
                className={`${styles.pillBtn} ${settings.doNotDisturb ? styles.active : ''}`}
                onClick={() => updateSettings({ doNotDisturb: !settings.doNotDisturb })}
                title="Do Not Disturb"
              >
                <BellOff size={12} />
                <span>DND</span>
              </button>
              {notifications.length > 0 && (
                <button type="button" className={styles.pillBtn} onClick={clearNotifications}>
                  Clear All
                </button>
              )}
            </div>
          </div>

          <div className={styles.list}>
            {notifications.length === 0 ? (
              <div className={styles.empty}>
                <Bell size={28} strokeWidth={1.4} />
                <span>No notifications</span>
              </div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className={styles.card}>
                  {n.appId ? (
                    <AppIcon appId={n.appId} size={24} />
                  ) : (
                    <Info size={18} color="var(--accent)" />
                  )}
                  <div className={styles.cardBody}>
                    <div className={styles.cardTitle}>
                      <span>{n.title}</span>
                      <button
                        type="button"
                        aria-label="Dismiss"
                        onClick={() => dismissNotification(n.id)}
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                    <div className={styles.cardMsg}>{n.message}</div>
                    <div className={styles.cardTime}>{formatTimeAgo(n.timestamp)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      )}
    </>
  );
};
