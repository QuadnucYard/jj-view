/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Shared layout constants for the CommitGraph webview.
 * Centralizing these ensures that the SVG graph and the HTML text rows
 * stay perfectly synchronized in height and horizontal positioning.
 */

export const LANE_WIDTH = 16;

/**
 * Lane pitch compression steps, derived from the graph layout demo. When the
 * available width cannot hold every lane at the natural pitch, the graph uses
 * narrower lanes instead of pushing the text content off screen.
 *
 * Every lane stays visible: with no lane-window control in this view, the
 * narrowest step is chosen so nodes (12px across including their stroke) never
 * overlap. Lane counts beyond that floor widen the graph instead of clipping.
 */
export const LANE_PITCH_STEPS = [LANE_WIDTH, 14, 12] as const;
export const MIN_LANE_PITCH = 12;
/** Share of the view width the graph column may occupy. */
export const LANE_AREA_RATIO = 0.29;
export const LANE_AREA_COMPACT_RATIO = 0.32;
export const LANE_AREA_MAX_WIDTH = 420;
export const LANE_AREA_COMPACT_WIDTH = 850;

export const ROW_HEIGHT_NORMAL = 28;
export const ROW_HEIGHT_EXPANDED = 48;
export const ROW_HEIGHT_ELISION = 10;
export const LEFT_MARGIN = 12;
export const COMMIT_ROW_PADDING_LEFT = 6;

// Derived constants
export const ROW_CENTER_Y = ROW_HEIGHT_NORMAL / 2;
