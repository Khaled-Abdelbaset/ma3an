/**
 * The month's world, "طريقنا", as the owner approved the sample (2026-12-28): a path at dusk to the
 * bench where we sit. A day with something on it blooms, a moment lights a lantern, days to come
 * are buds, and quiet days are simply part of the meadow: nothing is counted against anyone.
 */
import { memo, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { useTranslation } from '@/i18n';

import type { DayContent } from '../logic';
import {
  at,
  blooms,
  buds,
  dayT,
  grass,
  PAGE,
  pathOutline,
  seeded,
  widthAt,
  type Bloom,
} from '../world/geometry';

export const NIGHT = {
  top: '#211C45',
  text: '#FFF6EA',
  soft: 'rgba(255, 246, 234, 0.18)',
  warm: '#F6B45F',
  ink: '#4A2440',
} as const;

/** The sky through a month: the walk back moves through these. */
export const SKIES = [
  ['#211C45', '#55356B', '#B4607A', '#EC9874', '#F9CF95'],
  ['#1B2A52', '#3C5488', '#8A7FB0', '#E3A3A0', '#FBD9B0'],
  ['#2C4A7A', '#5C86B5', '#9CC0D6', '#E9D3C0', '#FCEBC4'],
  ['#141231', '#2C2457', '#4C3A74', '#8C5C86', '#C98B8C'],
] as const;

const PETALS: Record<Exclude<Bloom['kind'], 'lantern'>, [string, string]> = {
  good: ['#FF9FAE', '#8C2F4F'],
  bothered: ['#9CC4F2', '#3F659C'],
  change: ['#C7A6F0', '#6D4F9C'],
  add: ['#FFD36E', '#A8662A'],
  face: ['#FFF0E0', '#E59A5C'],
};

const PETAL = 'M0 0C-7-4-7-13 0-14C7-13 7-4 0 0z';

function Flower({
  x,
  y,
  scale,
  petal,
  heart,
}: Omit<Bloom, 'day' | 'kind'> & { petal: string; heart: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d="M0 2Q3 -12 0 -24" stroke="#6F9B6C" strokeWidth={2} fill="none" />
      <Path d="M0-8q-11-2-13-10q10-1 13 10z" fill="#6F9B6C" />
      <Path d="M0-13q10-1 13-9q-10-2-13 9z" fill="#598766" />
      <G transform="translate(0 -27) scale(1 0.82)">
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <Path key={angle} d={PETAL} fill={petal} transform={`rotate(${angle})`} />
        ))}
        <Circle r={3.6} fill={heart} />
      </G>
    </G>
  );
}

function Lantern({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <G>
      <Circle cx={x} cy={y - 30 * scale} r={44 * scale} fill="url(#glow)" />
      <G transform={`translate(${x} ${y}) scale(${scale})`}>
        <Ellipse cx={0} cy={1} rx={9} ry={2.5} fill="#0C1622" opacity={0.5} />
        <Rect x={-1.4} y={-20} width={2.8} height={21} rx={1.2} fill="#3A2638" />
        <Path d="M-8-38h16l-2.5 17h-11z" fill="#FFD58C" stroke="#4A2B3A" strokeWidth={1.8} />
        <Ellipse cx={0} cy={-29} rx={3} ry={5.5} fill="#FFF6DA" />
        <Path d="M-10-38q10-11 20 0z" fill="#4A2B3A" />
        <Path d="M-7-21h14" stroke="#4A2B3A" strokeWidth={2.4} />
      </G>
    </G>
  );
}

/** Sky, hills, meadow, path and bench: the part that does not change with what was added. */
const Land = memo(function Land({ sky }: { sky: number }) {
  const scenery = useMemo(() => {
    const rnd = seeded(11);
    const stars = Array.from({ length: 70 }, () => ({
      x: rnd(412),
      y: rnd(300, 6),
      r: rnd(1.3, 0.3),
      o: rnd(0.9, 0.2),
    }));
    const pebbles = Array.from({ length: 220 }, () => {
      const t = rnd(1, 0.03);
      const [x, y] = at(t);
      const half = widthAt(t) * 0.4;
      return {
        x: x + rnd(half, -half),
        y: y + rnd(4, -4),
        rx: 0.8 + t * 3.2,
        light: rnd() > 0.5,
        o: rnd(0.5, 0.18),
      };
    });
    const meadow = Array.from({ length: 36 }, () => {
      const t = rnd(0.98, 0.3);
      const [x, y] = at(t);
      const side = rnd() > 0.5 ? 1 : -1;
      return {
        x: x + side * (widthAt(t) / 2 + rnd(90, 24)),
        y: y + rnd(14, -14),
        r: 1.5 + t * 2.4,
        colour: ['#FFD9E0', '#FFE9B8', '#DED0FA'][Math.floor(rnd(3))],
      };
    });
    const fireflies = Array.from({ length: 28 }, () => ({
      x: rnd(412),
      y: rnd(850, 400),
      r: rnd(9, 4),
    }));
    return { stars, pebbles, meadow, fireflies, grass: grass(), path: pathOutline() };
  }, []);
  const colours = SKIES[sky % SKIES.length];
  return (
    <>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          {[0, 0.34, 0.62, 0.82, 1].map((offset, i) => (
            <Stop key={offset} offset={offset} stopColor={colours[i]} />
          ))}
        </LinearGradient>
        <LinearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#4D5A62" />
          <Stop offset={0.25} stopColor="#33505A" />
          <Stop offset={1} stopColor="#172A38" />
        </LinearGradient>
        <LinearGradient id="road" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#F6CFA0" />
          <Stop offset={0.35} stopColor="#D8A47E" />
          <Stop offset={1} stopColor="#8F6A66" />
        </LinearGradient>
        <RadialGradient id="glow">
          <Stop offset={0} stopColor="#FFD08A" stopOpacity={0.95} />
          <Stop offset={0.35} stopColor="#FFB060" stopOpacity={0.38} />
          <Stop offset={1} stopColor="#FF9A50" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="moon">
          <Stop offset={0} stopColor="#FFF2D8" stopOpacity={0.55} />
          <Stop offset={1} stopColor="#FFF2D8" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={PAGE.width} height={PAGE.height} fill="url(#sky)" />
      {scenery.stars.map((s, i) => (
        <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFF6E6" opacity={s.o * (1 - s.y / 340)} />
      ))}
      <Circle cx={334} cy={246} r={58} fill="url(#moon)" />
      <Path d="M340 226a22 22 0 1 0 12 38a18 18 0 1 1-12-38z" fill="#FFEFD0" />
      <Path
        d="M0 392Q60 356 122 378T252 366Q330 340 412 374V470H0Z"
        fill="#A4648A"
        opacity={0.85}
      />
      <Path d="M0 420Q90 386 170 414T320 402Q372 392 412 410V500H0Z" fill="#514470" />
      <Path d="M0 450Q100 426 206 444T412 436V892H0Z" fill="url(#ground)" />
      <Path d={scenery.path} fill="url(#road)" />
      {scenery.pebbles.map((p, i) => (
        <Ellipse
          key={i}
          cx={p.x}
          cy={p.y}
          rx={p.rx}
          ry={p.rx / 2}
          fill={p.light ? '#FFE3BD' : '#7E5A5C'}
          opacity={p.o}
        />
      ))}
      <Path
        d={scenery.grass[0]}
        stroke="#2F5A58"
        strokeWidth={1.1}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d={scenery.grass[1]}
        stroke="#5F8A72"
        strokeWidth={1.1}
        strokeLinecap="round"
        fill="none"
      />
      {scenery.meadow.map((m, i) => (
        <Circle key={i} cx={m.x} cy={m.y} r={m.r} fill={m.colour} />
      ))}
      <Circle cx={214} cy={428} r={70} fill="url(#glow)" />
      <G transform="translate(214 444)">
        <Path
          d="M-20-11h40M-19-18h38M-18-11v11M18-11v11M-19-18v7M19-18v7"
          stroke="#3B2236"
          strokeWidth={2.6}
          strokeLinecap="round"
          fill="none"
        />
        <Circle cx={-7} cy={-25} r={4.6} fill="#3B2236" />
        <Path d="M-14-11q0-11 7-10q7-1 7 10z" fill="#3B2236" />
        <Circle cx={6} cy={-24} r={4.4} fill="#3B2236" />
        <Path d="M-1-11q0-10 7-9q7-1 7 9z" fill="#3B2236" />
        <Path d="M-1-34c-2-3-6-1-5 2c1 2 5 5 5 5s4-3 5-5c1-3-3-5-5-2z" fill="#FF8F9C" />
      </G>
      {scenery.fireflies.map((f, i) => (
        <G key={i}>
          <Circle cx={f.x} cy={f.y} r={f.r} fill="url(#glow)" opacity={0.6} />
          <Circle cx={f.x} cy={f.y} r={1.2} fill="#FFF3BD" />
        </G>
      ))}
    </>
  );
});

export function SitWorld({
  days,
  today,
  from,
  to,
  onDay,
  sky = 0,
}: {
  days: readonly DayContent[];
  /** The day the light stands on. */
  today: string;
  /** The first day of this month's path, and the day we sit. */
  from: string;
  to: string;
  onDay?: (day: string) => void;
  sky?: number;
}) {
  const { t } = useTranslation();
  const [tx, ty] = at(dayT(today, from, to));
  const flowers = blooms(days, from, to).sort((a, b) => a.y - b.y);
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      viewBox={`0 0 ${PAGE.width} ${PAGE.height}`}
      preserveAspectRatio="xMidYMax slice"
    >
      <Land sky={sky} />
      {buds(today, from, to).map((bud, i) => (
        <G key={i} transform={`translate(${bud.x} ${bud.y}) scale(${bud.scale})`} opacity={0.85}>
          <Path d="M0 2q-3-8 0-15" stroke="#54806A" strokeWidth={1.8} fill="none" />
          <Path d="M0-22c5 4 5 9 0 11c-5-2-5-7 0-11z" fill="#8C7A96" />
        </G>
      ))}
      <Circle cx={tx} cy={ty} r={34} fill="url(#glow)" opacity={0.8} />
      <Ellipse cx={tx} cy={ty} rx={15} ry={6} fill="none" stroke="#FFF3D6" strokeWidth={2} />
      {flowers.map((bloom, i) => (
        <G
          key={`${bloom.day}-${i}`}
          onPress={onDay ? () => onDay(bloom.day) : undefined}
          accessibilityLabel={t('sit.dayA11y', { day: Number(bloom.day.slice(8)) })}
        >
          {/* A finger-sized target around a small flower. */}
          <Circle cx={bloom.x} cy={bloom.y - 20 * bloom.scale} r={22} fill="transparent" />
          {bloom.kind === 'lantern' ? (
            <Lantern x={bloom.x} y={bloom.y} scale={bloom.scale} />
          ) : (
            <Flower
              x={bloom.x}
              y={bloom.y}
              scale={bloom.scale}
              petal={PETALS[bloom.kind][0]}
              heart={PETALS[bloom.kind][1]}
            />
          )}
        </G>
      ))}
    </Svg>
  );
}
