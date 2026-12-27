#import "RCTPerfStats.h"

#import <QuartzCore/QuartzCore.h>
#import <UIKit/UIKit.h>
#import <mach/mach.h>
#import <sys/resource.h>

#include <atomic>

static double CpuSeconds(void)
{
  struct rusage usage;
  if (getrusage(RUSAGE_SELF, &usage) != 0) {
    return 0;
  }
  return usage.ru_utime.tv_sec + usage.ru_stime.tv_sec +
      (usage.ru_utime.tv_usec + usage.ru_stime.tv_usec) / 1e6;
}

static double FootprintMb(void)
{
  task_vm_info_data_t info;
  mach_msg_type_number_t count = TASK_VM_INFO_COUNT;
  kern_return_t result =
      task_info(mach_task_self(), TASK_VM_INFO, (task_info_t)&info, &count);
  return result == KERN_SUCCESS ? info.phys_footprint / 1048576.0 : 0;
}

@implementation RCTPerfStats {
  dispatch_queue_t _queue;
  std::atomic<int> _frames;
  // Used only on the main thread.
  CADisplayLink *_displayLink;
  // Used only on _queue.
  CFTimeInterval _lastWall;
  double _lastCpu;
}

+ (NSString *)moduleName
{
  return @"PerfStats";
}

- (instancetype)init
{
  if (self = [super init]) {
    _queue = dispatch_queue_create("com.cryptopricetracker.perfstats", DISPATCH_QUEUE_SERIAL);
  }
  return self;
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativePerfStatsSpecJSI>(params);
}

- (void)start
{
  dispatch_async(_queue, ^{
    [self resetWindow];
  });
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self->_displayLink) {
      return;
    }
    self->_displayLink = [CADisplayLink displayLinkWithTarget:self selector:@selector(onFrame:)];
    if (@available(iOS 15.0, *)) {
      // Without this, a 120 Hz display would report at most 60.
      float maximum = UIScreen.mainScreen.maximumFramesPerSecond;
      self->_displayLink.preferredFrameRateRange = CAFrameRateRangeMake(30, maximum, maximum);
    }
    // Common modes keep it counting while the user scrolls.
    [self->_displayLink addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
  });
}

- (void)stop
{
  dispatch_async(dispatch_get_main_queue(), ^{
    // Also releases the display link's strong reference to this object.
    [self->_displayLink invalidate];
    self->_displayLink = nil;
  });
}

- (void)sample:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(_queue, ^{
    CFTimeInterval elapsed = MAX(CACurrentMediaTime() - self->_lastWall, 0.001);
    double cpu = CpuSeconds() - self->_lastCpu;
    int frames = self->_frames.load();
    [self resetWindow];
    resolve(@{
      @"uiFps" : @(frames / elapsed),
      @"cpuPercent" : @(cpu * 100 / elapsed),
      @"ramMb" : @(FootprintMb()),
    });
  });
}

- (void)invalidate
{
  [self stop];
}

- (void)onFrame:(CADisplayLink *)link
{
  _frames.fetch_add(1);
}

- (void)resetWindow
{
  _frames.store(0);
  _lastWall = CACurrentMediaTime();
  _lastCpu = CpuSeconds();
}

@end
