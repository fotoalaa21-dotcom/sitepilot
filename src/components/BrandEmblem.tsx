import React from 'react';

interface BrandEmblemProps {
  inverted?: boolean;
  className?: string;
}

export const BrandEmblem: React.FC<BrandEmblemProps> = ({
  inverted = false,
  className = 'w-9 h-7',
}) => (
  <svg
    viewBox="0 0 40 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`${className} shrink-0`}
    aria-hidden="true"
  >
    <path
      d="M15.5 4.5L5.5 14.2a2.5 2.5 0 0 0 0 3.6l10 9.7a2.5 2.5 0 0 0 3.5-3.6L10.8 16 19 8.1a2.5 2.5 0 0 0-3.5-3.6Z"
      fill={inverted ? '#FFFFFF' : '#FF723F'}
    />
    <path
      d="M24.5 4.5a2.5 2.5 0 0 0-3.5 3.6L29.2 16 21 23.9a2.5 2.5 0 0 0 3.5 3.6l10-9.7a2.5 2.5 0 0 0 0-3.6l-10-9.7Z"
      fill={inverted ? '#FFFFFF' : '#1E2268'}
      fillOpacity={inverted ? '0.92' : '1'}
    />
    <circle cx="20" cy="16" r="2.6" fill={inverted ? '#FFE3C8' : '#FFB020'} />
  </svg>
);
