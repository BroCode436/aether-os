import React from 'react';
import { X } from 'lucide-react';
import { useOS } from '../../context/OSContext';

export const AboutModal: React.FC = () => {
  const { aboutOpen, setAboutOpen, vfsNodes, windows } = useOS();

  if (!aboutOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10030,
        background: 'rgba(0,0,0,0.42)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) setAboutOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-label="About AetherOS"
        style={{
          width: 340,
          borderRadius: 16,
          background: 'var(--surface-popover)',
          border: '1px solid var(--border-default)',
          boxShadow: 'var(--shadow-window-focused)',
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 10,
          position: 'relative',
        }}
      >
        <button
          type="button"
          aria-label="Close"
          onClick={() => setAboutOpen(false)}
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            color: 'var(--text-muted)',
          }}
        >
          <X size={16} />
        </button>

        <div
          style={{
            width: 54,
            height: 54,
            borderRadius: 16,
            background: 'conic-gradient(from 210deg, var(--accent), #a78bfa, #06b6d4, var(--accent))',
            boxShadow: '0 8px 24px var(--accent-medium)',
            marginTop: 4,
          }}
        />
        <div style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em' }}>
          AetherOS
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          Version 1.0.0 · Browser Desktop Environment
        </div>

        <div
          style={{
            width: '100%',
            marginTop: 6,
            padding: 12,
            borderRadius: 10,
            background: 'var(--surface-input)',
            border: '1px solid var(--border-subtle)',
            fontSize: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Virtual Filesystem</span>
            <span>IndexedDB ({vfsNodes.length} nodes)</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Active Windows</span>
            <span>{windows.length}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Resolution</span>
            <span>
              {window.innerWidth} × {window.innerHeight}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
