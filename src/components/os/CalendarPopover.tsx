import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import styles from './CalendarPopover.module.css';

export const CalendarPopover: React.FC = () => {
  const { settings, calendarOpen, setCalendarOpen } = useOS();
  const [now, setNow] = useState(() => new Date());
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!calendarOpen) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [calendarOpen]);

  useEffect(() => {
    if (!calendarOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        const topbar = document.querySelector('header[role="banner"]');
        if (topbar && topbar.contains(e.target as Node)) return;
        setCalendarOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [calendarOpen, setCalendarOpen]);

  if (!calendarOpen) return null;

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev = new Date(year, month, 0).getDate();

  const cells: Array<{ day: number; outside: boolean; isToday: boolean }> = [];
  for (let i = firstDay - 1; i >= 0; i--) {
    cells.push({ day: daysInPrev - i, outside: true, isToday: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const isToday =
      d === now.getDate() && month === now.getMonth() && year === now.getFullYear();
    cells.push({ day: d, outside: false, isToday });
  }
  while (cells.length < 42) {
    cells.push({ day: cells.length - (firstDay + daysInMonth) + 1, outside: true, isToday: false });
  }

  return (
    <div ref={ref} className={styles.popover} role="dialog" aria-label="Calendar">
      <div>
        <div className={styles.clockBig}>
          {now.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: !settings.clock24Hour,
          })}
        </div>
        <div className={styles.dateFull}>
          {now.toLocaleDateString([], {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}
        </div>
      </div>

      <div className={styles.monthHeader}>
        <span>
          {viewMonth.toLocaleDateString([], { month: 'long', year: 'numeric' })}
        </span>
        <div style={{ display: 'flex', gap: 2 }}>
          <button
            type="button"
            className={styles.navBtn}
            onClick={() => setViewMonth(new Date(year, month - 1, 1))}
            aria-label="Previous Month"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            className={styles.navBtn}
            onClick={() => setViewMonth(new Date(year, month + 1, 1))}
            aria-label="Next Month"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className={styles.calGrid}>
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => (
          <div key={w} className={styles.weekday}>
            {w}
          </div>
        ))}
        {cells.map((c, idx) => (
          <div
            key={idx}
            className={`${styles.dayCell} ${c.outside ? styles.outside : ''} ${
              c.isToday ? styles.today : ''
            }`}
          >
            {c.day}
          </div>
        ))}
      </div>
    </div>
  );
};
