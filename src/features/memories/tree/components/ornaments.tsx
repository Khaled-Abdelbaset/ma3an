/** What hangs from the ropes. Drawn at `k` screen points per picture unit. */
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import type { Memory } from '../../types';
import { KEEPSAKE_SIZE } from '../layout';
import type { Keepsake } from '../logic';

const HEART = 'M50 86 C-14 46 10 -4 50 24 C90 -4 114 46 50 86 Z';

/** Paper colours are the same in both themes: it is paper. */
const PAPER = '#f7ecdc';
const INK = '#4a1e38';
const ROSE = '#c4587a';

function SmallHeart({ size, color = ROSE }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 92">
      <Path d={HEART} fill={color} />
    </Svg>
  );
}

function Photo({ memory, k }: { memory: Memory; k: number }) {
  return (
    <View style={[styles.paper, { flex: 1, padding: 7 * k, borderRadius: 4 * k }]}>
      <Image
        source={{ uri: memory.photoUri ?? '' }}
        contentFit="cover"
        style={{ width: '100%', aspectRatio: 1, borderRadius: 2 * k, backgroundColor: '#e9d5c4' }}
      />
      <View style={styles.middle}>
        <SmallHeart size={16 * k} />
      </View>
    </View>
  );
}

function Note({ memory, k }: { memory: Memory; k: number }) {
  return (
    <View style={[styles.paper, styles.note, { padding: 8 * k, borderRadius: 4 * k }]}>
      <View style={StyleSheet.absoluteFill}>
        {[38, 60, 82].map((y) => (
          <View key={y} style={[styles.line, { top: y * k }]} />
        ))}
      </View>
      <Text
        allowFontScaling={false}
        numberOfLines={3}
        style={[styles.title, { fontSize: 19 * k, lineHeight: 24 * k }]}
      >
        {memory.title}
      </Text>
      <SmallHeart size={18 * k} />
    </View>
  );
}

/** A sealed envelope, or an opened one with the letter showing. */
function Envelope({ open }: { open: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox={open ? '0 0 104 96' : '0 0 104 74'}>
      <Defs>
        <LinearGradient id="env" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fbf0da" />
          <Stop offset="1" stopColor="#dfc39a" />
        </LinearGradient>
        <RadialGradient id="wax" cx="40%" cy="35%" r="65%">
          <Stop offset="0" stopColor="#f0798a" />
          <Stop offset="1" stopColor="#8c2442" />
        </RadialGradient>
      </Defs>
      {open ? (
        <>
          <Path d="M2 34 L52 2 L102 34 Z" fill="#d6b88c" />
          <Rect x="14" y="14" width="76" height="62" rx="3" fill="#fffaf0" />
          <Path d="M26 28 H78 M26 39 H78 M26 50 H60" stroke="#c9a5ae" strokeWidth="3" />
          <Path d="M2 34 L52 68 L102 34 V94 H2 Z" fill="url(#env)" />
          <Path d="M2 94 L40 60 M102 94 L64 60" stroke="#c9a878" strokeWidth="1.5" />
        </>
      ) : (
        <>
          <Rect x="2" y="2" width="100" height="70" rx="6" fill="url(#env)" />
          <Path d="M3 70 L40 40 M101 70 L64 40" stroke="#c9a878" strokeWidth="1.5" />
          <Path d="M3 5 L52 44 L101 5" fill="#f6e6c8" stroke="#c9a878" strokeWidth="1.5" />
          <Circle cx="52" cy="43" r="13" fill="url(#wax)" />
          <Path d="M52 50 C40 42 45 34 52 40 C59 34 64 42 52 50 Z" fill="#f7c6c9" opacity="0.85" />
        </>
      )}
    </Svg>
  );
}

function Heart() {
  return (
    <Svg width="100%" height="100%" viewBox="-20 -16 140 124">
      <Defs>
        <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#ffb3a4" stopOpacity="0.75" />
          <Stop offset="1" stopColor="#ff8fa8" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="body" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ffe0c2" />
          <Stop offset="0.5" stopColor="#f4869b" />
          <Stop offset="1" stopColor="#b93a64" />
        </LinearGradient>
      </Defs>
      <Circle cx="50" cy="46" r="68" fill="url(#glow)" />
      <Path d={HEART} fill="url(#body)" />
      <Path d="M22 36 C22 24 32 20 40 25" stroke="#fff" strokeWidth="6" opacity="0.6" fill="none" />
    </Svg>
  );
}

/** A plan that has not come yet: a closed bud. */
function Bud() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 56 80">
      <Defs>
        <LinearGradient id="bud" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ffd9dc" />
          <Stop offset="1" stopColor="#b8466c" />
        </LinearGradient>
      </Defs>
      <Path d="M28 4 C52 22 52 58 28 72 C4 58 4 22 28 4 Z" fill="url(#bud)" />
      <Path d="M28 14 C40 30 38 52 28 68" stroke="#fff" strokeOpacity="0.5" fill="none" />
      <Path d="M28 0 C16 8 8 24 10 40 C20 30 24 18 28 0 Z" fill="#5f7a45" />
      <Path d="M28 0 C40 8 48 24 46 40 C36 30 32 18 28 0 Z" fill="#7d9a55" />
    </Svg>
  );
}

export function Ornament({ kind, memory, k }: { kind: Keepsake; memory: Memory; k: number }) {
  const size = KEEPSAKE_SIZE[kind];
  return (
    <View style={{ width: size.width * k, height: size.height * k }}>
      {kind === 'photo' ? (
        <Photo memory={memory} k={k} />
      ) : kind === 'note' ? (
        <Note memory={memory} k={k} />
      ) : kind === 'envelope' || kind === 'letter' ? (
        <Envelope open={kind === 'letter'} />
      ) : kind === 'heart' ? (
        <Heart />
      ) : (
        <Bud />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    backgroundColor: PAPER,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  note: { flex: 1, alignItems: 'center', justifyContent: 'space-between' },
  line: {
    position: 'absolute',
    start: 0,
    end: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#d8bfae',
  },
  title: { color: INK, textAlign: 'center', fontWeight: '600', includeFontPadding: false },
});
