export type Vector = { x: number; y: number; z: number };
export type FlightBody = { position: Vector; velocity: Vector };
export type FlightObstacle = { min: Vector; max: Vector };
export const TETHER_LENGTH = 7;
export const SPACEWALK_SUIT_SCALE = .85;
export function advanceFlight(body: FlightBody, thrust: Vector, brake: boolean, dt: number, dock: Vector, obstacles: FlightObstacle[]): FlightBody {
  const position = { ...body.position }, velocity = { ...body.velocity };
  const length = Math.hypot(thrust.x, thrust.y, thrust.z) || 1;
  const drag = Math.exp(-(brake ? 5 : .22) * dt);
  for (const axis of ['x', 'y', 'z'] as const) velocity[axis] = (velocity[axis] + thrust[axis] / Math.max(1, length) * .8 * dt) * drag;
  const speed = Math.hypot(velocity.x, velocity.y, velocity.z);
  if (speed > 1.2) for (const axis of ['x', 'y', 'z'] as const) velocity[axis] *= 1.2 / speed;
  for (const axis of ['x', 'y', 'z'] as const) position[axis] += velocity[axis] * dt;
  // Expanded hull volumes stop the suit passing through a deck, wall or roof.
  for (const box of obstacles) {
    const axes = ['x', 'y', 'z'] as const;
    const lo = { x: box.min.x - .3 * SPACEWALK_SUIT_SCALE, y: box.min.y - .53 * SPACEWALK_SUIT_SCALE, z: box.min.z - .3 * SPACEWALK_SUIT_SCALE };
    const hi = { x: box.max.x + .3 * SPACEWALK_SUIT_SCALE, y: box.max.y + .53 * SPACEWALK_SUIT_SCALE, z: box.max.z + .3 * SPACEWALK_SUIT_SCALE };
    if (!axes.every(axis => position[axis] > lo[axis] && position[axis] < hi[axis])) continue;
    let distance = Infinity, nearest: 'x' | 'y' | 'z' = 'x', edge = 0;
    for (const axis of axes) for (const value of [lo[axis], hi[axis]]) if (Math.abs(position[axis] - value) < distance) { distance = Math.abs(position[axis] - value); nearest = axis; edge = value; }
    position[nearest] = edge; velocity[nearest] = 0;
  }
  const delta = { x: position.x - dock.x, y: position.y - dock.y, z: position.z - dock.z };
  const distance = Math.hypot(delta.x, delta.y, delta.z);
  if (distance > TETHER_LENGTH) {
    const outward = (velocity.x * delta.x + velocity.y * delta.y + velocity.z * delta.z) / distance;
    for (const axis of ['x', 'y', 'z'] as const) {
      position[axis] = dock[axis] + delta[axis] / distance * TETHER_LENGTH;
      if (outward > 0) velocity[axis] -= delta[axis] / distance * outward;
    }
  }
  return { position, velocity };
}
