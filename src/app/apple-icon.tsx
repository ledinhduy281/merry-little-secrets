import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#234D3C',
          borderRadius: 42,
          border: '6px solid #C7A66B',
        }}
      >
        <svg viewBox="0 0 64 64" width="124" height="124">
          <rect x="12" y="27" width="40" height="28" rx="5" fill="#9E3545" />
          <rect x="8" y="19" width="48" height="10" rx="4" fill="#B5495E" />
          <rect x="28" y="19" width="8" height="36" fill="#E2C78E" />
          <path d="M32 19 C23 10 15 14 19 19 Z" fill="#E2C78E" />
          <path d="M32 19 C41 10 49 14 45 19 Z" fill="#E2C78E" />
          <circle cx="32" cy="18.5" r="3" fill="#C7A66B" />
          <path d="M52 8 L53.6 12 L57.5 13.5 L53.6 15 L52 19 L50.4 15 L46.5 13.5 L50.4 12 Z" fill="#E2C78E" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
