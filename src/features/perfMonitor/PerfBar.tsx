import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../stores/createStore';
import {
  perfRecorder,
  perfStore,
  type PerfSummary,
  type Stat,
} from './perfMonitor';

const whole = (value: number | null | undefined) =>
  value === null || value === undefined ? '--' : `${Math.round(value)}`;

const range = (stat: Stat | null, extreme: 'min' | 'max') =>
  `${whole(stat?.average)} (${whole(stat?.[extreme])})`;

/** Mounted once above navigation. Tap to see the results per screen. */
export function PerfBar() {
  const { top } = useSafeAreaInsets();
  const sample = useStore(perfStore);
  const [expanded, setExpanded] = useState(false);

  const toggle = () => {
    if (!expanded) {
      // Lets results be copied from the device log of a release build.
      console.log('[perf]', JSON.stringify(perfRecorder.summaries()));
    }
    setExpanded(!expanded);
  };

  return (
    <View style={[styles.bar, { paddingTop: top }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Performance results"
        accessibilityState={{ expanded }}
        onPress={toggle}
        style={styles.values}
      >
        <Text style={styles.text}>UI {whole(sample?.uiFps)}</Text>
        <Text style={styles.text}>JS {whole(sample?.jsFps)}</Text>
        <Text style={styles.text}>CPU {whole(sample?.cpuPercent)}%</Text>
        <Text style={styles.text}>RAM {whole(sample?.ramMb)} MB</Text>
      </Pressable>
      {expanded && <Results summaries={perfRecorder.summaries()} />}
    </View>
  );
}

function Results({ summaries }: { summaries: PerfSummary[] }) {
  return (
    <ScrollView style={styles.results}>
      <Text style={styles.caption}>
        Average, with the lowest FPS and the peak CPU and RAM in brackets
      </Text>
      {summaries.map(summary => (
        <View key={summary.label} style={styles.result}>
          <Text style={styles.label}>
            {summary.label} ({summary.samples} s)
          </Text>
          <Text style={styles.text}>
            UI {range(summary.uiFps, 'min')} | JS {range(summary.jsFps, 'min')}
          </Text>
          <Text style={styles.text}>
            CPU {range(summary.cpuPercent, 'max')}% | RAM{' '}
            {range(summary.ramMb, 'max')} MB
          </Text>
        </View>
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={() => perfRecorder.reset()}
        style={styles.reset}
      >
        <Text style={styles.label}>Reset results</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: '#14171c' },
  values: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  text: {
    color: '#c9f2dc',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  results: { maxHeight: 280, paddingHorizontal: 16 },
  result: { paddingVertical: 6 },
  caption: { color: '#98a2b1', fontSize: 11 },
  label: { color: '#ffffff', fontSize: 12, fontWeight: '600' },
  reset: { paddingVertical: 12 },
});
