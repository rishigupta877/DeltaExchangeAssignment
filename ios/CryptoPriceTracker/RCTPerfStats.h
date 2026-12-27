#import <AppSpecs/AppSpecs.h>
#import <Foundation/Foundation.h>

/// Readings for the performance bar. Sampling runs on its own queue.
@interface RCTPerfStats : NSObject <NativePerfStatsSpec>
@end
