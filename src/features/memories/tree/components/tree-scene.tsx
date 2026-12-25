import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { useTranslation } from '@/i18n';

import type { Memory } from '../../types';
import { SCENE, SLOTS, STRING, stringY } from '../layout';
import { keepsakeOf, type Stage } from '../logic';
import { memoryDate } from '../date-text';
import { TREE_PICTURES } from '../pictures';
import { FallingPetals } from './falling-petals';
import { Hanging } from './hanging';

const PETALS: Record<Stage, number> = { seed: 0, sprout: 3, young: 8, blooming: 16, grand: 22 };

/** The warm light behind the crown. */
function Glow({ dark }: { dark: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}>
      <Defs>
        <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={dark ? '#ffaaa0' : '#ffd0b8'} stopOpacity={dark ? 0.34 : 1} />
          <Stop offset="0.55" stopColor="#be5f8c" stopOpacity={dark ? 0.14 : 0.16} />
          <Stop offset="1" stopColor="#be5f8c" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx="390" cy="430" r="430" fill="url(#halo)" />
    </Svg>
  );
}

function GarlandString() {
  const mid = (STRING.from + STRING.to) / 2;
  const d = `M ${STRING.from} ${STRING.y} Q ${mid} ${STRING.y + STRING.sag} ${STRING.to} ${STRING.y}`;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}>
      <Path d={d} stroke="#80572f" strokeWidth={5} fill="none" />
      <Path d={d} stroke="#e8cba0" strokeWidth={2.6} strokeDasharray={[7, 5]} fill="none" />
      {[STRING.from, STRING.to].map((x) => (
        <Circle key={x} cx={x} cy={stringY(x)} r={7} fill="#c89a68" />
      ))}
    </Svg>
  );
}

/**
 * The tree of a stage with what hangs on it. The picture does not mirror in Arabic: the ropes
 * must stay on their branches.
 */
export function TreeScene({
  stage,
  memories,
  today,
  width,
  dark,
  still,
  onOpen,
}: {
  stage: Stage;
  /** The ones to hang, the most prominent first. */
  memories: Memory[];
  today: string;
  width: number;
  dark: boolean;
  still: boolean;
  onOpen: (memory: Memory) => void;
}) {
  const { t, language } = useTranslation();
  const k = width / SCENE.width;
  const slots = SLOTS[stage];
  return (
    <View style={[styles.scene, { width, height: SCENE.height * k }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Glow dark={dark} />
      </View>
      <Image
        source={TREE_PICTURES[stage]}
        contentFit="contain"
        transition={still ? 0 : 400}
        style={StyleSheet.absoluteFill}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${t('memories.tree.label')}. ${t(`memories.tree.stage.${stage}`)}`}
      />
      {stage === 'sprout' && memories.length > 0 ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <GarlandString />
        </View>
      ) : null}
      {memories.slice(0, slots.length).map((memory, index) => {
        const kind = keepsakeOf(memory, today);
        return (
          <Hanging
            key={memory.id}
            slot={slots[index]}
            index={index}
            kind={kind}
            memory={memory}
            k={k}
            still={still}
            label={t(`memories.tree.open.${kind}`, {
              title: memory.title ?? '',
              date: memoryDate(memory.day, language),
            })}
            onPress={() => onOpen(memory)}
          />
        );
      })}
      {still ? null : <FallingPetals count={PETALS[stage]} k={k} />}
    </View>
  );
}

const styles = StyleSheet.create({
  // `direction: 'ltr'` keeps `left` meaning left in Arabic.
  scene: { direction: 'ltr' },
});
