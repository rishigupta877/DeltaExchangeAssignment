import { useEffect } from 'react';
import { AppState } from 'react-native';
import { startPerfMonitor } from '../features/perfMonitor/perfMonitor';
import { marketFeed } from '../services/ws/marketFeed';

/** Runs the feed and the performance monitor only while the app is in use. */
export function useAppLifecycle(): void {
  useEffect(() => {
    let stopPerfMonitor: (() => void) | null = null;

    const resume = () => {
      marketFeed.start();
      stopPerfMonitor ??= startPerfMonitor();
    };
    const suspend = () => {
      marketFeed.stop();
      stopPerfMonitor?.();
      stopPerfMonitor = null;
    };

    resume();
    const subscription = AppState.addEventListener('change', state => {
      // iOS also reports "inactive", e.g. for Control Center. Ignore it: the
      // app is still visible.
      if (state === 'active') {
        resume();
      } else if (state === 'background') {
        suspend();
      }
    });
    return () => {
      subscription.remove();
      suspend();
    };
  }, []);
}
