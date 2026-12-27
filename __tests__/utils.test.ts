import { PerfRecorder } from '../src/features/perfMonitor/perfMonitor';
import {
  matchLevel,
  STRESS_LEVELS,
} from '../src/features/stressTest/stressLevel';
import {
  formatCompact,
  formatNumber,
  formatPercent,
} from '../src/utils/format';

test('formats numbers', () => {
  expect(formatNumber(1234567.891, 2)).toBe('1,234,567.89');
  expect(formatNumber(0.012345, 6)).toBe('0.012345');
  expect(formatNumber(999, 0)).toBe('999');
  expect(formatCompact(49_123)).toBe('49.12K');
  expect(formatCompact(12.3)).toBe('12.30');
  expect(formatPercent(0.0123)).toBe('+1.23%');
  expect(formatPercent(-0.0123)).toBe('-1.23%');
  expect(formatPercent(-0.000001)).toBe('0.00%');
});

test('recognises the server speed', () => {
  expect(matchLevel(STRESS_LEVELS.fast)).toBe('fast');
  expect(
    matchLevel({ ...STRESS_LEVELS.fast, all_trades: { min: 3, max: 9 } }),
  ).toBeNull();
});

test('summarises performance per label and ignores missing readings', () => {
  const recorder = new PerfRecorder();
  const base = { uiFps: null, cpuPercent: 20, ramMb: 100 };
  recorder.add('A', { ...base, jsFps: 60 });
  recorder.add('A', { ...base, jsFps: 50, cpuPercent: 40 });
  recorder.add('B', { ...base, jsFps: 30 });
  const [a, b] = recorder.summaries();
  expect(a).toMatchObject({
    label: 'A',
    samples: 2,
    uiFps: null,
    jsFps: { average: 55, min: 50, max: 60 },
    cpuPercent: { average: 30, min: 20, max: 40 },
  });
  expect(b.samples).toBe(1);
});
