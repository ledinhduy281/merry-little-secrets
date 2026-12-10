'use client';

import React from 'react';

interface SnowFlakeSpec {
  left: string;
  size: number;
  dur: string;
  delay: string;
  drift: string;
  crystal?: boolean;
}

const SNOWFLAKES: SnowFlakeSpec[] = [
  { left: '4%', size: 15, dur: '11s', delay: '-2.5s', drift: '26px', crystal: true },
  { left: '9%', size: 7, dur: '14s', delay: '-6.2s', drift: '-18px' },
  { left: '14%', size: 13, dur: '12.5s', delay: '-9.1s', drift: '20px', crystal: true },
  { left: '19%', size: 6, dur: '10.5s', delay: '-1.4s', drift: '-22px' },
  { left: '25%', size: 16, dur: '13.5s', delay: '-4.8s', drift: '30px', crystal: true },
  { left: '31%', size: 8, dur: '15s', delay: '-11.3s', drift: '-20px' },
  { left: '37%', size: 12, dur: '11.5s', delay: '-7.6s', drift: '18px', crystal: true },
  { left: '43%', size: 6, dur: '13s', delay: '-3.1s', drift: '-16px' },
  { left: '49%', size: 14, dur: '12s', delay: '-8.4s', drift: '24px', crystal: true },
  { left: '54%', size: 7, dur: '14.5s', delay: '-0.9s', drift: '-26px' },
  { left: '60%', size: 17, dur: '13s', delay: '-5.5s', drift: '22px', crystal: true },
  { left: '66%', size: 6, dur: '11s', delay: '-9.8s', drift: '-18px' },
  { left: '72%', size: 14, dur: '14s', delay: '-2.2s', drift: '28px', crystal: true },
  { left: '78%', size: 8, dur: '12.5s', delay: '-6.9s', drift: '-24px' },
  { left: '84%', size: 15, dur: '11.5s', delay: '-4.1s', drift: '18px', crystal: true },
  { left: '90%', size: 7, dur: '15.5s', delay: '-10.4s', drift: '-20px' },
  { left: '95%', size: 13, dur: '12s', delay: '-3.7s', drift: '-24px', crystal: true },
  { left: '11%', size: 8, dur: '16s', delay: '-12.1s', drift: '16px' },
  { left: '29%', size: 7, dur: '13.5s', delay: '-5.9s', drift: '-14px' },
  { left: '47%', size: 8, dur: '15s', delay: '-1.8s', drift: '20px' },
  { left: '63%', size: 7, dur: '12s', delay: '-7.2s', drift: '-22px' },
  { left: '81%', size: 6, dur: '14s', delay: '-11.7s', drift: '15px' },
];

const GOLDEN_MOTES = [
  { left: '12%', top: '26%', size: 6, dur: '5.2s', delay: '-1.2s' },
  { left: '22%', top: '68%', size: 5, dur: '6.4s', delay: '-3.4s' },
  { left: '36%', top: '18%', size: 5, dur: '5.8s', delay: '-2.1s' },
  { left: '64%', top: '20%', size: 6, dur: '6.1s', delay: '-4.0s' },
  { left: '77%', top: '72%', size: 5, dur: '5.5s', delay: '-0.8s' },
  { left: '88%', top: '34%', size: 6, dur: '6.6s', delay: '-2.9s' },
];

const FAIRY_LIGHTS = [
  { x: 6, y: 18, color: '#E2C78E', dur: '2.8s', delay: '0s' },
  { x: 16, y: 26, color: '#E8C7C8', dur: '3.4s', delay: '0.6s' },
  { x: 27, y: 20, color: '#E2C78E', dur: '2.9s', delay: '1.1s' },
  { x: 38, y: 28, color: '#FAF6EF', dur: '3.6s', delay: '0.3s' },
  { x: 50, y: 22, color: '#E2C78E', dur: '3.1s', delay: '0.9s' },
  { x: 62, y: 28, color: '#E8C7C8', dur: '3.5s', delay: '1.4s' },
  { x: 73, y: 20, color: '#E2C78E', dur: '2.7s', delay: '0.4s' },
  { x: 84, y: 26, color: '#FAF6EF', dur: '3.3s', delay: '1.0s' },
  { x: 94, y: 18, color: '#E2C78E', dur: '3.0s', delay: '0.2s' },
];

export function AmbientChristmasScene({ animationsEnabled }: { animationsEnabled: boolean }) {
  return (
    <>
      {/* Background atmospheric glow, fairy lights & corner pine branches */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden paper-grain-overlay"
        aria-hidden="true"
      >
        <div
          className="absolute -top-32 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full opacity-45 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(226,199,142,0.34) 0%, rgba(232,199,200,0.18) 50%, rgba(250,246,239,0) 75%)',
          }}
        />

        {/* Twinkling fairy lights garland along the top */}
        <svg
          className="absolute inset-x-0 top-0 h-16 w-full opacity-85"
          viewBox="0 0 1200 64"
          preserveAspectRatio="none"
        >
          <path
            d="M0 10 Q150 38 300 18 T600 22 T900 18 T1200 12"
            fill="none"
            stroke="#6B5144"
            strokeOpacity="0.28"
            strokeWidth="1.5"
          />
          {FAIRY_LIGHTS.map((bulb, i) => (
            <g key={i}>
              <circle
                cx={bulb.x * 12}
                cy={bulb.y}
                r="8"
                fill={bulb.color}
                fillOpacity="0.28"
                className="mls-twinkle"
                style={
                  {
                    '--twinkle-dur': bulb.dur,
                    '--twinkle-delay': bulb.delay,
                  } as React.CSSProperties
                }
              />
              <circle
                cx={bulb.x * 12}
                cy={bulb.y}
                r="3.4"
                fill={bulb.color}
                className="mls-twinkle"
                style={
                  {
                    '--twinkle-dur': bulb.dur,
                    '--twinkle-delay': bulb.delay,
                  } as React.CSSProperties
                }
              />
            </g>
          ))}
        </svg>

        {/* Delicate corner pine branches & hanging ornaments */}
        <svg
          className="mls-pine-sway absolute -left-6 -top-2 h-44 w-44 opacity-80 sm:h-56 sm:w-56"
          viewBox="0 0 200 200"
        >
          <path d="M-10 10 Q64 26 126 76" stroke="#6B5144" strokeWidth="4" fill="none" />
          <g stroke="#234D3C" strokeWidth="3.2" strokeLinecap="round">
            <path d="M24 22 L42 6 M36 26 L56 12 M52 34 L74 22 M68 44 L90 36 M84 54 L106 48" />
            <path d="M18 24 L14 48 M34 28 L30 56 M50 36 L44 66 M66 46 L62 76 M82 56 L82 86" />
          </g>
          <line x1="68" y1="45" x2="68" y2="82" stroke="#C7A66B" strokeWidth="1.4" />
          <circle cx="68" cy="92" r="11" fill="#9E3545" />
          <circle cx="64" cy="88" r="2.5" fill="#FAF6EF" fillOpacity="0.55" />
        </svg>

        <svg
          className="mls-pine-sway absolute -right-6 -top-2 h-44 w-44 opacity-80 sm:h-56 sm:w-56"
          viewBox="0 0 200 200"
        >
          <path d="M210 10 Q136 26 74 76" stroke="#6B5144" strokeWidth="4" fill="none" />
          <g stroke="#234D3C" strokeWidth="3.2" strokeLinecap="round">
            <path d="M176 22 L158 6 M164 26 L144 12 M148 34 L126 22 M132 44 L110 36 M116 54 L94 48" />
            <path d="M182 24 L186 48 M166 28 L170 56 M150 36 L156 66 M134 46 L138 76 M118 56 L118 86" />
          </g>
          <line x1="128" y1="46" x2="128" y2="86" stroke="#C7A66B" strokeWidth="1.4" />
          <circle cx="128" cy="96" r="10" fill="#C7A66B" />
          <circle cx="125" cy="92" r="2.2" fill="#FAF6EF" fillOpacity="0.65" />
        </svg>
      </div>

      {/* Foreground snowfall & floating golden motes (distinctly visible in Tuyết rơi mode) */}
      {animationsEnabled && (
        <div
          className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
          aria-hidden="true"
        >
          {SNOWFLAKES.map((flake, idx) =>
            flake.crystal ? (
              <svg
                key={idx}
                viewBox="0 0 24 24"
                className="mls-snow absolute -top-6 drop-shadow-[0_1px_2px_rgba(35,77,60,0.18)]"
                style={
                  {
                    left: flake.left,
                    width: `${flake.size}px`,
                    height: `${flake.size}px`,
                    '--snow-dur': flake.dur,
                    '--snow-delay': flake.delay,
                    '--snow-drift': flake.drift,
                  } as React.CSSProperties
                }
              >
                <g
                  stroke="#9AB8C2"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  fill="none"
                >
                  <line x1="12" y1="2" x2="12" y2="22" />
                  <line x1="3.3" y1="7" x2="20.7" y2="17" />
                  <line x1="20.7" y1="7" x2="3.3" y2="17" />
                  <circle cx="12" cy="12" r="2.2" fill="#FFFFFF" stroke="#9AB8C2" strokeWidth="1.2" />
                </g>
              </svg>
            ) : (
              <span
                key={idx}
                className="mls-snow absolute -top-4 rounded-full border border-[#A5C0CA]/70 bg-white/90 shadow-[0_0_8px_rgba(165,192,202,0.55)]"
                style={
                  {
                    left: flake.left,
                    width: `${flake.size}px`,
                    height: `${flake.size}px`,
                    '--snow-dur': flake.dur,
                    '--snow-delay': flake.delay,
                    '--snow-drift': flake.drift,
                  } as React.CSSProperties
                }
              />
            )
          )}

          {GOLDEN_MOTES.map((mote, idx) => (
            <span
              key={`mote-${idx}`}
              className="mls-float-mote absolute rounded-full bg-[#C7A66B]/65 shadow-[0_0_10px_rgba(199,166,107,0.55)]"
              style={
                {
                  left: mote.left,
                  top: mote.top,
                  width: `${mote.size}px`,
                  height: `${mote.size}px`,
                  '--mote-dur': mote.dur,
                  '--mote-delay': mote.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
    </>
  );
}
