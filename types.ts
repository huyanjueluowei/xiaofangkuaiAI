
export type GameState = 'start' | 'playing' | 'gameover';

export type BlockStatus = 'empty' | 'filled' | 'cracked';

export interface Block {
  status: BlockStatus; // 'filled' = normal/gold, 'cracked' = damaged gold, 'empty' = gap
  color?: string;
}

export interface Row {
  id: number;
  y: number;
  blocks: Block[];
  isClearing?: boolean;
  scale?: number;
  isGold: boolean;
  isDamaged: boolean; // True after first hit on Gold Row gap
  visualOffset: number; // For shift-up animation
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  col: number;
  color: string;
}

export interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}
