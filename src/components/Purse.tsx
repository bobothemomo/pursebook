import React from 'react';

/** The Pursebook mark: an open book closed by the clasp of a purse. */
export const PurseMark: React.FC<{ className?: string; body?: string; clasp?: string }> = ({
  className = 'w-9 h-9',
  body = 'var(--color-blue-600)',
  clasp = 'var(--color-coin)',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path fill={body} d="M30.6 25H14.2C8.4 28.4 4.6 35.6 4.6 43.4c0 6.3 3.4 9.9 9.4 9.9 6.2 0 11.9.9 16.6 4.7z" />
    <path fill={body} d="M33.4 25h16.4c5.8 3.4 9.6 10.6 9.6 18.4 0 6.3-3.4 9.9-9.4 9.9-6.2 0-11.9.9-16.6 4.7z" />
    <path fill="none" stroke={clasp} strokeWidth="4.4" strokeLinecap="round" d="M13.5 19.8h37" />
    <circle fill={clasp} cx="27.6" cy="11.6" r="4.9" />
    <circle fill={clasp} cx="36.4" cy="11.6" r="4.9" />
  </svg>
);

/**
 * The big purse on the home screen. level is how full it is, from 0 to 1:
 * the part of the month's money that is still there.
 */
export const PursePanel: React.FC<{ level: number; children: React.ReactNode }> = ({ level, children }) => {
  const full = Math.max(0, Math.min(1, level));
  const top = full > 0 ? 226 - full * 176 : 240;

  return (
    <div className="relative w-full">
      <svg viewBox="0 0 360 236" className="w-full h-auto block" aria-hidden="true">
        <defs>
          <clipPath id="purse-body">
            <path d="M36 44h288c22 8 34 44 34 84 0 62-28 104-84 104H86C30 232 2 190 2 128c0-40 12-76 34-84z" />
          </clipPath>
        </defs>
        <g clipPath="url(#purse-body)">
          <rect width="360" height="236" fill="var(--color-blue-700)" />
          <g style={{ transform: `translateY(${top}px)`, transition: 'transform 700ms cubic-bezier(.2,.8,.2,1)' }}>
            <path fill="var(--color-blue-500)" d="M0 8c60-14 120 10 180 2s120-14 180 0v240H0z" />
          </g>
        </g>
        <path d="M30 38h300" fill="none" stroke="var(--color-coin)" strokeWidth="11" strokeLinecap="round" />
        <circle cx="168" cy="17" r="13" fill="var(--color-coin)" />
        <circle cx="192" cy="17" r="13" fill="var(--color-coin)" />
        <circle cx="192" cy="17" r="13" fill="none" stroke="var(--color-blue-800)" strokeOpacity=".35" strokeWidth="1.5" />
      </svg>
      <div className="absolute inset-x-0 top-[24%] bottom-[8%] px-9 flex flex-col items-center justify-center text-center text-white">
        {children}
      </div>
    </div>
  );
};
