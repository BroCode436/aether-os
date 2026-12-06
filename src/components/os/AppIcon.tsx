import React from 'react';
import { AppId } from '../../types/os';

interface AppIconProps {
  appId: AppId;
  size?: number;
  className?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({ appId, size = 36, className }) => {
  switch (appId) {
    case 'explorer':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="icon-files-bg" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
            <linearGradient id="icon-files-front" x1="8" y1="17" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="100%" stopColor="#60a5fa" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="40" height="40" rx="10" fill="url(#icon-files-bg)" />
          <path
            d="M10 15.5C10 14.1193 11.1193 13 12.5 13H20.2C20.95 13 21.66 13.34 22.13 13.92L23.8 16H35.5C36.8807 16 38 17.1193 38 18.5V21H10V15.5Z"
            fill="rgba(255,255,255,0.28)"
          />
          <rect x="10" y="18" width="28" height="17" rx="3.5" fill="url(#icon-files-front)" />
          <rect x="15" y="24" width="10" height="2" rx="1" fill="rgba(15,23,42,0.3)" />
        </svg>
      );

    case 'terminal':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="icon-term-bg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#090d16" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="40" height="40" rx="10" fill="url(#icon-term-bg)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
          <path
            d="M14 18L21 24L14 30"
            stroke="#38bdf8"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="24" y1="30" x2="34" y2="30" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'editor':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="icon-edit-bg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#4338ca" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="40" height="40" rx="10" fill="url(#icon-edit-bg)" />
          <rect x="12" y="11" width="24" height="26" rx="3" fill="rgba(255,255,255,0.92)" />
          <line x1="16.5" y1="17.5" x2="31.5" y2="17.5" stroke="#4338ca" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="16.5" y1="23" x2="29" y2="23" stroke="#64748b" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="16.5" y1="28.5" x2="25" y2="28.5" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'music':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="icon-music-bg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="100%" stopColor="#be123c" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="40" height="40" rx="10" fill="url(#icon-music-bg)" />
          <path
            d="M20 31.5V16.5L34 14V29"
            stroke="#ffffff"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16.5" cy="32.5" r="4" fill="#ffffff" />
          <circle cx="30.5" cy="30" r="4" fill="#ffffff" />
        </svg>
      );

    case 'calculator':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="icon-calc-bg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="40" height="40" rx="10" fill="url(#icon-calc-bg)" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
          <rect x="11" y="10" width="26" height="8" rx="2" fill="rgba(255,255,255,0.18)" />
          <circle cx="15" cy="24" r="2.6" fill="#cbd5e1" />
          <circle cx="24" cy="24" r="2.6" fill="#cbd5e1" />
          <circle cx="33" cy="24" r="2.6" fill="#f59e0b" />
          <circle cx="15" cy="33" r="2.6" fill="#cbd5e1" />
          <circle cx="24" cy="33" r="2.6" fill="#cbd5e1" />
          <circle cx="33" cy="33" r="2.6" fill="#f59e0b" />
        </svg>
      );

    case 'browser':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="icon-browser-bg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#2563eb" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="40" height="40" rx="10" fill="url(#icon-browser-bg)" />
          <circle cx="24" cy="24" r="13" stroke="rgba(255,255,255,0.85)" strokeWidth="2.2" />
          <ellipse cx="24" cy="24" rx="6.5" ry="13" stroke="rgba(255,255,255,0.75)" strokeWidth="1.8" />
          <line x1="11" y1="24" x2="37" y2="24" stroke="rgba(255,255,255,0.8)" strokeWidth="1.8" />
          <path d="M26.5 21.5L29 19L26.5 26.5L19 29L21.5 21.5Z" fill="#ffffff" />
        </svg>
      );

    case 'monitor':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="icon-mon-bg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="40" height="40" rx="10" fill="url(#icon-mon-bg)" />
          <path
            d="M10 26H16L20 15L26 33L30 22L33 26H38"
            stroke="#ffffff"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'settings':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="icon-set-bg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="40" height="40" rx="10" fill="url(#icon-set-bg)" />
          <circle cx="24" cy="24" r="10.5" stroke="#e2e8f0" strokeWidth="3.2" strokeDasharray="4.2 3.2" />
          <circle cx="24" cy="24" r="5" fill="#94a3b8" stroke="#f8fafc" strokeWidth="2" />
        </svg>
      );
  }
};
