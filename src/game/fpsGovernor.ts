/**
 * Frame-time governor that keeps the three.js renderer near a target frame rate
 * (default 90 FPS) by combining:
 *  - a dynamic resolution scale (0.45 .. 1.0) applied on top of the base DPR
 *  - derived quality tiers for shadows, bloom and terrain distance
 *
 * Pure math + tiny state machine: no DOM or WebGL dependency so it can be unit
 * tested from node:test.
 */

export interface FpsGovernorOptions {
  targetFps?: number;
  /** Smallest render-scale multiplier allowed (never go below this). */
  minScale?: number;
  /** How many consecutive good samples are required before raising scale. */
  raiseHoldFrames?: number;
}

export interface FpsGovernorSnapshot {
  /** Multiplier in [minScale, 1] applied on top of the base device pixel ratio. */
  scale: number;
  /** Smoothed frames-per-second value. */
  fps: number;
  /** 0 = full detail, 1 = reduced, 2 = minimal. */
  tier: 0 | 1 | 2;
  /** True when blooms/post-processing should be skipped this frame. */
  skipPostProcessing: boolean;
  /** Multiplier for shadow refresh stride (>= 1). */
  shadowStrideMul: number;
  /** Multiplier for terrain/prop draw distance. */
  drawDistanceMul: number;
  /** True when a render-scale change actually occurred on this sample. */
  changed: boolean;
}

const DEFAULT_TARGET_FPS = 90;
const MIN_SCALE = 0.45;
const MAX_SCALE = 1.0;
const EMA_ALPHA = 0.12;
/** Drop scale immediately once FPS falls under this fraction of target. */
const DROP_THRESHOLD = 0.92;
/** Only raise scale once FPS is comfortably above this fraction of target. */
const RAISE_THRESHOLD = 0.98;
const SCALE_STEP_DOWN = 0.08;
const SCALE_STEP_UP = 0.04;

export class FpsGovernor {
  private readonly targetFps: number;
  private readonly minScale: number;
  private readonly raiseHoldFrames: number;

  private emaFps: number;
  private scale = 1;
  private tier: 0 | 1 | 2 = 0;
  private goodFrames = 0;
  private cooldown = 0;

  constructor(options: FpsGovernorOptions = {}) {
    this.targetFps = Math.max(24, options.targetFps ?? DEFAULT_TARGET_FPS);
    this.minScale = Math.min(1, Math.max(0.25, options.minScale ?? MIN_SCALE));
    this.raiseHoldFrames = Math.max(10, options.raiseHoldFrames ?? 70);
    this.emaFps = this.targetFps;
  }

  /**
   * Feed a frame delta in seconds. Returns the updated governor snapshot.
   * Call once per rendered frame.
   */
  public sample(dtSeconds: number): FpsGovernorSnapshot {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
      return this.snapshot(false);
    }
    // Clamp gigantic hitches (tab switch / shader compile) so they do not
    // permanently park the governor at minimum scale.
    const dt = Math.min(dtSeconds, 0.25);
    const instFps = 1 / dt;
    this.emaFps = this.emaFps + (instFps - this.emaFps) * EMA_ALPHA;

    const prevScale = this.scale;
    const prevTier = this.tier;
    if (this.cooldown > 0) this.cooldown--;

    if (this.emaFps < this.targetFps * DROP_THRESHOLD) {
      this.goodFrames = 0;
      if (this.cooldown === 0 && this.scale > this.minScale) {
        // Proportional drop: the further below target, the larger the cut.
        const deficit = 1 - this.emaFps / (this.targetFps * DROP_THRESHOLD);
        const step = SCALE_STEP_DOWN * (1 + Math.min(2, deficit * 3));
        this.scale = Math.max(this.minScale, this.scale - step);
        this.cooldown = 18;
      }
    } else if (this.emaFps >= this.targetFps * RAISE_THRESHOLD) {
      this.goodFrames++;
      if (this.cooldown === 0 && this.goodFrames >= this.raiseHoldFrames && this.scale < MAX_SCALE) {
        this.scale = Math.min(MAX_SCALE, this.scale + SCALE_STEP_UP);
        this.goodFrames = Math.max(0, this.raiseHoldFrames - 25);
      }
    } else {
      this.goodFrames = Math.max(0, this.goodFrames - 2);
    }

    this.tier = this.scale < 0.62 ? 2 : this.scale < 0.82 ? 1 : 0;
    const changed = Math.abs(this.scale - prevScale) > 1e-4 || this.tier !== prevTier;
    return this.snapshot(changed);
  }

  /** Force the governor back to full scale (e.g. after changing presets). */
  public reset(): void {
    this.emaFps = this.targetFps;
    this.scale = 1;
    this.tier = 0;
    this.goodFrames = 0;
    this.cooldown = 0;
  }

  public current(): FpsGovernorSnapshot {
    return this.snapshot(false);
  }

  private snapshot(changed: boolean): FpsGovernorSnapshot {
    return {
      scale: Math.round(this.scale * 1000) / 1000,
      fps: Math.round(this.emaFps * 10) / 10,
      tier: this.tier,
      skipPostProcessing: this.tier >= 2,
      shadowStrideMul: this.tier === 2 ? 3 : this.tier === 1 ? 2 : 1,
      drawDistanceMul: this.tier === 2 ? 0.62 : this.tier === 1 ? 0.82 : 1,
      changed,
    };
  }
}

/**
 * Resolve the final pixel ratio for the renderer given a base ratio and the
 * governor's dynamic scale. Always clamps to >= 0.5 so the image never becomes
 * a blurry mess, and rounds to 2 decimals to avoid pointless canvas resizes.
 */
export function resolveGovernedPixelRatio(baseRatio: number, governorScale: number): number {
  const safeBase = Math.max(0.5, Number.isFinite(baseRatio) ? baseRatio : 1);
  const safeScale = Math.min(1, Math.max(0.25, Number.isFinite(governorScale) ? governorScale : 1));
  return Math.round(Math.max(0.5, safeBase * safeScale) * 100) / 100;
}
