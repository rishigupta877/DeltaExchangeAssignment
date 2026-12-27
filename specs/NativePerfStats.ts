import { TurboModuleRegistry, type TurboModule } from 'react-native';

export type NativePerfSample = {
  /** Frames per second on the UI thread since the previous sample. */
  uiFps: number;
  /** Process CPU time over elapsed time. 100 means one full core. */
  cpuPercent: number;
  /** PSS on Android, physical footprint on iOS. */
  ramMb: number;
};

export interface Spec extends TurboModule {
  start(): void;
  stop(): void;
  sample(): Promise<NativePerfSample>;
}

/** Null in Jest, where there is no native code. */
export default TurboModuleRegistry.get<Spec>('PerfStats');
