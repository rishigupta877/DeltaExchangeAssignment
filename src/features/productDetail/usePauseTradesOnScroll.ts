import { useEffect, useMemo } from 'react';
import type { ProductSymbol } from '../../config/symbols';
import { marketFeed } from '../../services/ws/marketFeed';
import { toKey } from '../../services/ws/types';

/** Long enough for momentum scrolling to start after the finger lifts. */
const RESUME_DELAY_MS = 100;

/** ScrollView handlers that hold trades back so rows do not move mid-scroll. */
export function usePauseTradesOnScroll(symbol: ProductSymbol) {
  const { handlers, dispose } = useMemo(() => {
    const key = toKey('all_trades', symbol);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pause = () => {
      clearTimeout(timer);
      marketFeed.setPaused(key, true);
    };
    const resume = () => {
      clearTimeout(timer);
      marketFeed.setPaused(key, false);
    };
    return {
      handlers: {
        onScrollBeginDrag: pause,
        onScrollEndDrag: () => {
          clearTimeout(timer);
          timer = setTimeout(resume, RESUME_DELAY_MS);
        },
        onMomentumScrollBegin: pause,
        onMomentumScrollEnd: resume,
      },
      dispose: resume,
    };
  }, [symbol]);

  useEffect(() => dispose, [dispose]);
  return handlers;
}
