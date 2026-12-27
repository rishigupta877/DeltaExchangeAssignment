import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SegmentedControl } from '../../components/SegmentedControl';
import { useConnectionStatus } from '../../hooks/useMarketData';
import { useStore } from '../../stores/createStore';
import { useColors } from '../../stores/theme';
import {
  applyStressLevel,
  loadStressLevel,
  stressStore,
  type StressLevel,
} from './stressLevel';

const OPTIONS: { value: StressLevel; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
  { value: 'extreme', label: 'Extreme' },
];

/** Changes how fast the mock server sends messages. */
export function StressControls() {
  const colors = useColors();
  const level = useStore(stressStore);
  const status = useConnectionStatus();
  const [failed, setFailed] = useState(false);

  // A restarted server is back at its default speed, so ask again.
  useEffect(() => {
    if (status === 'live') {
      loadStressLevel().then(
        () => setFailed(false),
        () => setFailed(true),
      );
    }
  }, [status]);

  const select = (next: StressLevel) => {
    applyStressLevel(next).then(
      () => setFailed(false),
      () => setFailed(true),
    );
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: colors.textMuted }]}>
        {failed ? 'Server speed (could not reach server)' : 'Server speed'}
      </Text>
      <SegmentedControl options={OPTIONS} value={level} onChange={select} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8, padding: 16 },
  title: { fontSize: 13 },
});
