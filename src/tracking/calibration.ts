import { clamp } from '../core/math';

/** Comfortable hand range, in display-space units, measured during calibration. */
export interface Calibration {
  neutralX: number;
  neutralY: number;
  /** Distance from neutral to the comfortable top / bottom of the reach. */
  up: number;
  down: number;
  /** Horizontal half-range. */
  side: number;
  calibrated: boolean;
}

export type ControlMapping = 'calibrated' | 'absolute';

export const DEFAULT_CALIBRATION: Calibration = {
  neutralX: 0.5,
  neutralY: 0.5,
  up: 0.28,
  down: 0.28,
  side: 0.3,
  calibrated: false,
};

const MIN_RANGE = 0.08;

/** Build a calibration from three held positions (centre, top, bottom).
 *  Horizontal range is derived from vertical reach scaled by the camera
 *  aspect (height / width) so one calibration covers both axes. */
export function computeCalibration(
  center: { x: number; y: number },
  top: { y: number },
  bottom: { y: number },
  aspectHOverW = 1,
): Calibration {
  const up = Math.max(MIN_RANGE, center.y - top.y);
  const down = Math.max(MIN_RANGE, bottom.y - center.y);
  return {
    neutralX: center.x,
    neutralY: center.y,
    up,
    down,
    side: clamp(((up + down) / 2) * aspectHOverW, MIN_RANGE, 0.5),
    calibrated: true,
  };
}

/**
 * Map a display-space hand position to control space (0..1).
 * - `calibrated`: relative to the player's neutral pose; the comfortable reach
 *   spans the full screen. Sensitivity > 1 means less movement is needed.
 * - `absolute`: the central 80% of the camera frame maps to the full screen.
 */
export function mapToControl(
  x: number,
  y: number,
  cal: Calibration,
  sensitivity: number,
  mapping: ControlMapping,
): { x: number; y: number } {
  if (mapping === 'absolute') {
    const s = 0.4 / sensitivity;
    return { x: clamp(0.5 + (x - 0.5) * (0.5 / s), 0, 1), y: clamp(0.5 + (y - 0.5) * (0.5 / s), 0, 1) };
  }
  const dy = y - cal.neutralY;
  const ny = dy < 0 ? dy / cal.up : dy / cal.down;
  const nx = (x - cal.neutralX) / cal.side;
  return { x: clamp(0.5 + 0.5 * nx * sensitivity, 0, 1), y: clamp(0.5 + 0.5 * ny * sensitivity, 0, 1) };
}
