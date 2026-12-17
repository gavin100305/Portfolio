export const touchMotionQuery = "(hover: none) and (pointer: coarse)";
export const elaborateMotionDisabledQuery = `(prefers-reduced-motion: reduce), ${touchMotionQuery}`;

// These canvases extend at least 180px past each viewport edge. Absorb small
// browser toolbar movements in that margin instead of clearing the GPU buffers.
export function bufferedViewHeight(previous: number) {
  const height = window.innerHeight;
  return previous && Math.abs(height - previous) <= 100 && matchMedia(touchMotionQuery).matches
    ? previous : height;
}
