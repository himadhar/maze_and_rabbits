import { RABBIT_RADIUS } from '../config/constants';

export function inRabbitRange(
  player: { x: number; y: number; radius: number },
  rabbit: { x: number; y: number },
  rabbitRadius = RABBIT_RADIUS,
): boolean {
  const dx = player.x - rabbit.x;
  const dy = player.y - rabbit.y;
  const range = player.radius + rabbitRadius;
  return dx * dx + dy * dy <= range * range;
}
