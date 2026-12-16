import { useId } from 'react';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Water } from './types';

// A full container and a cutaway of the remainder. Both film and offline
// player draw these from the same frame number, including after a seek.
const silhouettes = {
  monster: 'M-33 25 Q0 32 33 25 L40 39 V181 L33 193 Q0 204 -33 193 L-40 181 V39 Z',
  cocaCola: 'M-13 24 H13 V33 C13 48 38 52 38 79 V118 Q29 145 37 167 Q43 199 25 194 Q12 201 0 195 Q-12 201 -25 194 Q-43 199 -37 167 Q-29 145 -38 118 V79 C-38 52 -13 48 -13 33 Z',
  galao: 'M-17 30 H17 V44 C17 57 47 62 47 83 V181 Q47 201 0 199 Q-47 201 -47 181 V83 C-47 62 -17 57 -17 44 Z',
};

function Vessel({ unit, fraction, frame, x }: { unit: Water['unit']; fraction: number; frame: number; x: number }) {
  const id = useId();
  const url = (name: string) => `url(#${id}-${name})`;
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 12, stiffness: 128 } });
  const fill = interpolate(frame, [3, 25], [0, fraction], { easing: Easing.out(Easing.cubic), extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const can = unit === 'monster', soda = unit === 'cocaCola';
  const full = fraction === 1;
  const y = 200 - fill * (can ? 173 : soda ? 148 : 137);
  const ripple = Math.sin(frame / 5) * 4;
  const body = silhouettes[unit];
  const color = can ? '#a9ff36' : soda ? '#fb263d' : '#1264ef';
  return <g transform={`translate(${x},${(1 - enter) * 40})`} opacity={Math.min(1, enter)}>
    <defs>
      <clipPath id={id + '-body'}><path d={body}/></clipPath>
      <linearGradient id={id + '-gloss'}>
        <stop stopColor="#040e35" stopOpacity=".63"/><stop offset=".14" stopColor="#fff" stopOpacity=".16"/>
        <stop offset=".23" stopColor="#fff" stopOpacity=".52"/><stop offset=".39" stopColor="#fff" stopOpacity=".03"/>
        <stop offset=".66" stopColor="#151033" stopOpacity=".06"/><stop offset=".9" stopColor="#040b32" stopOpacity=".57"/>
        <stop offset="1" stopColor="#fff" stopOpacity=".4"/>
      </linearGradient>
      <linearGradient id={id + '-water'} x2="0" y2="1">
        <stop stopColor="#13f2fc"/><stop offset=".6" stopColor="#0081ed"/><stop offset="1" stopColor="#153cb4"/>
      </linearGradient>
    </defs>
    <ellipse cy="201" rx="42" ry="7" fill="#100638" opacity=".19"/>
    <g transform={`rotate(${(1 - enter) * -16 + Math.sin(frame / 16) * 2} 0 192)`}>
      <path d={body} fill="#c6ecff" fillOpacity=".75" stroke="#102863" strokeWidth="4"/>
      <g clipPath={url('body')}>
        <path d={`M-50 ${y} q25 ${ripple} 50 0 t50 0 V205 H-50Z`} fill={url('water')}/>
        <ellipse cy={y} rx={can ? 40 : soda ? 38 : 47} ry="5" fill="#95ffff" transform={`rotate(${ripple} 0 ${y})`}/>
        {can ? <>
          {full && <rect x="-40" y="28" width="80" height="170" fill="#101225"/>}
          <path d="M-40 54 Q0 65 40 54 M-40 164 Q0 176 40 164" stroke={color} strokeWidth="5" fill="none"/>
          <path d="M8 66 L-24 119 H-3 L-11 157 L26 100 H5 L18 66Z" fill={color} stroke="#101330" strokeWidth="3"/>
        </> : soda ? <>
          <path d="M-40 71 Q0 80 40 71 V118 Q0 128 -40 118Z" fill={color}/>
          <path d="M-40 102 C-10 113 4 78 40 91 C11 88 -5 124 -40 109Z" fill="white"/>
          {[-21, 0, 21].map(i => <path key={i} d={`M${i} 196 v-23`} stroke="#163880" strokeWidth="5" strokeLinecap="round" opacity=".45"/>)}
        </> : <>
          {[85, 101, 153, 171].map(i => <g key={i} transform={`translate(0 ${i})`}>
            <path d="M-47 0 Q0 10 47 0" stroke="#052993" strokeWidth="6" opacity=".58" fill="none"/>
            <path d="M-47 -4 Q0 6 47 -4" stroke="#fff" strokeWidth="3" opacity=".8" fill="none"/>
          </g>)}
          <path d="M0 113 C-4 120 -14 130 -14 136 A14 14 0 0 0 14 136 C14 130 4 120 0 113" fill="white"/>
        </>}
        <path d={body} fill={url('gloss')}/>
      </g>
      {can ? <>
        <ellipse cy="25" rx="34" ry="9" fill="#ebf6ff" stroke="#111636" strokeWidth="3"/>
        <ellipse cy="25" rx="28" ry="6" fill="#8d9bb7"/>
        <ellipse cx="-8" cy="25" rx="9" ry="4" fill="#141739"/>
        <ellipse cx="5" cy="25" rx="9" ry="3" fill="none" stroke="#fff" strokeWidth="3"/>
        <path d="M-33 192 Q0 202 33 192" stroke="#e0efff" strokeWidth="5" fill="none"/>
      </> : <g transform={soda ? 'translate(0 8)' : 'translate(0 14) scale(1.24)'}>
        <rect x="-16" width="32" height="19" rx="4" fill={color} stroke="#182451" strokeWidth="2"/>
        <rect x="-16" width="32" height="19" rx="4" fill={url('gloss')}/>
        <ellipse rx="15" ry="3" fill={color}/>
      </g>}
    </g>
  </g>;
}

export function WaterArt({ water, start }: { water: Water; start: number }) {
  const frame = useCurrentFrame() - start;
  const { full, unit, percent } = water;
  const pair = full > 0 && percent > 0;
  const x = pair ? 56 : 110;
  return <svg aria-hidden="true" data-water={unit} viewBox="0 0 220 243" width="226" style={{ flexShrink: 0 }}>
    {full > 0 && <Vessel unit={unit} fraction={1} frame={frame} x={x}/>}
    {(percent > 0 || !full) && <Vessel unit={unit} fraction={percent / 100} frame={frame - (pair ? 6 : 0)} x={pair ? 164 : x}/>}
    {full > 1 && <text x={x} y="237" textAnchor="middle" fill="currentColor" fontWeight="700" fontSize="26">×{full}</text>}
  </svg>;
}
