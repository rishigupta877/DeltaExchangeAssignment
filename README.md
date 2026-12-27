# Crypto Price Tracker

A bare React Native app that shows live crypto prices, orderbooks and trades
from a high-frequency WebSocket server. It is built to stay smooth however fast
the server sends.

React Native 0.89 (New Architecture, Hermes), TypeScript, React Navigation 7,
Reanimated 4, AsyncStorage. No Expo and no state library.

## Run it

**Tested on Android only.** The iOS project and its native performance module are
included, but have never been compiled or run.

You need Node 22.11 or later, JDK 17 or later, and Android Studio with an SDK and
a running emulator (or a USB device). The first build also downloads the NDK, so it
can take 10 to 15 minutes. `npx react-native doctor` checks the setup.

The build needs to find the SDK and `adb`. On a Mac, add this to `~/.zshrc` and
open a new terminal:

```bash
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator
```

```bash
npm install        # also installs the mock server
npm start          # mock server and Metro; leave this running
```

Then, in a second terminal:

```bash
npm run android
```

| Command | Purpose |
|---|---|
| `npm test` | Unit, integration and app tests |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run server`, `npm run metro` | Run either half of `npm start` alone |
| `npm run ports` | Repeat the Android port forwarding, e.g. after restarting the emulator |
| `npm run android -- --mode release` | Android release build |
| `npm run apk` | Universal release APK, in `android/app/build/outputs/apk/release/` |
| `npm run pods`, then `npm run ios` | iOS (untested; needs Xcode) |

**Connecting to the server.** The app uses `localhost`. `npm run android`
forwards the ports with `adb reverse`, for emulators and USB devices. For a
physical iPhone, set `HOST` in `src/config/feed.ts` to the Mac's network
address. Android release builds allow unencrypted connections to the local
machine only (`network_security_config.xml`).

## What it does

- **Products:** six symbols with last price, 24h change and volume, search by
  name or symbol, and All/Favorites tabs.
- **Detail:** ticker (mark, last, volume, high/low, funding), a 10-level
  orderbook with spread and cumulative depth bars, and the latest 30 trades.
- **Favorites and theme** are saved across restarts.
- **Connection status** is always visible. When the connection is lost, the last
  values stay on screen, dimmed.
- **Performance bar** on every screen: UI FPS, JS FPS, CPU and RAM. Tap it for
  averages and extremes per screen and server speed.
- **Server speed:** Normal, Fast and Extreme buttons on both screens.

## How it works

The main rule is **never render once per socket message**.

```mermaid
flowchart LR
  Server[Mock server] --> Socket[One WebSocket]
  Socket --> Buffer["Raw buffer (newest wins)"]
  Buffer --> Scheduler[Flush scheduler]
  Scheduler --> Parser[Parsers]
  Parser --> Store[Store per symbol]
  Store --> Hooks[Hooks]
  Hooks --> UI[Memoized UI]
  Hooks -->|"listeners"| Subscriptions[Subscription manager]
  Subscriptions --> Socket
```

1. **Buffer.** Each message's stream is found with two string searches. The text
   is stored unparsed, replacing the previous one. Trades keep the newest 30.
2. **Scheduler.** At a fixed rate, only the newest message is parsed and
   published: orderbook every 100 ms, detail ticker and trades every 250 ms, list
   every 500 ms.
3. **Store.** A `Map` keyed by `channel:symbol`, with listeners per key, read
   through `useSyncExternalStore`. A BTC update never re-renders the ETH row.
4. **Subscriptions.** A stream is needed while a focused screen listens to it.
   The manager compares needed streams with those already requested and sends
   only the difference. After a reconnect it requests everything needed again.

Everything is wired together in `src/services/ws/marketFeed.ts`.

### Other optimisations

- Orderbook and trade rows are fixed in number and height, and are reused.
- Depth bars use `scaleX`, which does not trigger layout. Digits are equal width.
- New trades are highlighted by one fading view behind the new rows, animated on
  the UI thread, instead of one animation per row.
- Trades pause while the user scrolls, then jump to the newest.
- The socket closes in the background.

### Handling failures

- Reconnects use increasing, randomised delays, from 0.5 to 15 seconds. "Offline"
  appears after four failed attempts, and retries continue.
- A connection is replaced if it never opens within 8 seconds, or if subscribed
  data stops for 6 seconds.
- Malformed messages are skipped and the previous value stays.

### Choices worth knowing

- **24h change** is `(close - open) / open`. The server's `ltp_change_24h` is
  centred on 1, so it is not used.
- **Prices jump** because the mock server picks a random price for every message.
- **DOGE** orderbooks can have fewer than 10 bids. The server generates negative
  prices when the price is near zero, and the app skips those.
- **CPU** can exceed 100%: 100% is one full core.
- **RAM** is PSS on Android and physical footprint on iOS, so the two are not
  directly comparable.
- The performance bar adds a small cost of its own, which is included in its
  readings.

## Performance results

Measured on an Android release build, for about a minute per row, with BTCUSD
open on the detail screen. The device was an Android 16 emulator (arm64, 60 Hz,
4 cores, 6 GB RAM) on an Apple silicon Mac. A real phone will give different
numbers, especially a low-end one.

| Screen / speed | UI FPS avg (min) | JS FPS avg (min) | CPU avg (peak) | RAM avg (peak) |
|---|---|---|---|---|
| Products / Normal | 60 (56) | 60 (56) | 10% (19%) | 89 MB (101 MB) |
| Products / Fast | 60 (55) | 59 (55) | 15% (25%) | 92 MB (104 MB) |
| Products / Extreme | 60 (56) | 59 (56) | 25% (29%) | 99 MB (119 MB) |
| Detail / Normal | 59 (55) | 59 (53) | 39% (48%) | 187 MB (250 MB) |
| Detail / Fast | 59 (56) | 59 (54) | 44% (59%) | 179 MB (220 MB) |
| Detail / Extreme | 60 (56) | 59 (55) | 49% (64%) | 169 MB (207 MB) |

Memory over time:

- **30 visits to the detail screen (Normal):** 90 MB at the start, 173 to 188 MB
  from the tenth visit on, and 143 MB 20 seconds after the last one.
- **5 minutes on the detail screen (Extreme):** steady at 147 to 160 MB.

FPS barely changes with server speed, because the screen updates at a fixed rate.
CPU still rises, because every message has to enter JavaScript.

To repeat this: open a release build, choose a server speed, stay on each screen
for about a minute, then tap the performance bar. The same numbers are written to
the device log with the prefix `[perf]`.

## Future improvements

- **Native socket and buffer.** Every message still enters JavaScript, even when
  it is discarded. If Extreme creates a backlog, this is the first thing to move.
- **Skia orderbook**, if measurements show that drawing is the bottleneck.
- **iOS check.** Build it, then test and measure it.
- **Mini chart.** The server has no candle history, so it would start empty.
- **Network status** from the operating system, to reconnect as soon as the
  device is back online.
