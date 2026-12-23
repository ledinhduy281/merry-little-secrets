import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(180deg, #FFFDF9 0%, #FAF6EF 100%)',
          padding: 48,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 36,
            border: '3px solid #C7A66B',
            background: '#FAF6EF',
          }}
        >
          <div
            style={{
              width: 112,
              height: 112,
              borderRadius: 28,
              background: '#234D3C',
              border: '3px solid #C7A66B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 26,
            }}
          >
            <svg viewBox="0 0 64 64" width="76" height="76">
              <rect x="14" y="27" width="36" height="26" rx="5" fill="#9E3545" />
              <rect x="10" y="20" width="44" height="9" rx="3" fill="#B5495E" />
              <rect x="29" y="20" width="6" height="33" fill="#E2C78E" />
              <path d="M32 20 C24 12 18 15 21 20 Z" fill="#E2C78E" />
              <path d="M32 20 C40 12 46 15 43 20 Z" fill="#E2C78E" />
            </svg>
          </div>
          <div
            style={{
              fontSize: 28,
              color: '#9E3545',
              fontStyle: 'italic',
              marginBottom: 8,
            }}
          >
            Merry Christmas
          </div>
          <div
            style={{
              fontSize: 66,
              fontWeight: 700,
              color: '#234D3C',
              marginBottom: 16,
            }}
          >
            Merry Little Secrets
          </div>
          <div
            style={{
              fontSize: 26,
              color: '#6B5144',
            }}
          >
            Interactive Secret Santa · Animated Characters · Festive Gift Exchange
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
