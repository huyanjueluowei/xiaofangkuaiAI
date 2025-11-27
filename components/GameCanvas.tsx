
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { GameState, Row, Projectile, Particle, BlockStatus } from '../types';
import { COLUMNS, BLOCK_ASPECT_RATIO, INITIAL_SPEED, PROJECTILE_SPEED, COLORS, SPEED_INCREMENT } from '../constants';
import { Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';

interface GameCanvasProps {
  onScoreUpdate: (score: number) => void;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ onScoreUpdate }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [gameState, setGameState] = useState<GameState>('start');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [muted, setMuted] = useState(false);

  const stateRef = useRef({
    rows: [] as Row[],
    projectiles: [] as Projectile[],
    particles: [] as Particle[],
    lastTime: 0,
    nextRowId: 0,
    nextProjId: 0,
    animationFrameId: 0,
    canvasWidth: 0,
    canvasHeight: 0,
    columnWidth: 0,
    blockHeight: 0,
    speed: INITIAL_SPEED,
    score: 0,
    isGameOver: false,
  });

  // --- Audio System ---

  const initAudio = () => {
    if (!audioCtxRef.current) {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContext) {
        audioCtxRef.current = new AudioContext();
      }
    }
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume();
    }
  };

  const playSound = useCallback((type: 'shatter' | 'crack' | 'stack' | 'shoot') => {
    if (muted || !audioCtxRef.current) return;
    const ctx = audioCtxRef.current;
    
    try {
      const t = ctx.currentTime;
      const gain = ctx.createGain();
      gain.connect(ctx.destination);

      if (type === 'shatter') {
        const freqs = [1200, 1500, 2000, 2500];
        freqs.forEach((f, i) => {
           const osc = ctx.createOscillator();
           osc.frequency.setValueAtTime(f + Math.random() * 200, t);
           osc.type = 'triangle';
           const localGain = ctx.createGain();
           localGain.gain.setValueAtTime(0.05, t);
           localGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3 + Math.random() * 0.2);
           osc.connect(localGain);
           localGain.connect(gain);
           osc.start(t);
           osc.stop(t + 0.5);
        });
      } else if (type === 'crack') {
        const osc = ctx.createOscillator();
        osc.frequency.setValueAtTime(600, t);
        osc.frequency.exponentialRampToValueAtTime(100, t + 0.1);
        osc.type = 'square';
        gain.gain.setValueAtTime(0.05, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(gain);
        osc.start(t);
        osc.stop(t + 0.1);

      } else if (type === 'stack') {
        const osc = ctx.createOscillator();
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(50, t + 0.1);
        osc.type = 'sine';
        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(gain);
        osc.start(t);
        osc.stop(t + 0.15);
      }
    } catch (e) {
      console.error(e);
    }
  }, [muted]);

  // --- Logic ---

  const createRow = (y: number, cols: number): Row => {
    const gapIndex = Math.floor(Math.random() * cols);
    const isGold = Math.random() < 0.1;
    
    const blocks = Array(cols).fill(null).map((_, i) => ({
      status: (i !== gapIndex ? 'filled' : 'empty') as BlockStatus,
      color: isGold ? COLORS.gold.base : COLORS.block.base,
    }));
    
    return {
      id: stateRef.current.nextRowId++,
      y,
      blocks,
      isGold,
      isDamaged: false,
      visualOffset: 0
    };
  };

  const createParticles = (x: number, y: number, color: string, count = 8) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      stateRef.current.particles.push({
        id: Math.random(),
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
        color,
      });
    }
  };

  const resetGame = () => {
    initAudio();
    const { blockHeight } = stateRef.current;
    
    stateRef.current.rows = [];
    stateRef.current.projectiles = [];
    stateRef.current.particles = [];
    stateRef.current.score = 0;
    stateRef.current.speed = INITIAL_SPEED;
    stateRef.current.isGameOver = false;
    
    for (let i = 0; i < 4; i++) {
        stateRef.current.rows.push(createRow(-blockHeight * (i + 1), COLUMNS));
    }
    
    setScore(0);
    onScoreUpdate(0);
    setGameState('playing');
  };

  const gameOver = () => {
    stateRef.current.isGameOver = true;
    setGameState('gameover');
    if (stateRef.current.score > highScore) {
      setHighScore(stateRef.current.score);
      localStorage.setItem('gap-filler-highscore', stateRef.current.score.toString());
    }
  };

  const update = (dt: number) => {
    const state = stateRef.current;
    if (state.isGameOver) return;

    // Speed
    const targetSpeed = INITIAL_SPEED + Math.floor(state.score / 10) * SPEED_INCREMENT;
    state.speed = targetSpeed;

    // Move Rows
    state.rows.forEach(row => {
      row.y += state.speed;
      // Decay visual offset (slide up animation)
      if (row.visualOffset > 0) {
        row.visualOffset = Math.max(0, row.visualOffset - 20); // Speed of animation
      }
    });

    // Spawn Rows
    // Find the row with the smallest Y (visual top)
    const topRow = state.rows.reduce((prev, curr) => (curr.y < prev.y ? curr : prev), state.rows[0]);
    if (!topRow || topRow.y > -state.blockHeight) {
      const startY = topRow ? topRow.y - state.blockHeight : -state.blockHeight;
      state.rows.push(createRow(startY, COLUMNS));
    }

    // Cleanup & Check Game Over
    const playerLineY = state.canvasHeight - 20;
    state.rows.sort((a, b) => a.y - b.y); // Sort by Y (Top to Bottom)
    state.rows = state.rows.filter(r => r.y < state.canvasHeight + 100);

    for (const row of state.rows) {
      if (row.y + state.blockHeight > playerLineY && !row.isClearing) {
         if (row.blocks.some(b => b.status !== 'empty')) {
           gameOver();
           return;
         }
      }
    }

    // Move Projectiles
    state.projectiles.forEach(p => {
      p.y -= PROJECTILE_SPEED;
    });

    // Collision Detection
    for (let pIndex = state.projectiles.length - 1; pIndex >= 0; pIndex--) {
      const p = state.projectiles[pIndex];
      let hitSolidIndex = -1; 

      // 1. Find the lowest solid block that blocks this projectile
      // Iterate from Bottom (High Y) to Top (Low Y)
      for (let rIndex = state.rows.length - 1; rIndex >= 0; rIndex--) {
        const row = state.rows[rIndex];
        if (row.isClearing) continue;

        const tolerance = state.blockHeight * 0.1;
        const pCenterY = p.y;
        // Collision box for the row
        const rTop = row.y + row.visualOffset;
        const rBottom = rTop + state.blockHeight;

        // Check if projectile is overlapping this row's vertical space
        if (pCenterY > rTop - tolerance && pCenterY < rBottom + tolerance) {
           const block = row.blocks[p.col];
           // Only solid blocks stop the projectile (Gold Gaps are NOT solid for movement)
           if (block.status === 'filled' || block.status === 'cracked') {
               hitSolidIndex = rIndex;
               break; 
           }
        }
      }

      // 2. Determine Target Row
      let targetRowIndex = -1;
      let hit = false; 

      if (hitSolidIndex !== -1) {
          // Hit a solid block. Target is the one BELOW it.
          targetRowIndex = hitSolidIndex + 1;
      } else {
          // Passed all rows. Check if we reached "Ceiling" (Top of Row 0)
          // We check if projectile has passed the Y threshold of the top row
          if (state.rows.length > 0 && p.y < state.rows[0].y + state.blockHeight + 10) { 
              targetRowIndex = 0;
          }
      }

      // 3. Process Hit on Target Row
      if (targetRowIndex !== -1) {
          // Create new row if targeting below bottom (stacking at the very bottom)
          if (targetRowIndex >= state.rows.length) {
               const prevRow = state.rows[state.rows.length - 1]; 
               const newRow: Row = {
                   id: state.nextRowId++,
                   y: prevRow.y + state.blockHeight,
                   blocks: Array(COLUMNS).fill(null).map(() => ({ status: 'empty', color: undefined })),
                   isGold: false,
                   isDamaged: false,
                   visualOffset: prevRow.visualOffset
               };
               state.rows.push(newRow);
          }
          
          const targetRow = state.rows[targetRowIndex];
          
          // Safety check: targetRow exists
          if (targetRow) {
            const targetBlock = targetRow.blocks[p.col];
            
            // Only interact if the slot is empty
            if (targetBlock.status === 'empty') {
                 if (targetRow.isGold) {
                     if (!targetRow.isDamaged) {
                         // Phase 1: Damage Gold Row
                         targetRow.isDamaged = true;
                         targetRow.blocks.forEach(b => {
                             if (b.status === 'filled') {
                                 b.status = 'cracked';
                                 b.color = COLORS.gold.crack;
                             }
                         });
                         playSound('crack');
                         createParticles(p.x, targetRow.y + state.blockHeight/2 + targetRow.visualOffset, COLORS.gold.base, 5);
                         hit = true;
                     } else {
                         // Phase 2: Clear Gold Row
                         targetBlock.status = 'filled';
                         targetBlock.color = COLORS.gold.base;
                         playSound('stack'); 
                         hit = true;
                         checkClear(targetRow, state);
                     }
                 } else {
                     // Normal Fill
                     targetBlock.status = 'filled';
                     targetBlock.color = COLORS.block.base;
                     playSound('stack');
                     hit = true;
                     checkClear(targetRow, state);
                 }
            } else {
                // Determine if we should stack below if target was already filled (rare edge case of rapid fire)
                // Just let it hit next frame.
            }
          }
      }

      if (hit || p.y < -200) {
        state.projectiles.splice(pIndex, 1);
      }
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const part = state.particles[i];
      part.x += part.vx;
      part.y += part.vy;
      part.life -= 0.05;
      if (part.life <= 0) state.particles.splice(i, 1);
    }

    // Clearing Animation
    for (let i = state.rows.length - 1; i >= 0; i--) {
      const row = state.rows[i];
      if (row.isClearing) {
        if (row.scale !== undefined) {
          row.scale -= 0.15; // Faster clear
          if (row.scale <= 0) state.rows.splice(i, 1);
        }
      }
    }
  };

  const checkClear = (row: Row, state: any) => {
       const hasGap = row.blocks.some(b => b.status === 'empty');
       if (!hasGap) {
           row.isClearing = true;
           row.scale = 1;
           state.score += 1;
           setScore(state.score);
           onScoreUpdate(state.score);
           playSound('shatter');

           // Particles
           row.blocks.forEach((_, idx) => {
               const px = idx * state.columnWidth + state.columnWidth/2;
               const py = row.y + state.blockHeight/2 + row.visualOffset;
               createParticles(px, py, COLORS.particle[Math.floor(Math.random()*COLORS.particle.length)], 5);
           });

           // SHIFT ROWS UP ANIMATION
           // For every row with Y > clearedRowY, move Y up by height
           // But use visualOffset to smooth it out.
           const clearedY = row.y;
           const height = state.blockHeight;
           
           state.rows.forEach((r: Row) => {
               if (r.y > clearedY && !r.isClearing) {
                   r.y -= height;
                   r.visualOffset += height; // "Lag" behind visually, then decay to 0
               }
           });
       }
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const state = stateRef.current;
    const { canvasWidth, canvasHeight, columnWidth, blockHeight } = state;

    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    ctx.strokeStyle = COLORS.gridLines;
    ctx.lineWidth = 1;
    for (let i = 1; i < COLUMNS; i++) {
      ctx.beginPath();
      ctx.moveTo(i * columnWidth, 0);
      ctx.lineTo(i * columnWidth, canvasHeight);
      ctx.stroke();
    }

    // Draw Rows
    state.rows.forEach(row => {
      const y = row.y + row.visualOffset; // Apply animation offset
      const scale = row.scale ?? 1;
      const drawHeight = blockHeight * scale;
      const yOffset = (blockHeight - drawHeight) / 2;
      const finalY = y + yOffset;

      row.blocks.forEach((block, colIndex) => {
        if (block.status === 'empty') return;

        const x = colIndex * columnWidth;
        const padding = 2;
        const width = columnWidth - padding * 2;
        const height = drawHeight - padding * 2;
        const drawX = x + padding + (columnWidth * (1 - scale)) / 2;

        // Base color
        ctx.fillStyle = block.color || COLORS.block.base;
        ctx.beginPath();
        ctx.roundRect(drawX, finalY + padding, width * scale, height, 4);
        ctx.fill();
        
        // Highlight (Bevel effect)
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.beginPath();
        ctx.roundRect(drawX, finalY + padding, width * scale, height * 0.4, 4);
        ctx.fill();

        // Cracked Texture
        if (block.status === 'cracked') {
            ctx.strokeStyle = '#451a03'; // Darker crack
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(drawX + width * 0.3, finalY + padding + height * 0.2);
            ctx.lineTo(drawX + width * 0.7, finalY + height * 0.8);
            ctx.moveTo(drawX + width * 0.7, finalY + padding + height * 0.2);
            ctx.lineTo(drawX + width * 0.3, finalY + height * 0.8);
            ctx.stroke();
        }
      });
    });

    // Projectiles
    state.projectiles.forEach(p => {
      ctx.fillStyle = p.color;
      const pSize = columnWidth * 0.7; 
      const x = p.x - pSize / 2;
      const y = p.y - pSize / 2;
      
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.roundRect(x, y, pSize, pSize, 3);
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    // Particles
    state.particles.forEach(p => {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.random() * 3 + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1.0;
    });

    // Danger Line
    const lineY = canvasHeight - 20;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(canvasWidth, lineY);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  const loop = (time: number) => {
    if (!stateRef.current.lastTime) stateRef.current.lastTime = time;
    const dt = time - stateRef.current.lastTime;
    stateRef.current.lastTime = time;

    update(dt);
    
    if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) draw(ctx);
    }

    stateRef.current.animationFrameId = requestAnimationFrame(loop);
  };

  const handleResize = useCallback(() => {
    if (containerRef.current && canvasRef.current) {
      const { clientWidth, clientHeight } = containerRef.current;
      canvasRef.current.width = clientWidth;
      canvasRef.current.height = clientHeight;
      
      stateRef.current.canvasWidth = clientWidth;
      stateRef.current.canvasHeight = clientHeight;
      stateRef.current.columnWidth = clientWidth / COLUMNS;
      stateRef.current.blockHeight = stateRef.current.columnWidth * BLOCK_ASPECT_RATIO;
    }
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'playing') {
        return;
    }
    initAudio();

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const col = Math.floor(x / stateRef.current.columnWidth);
    
    if (col >= 0 && col < COLUMNS) {
      const centerX = col * stateRef.current.columnWidth + stateRef.current.columnWidth / 2;
      const startY = stateRef.current.canvasHeight - 40;

      stateRef.current.projectiles.push({
        id: stateRef.current.nextProjId++,
        x: centerX,
        y: startY,
        col: col,
        color: COLORS.projectile,
      });
    }
  };

  useEffect(() => {
    handleResize();
    window.addEventListener('resize', handleResize);
    const saved = localStorage.getItem('gap-filler-highscore');
    if (saved) setHighScore(parseInt(saved, 10));

    stateRef.current.animationFrameId = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(stateRef.current.animationFrameId);
      if (audioCtxRef.current) audioCtxRef.current.close();
    };
  }, [handleResize]);

  return (
    <div ref={containerRef} className="relative w-full h-full max-w-lg mx-auto bg-slate-900 shadow-2xl overflow-hidden rounded-xl border border-slate-800">
      <canvas
        ref={canvasRef}
        className="block w-full h-full cursor-pointer touch-none"
        onPointerDown={handlePointerDown}
      />

      <div className="absolute top-4 left-4 text-white font-bold text-xl drop-shadow-md z-10 pointer-events-none">
        {score}
      </div>
      
      <div className="absolute top-4 right-4 flex items-center gap-3 z-10">
         <button 
           onClick={() => setMuted(!muted)}
           className="p-2 bg-slate-800/50 rounded-full text-white hover:bg-slate-700/50 transition-colors"
         >
           {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
         </button>
         <div className="text-slate-400 font-bold text-sm flex items-center gap-1 pointer-events-none">
            <Trophy size={14} /> {highScore}
         </div>
      </div>

      {gameState === 'start' && (
        <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center text-white z-20">
          <h1 className="text-4xl font-extrabold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-yellow-600">
            GAP FILLER
          </h1>
          <p className="text-slate-300 mb-8 text-center max-w-[80%] text-sm">
            Tap column to shoot.<br/>
            Fill gaps to clear.<br/>
            <span className="text-amber-400">Gold Rows</span>: Shoot gap to Crack (Others break),<br/>shoot again to Clear!
          </p>
          <button
            onClick={resetGame}
            className="flex items-center gap-2 px-8 py-4 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-full transition-all transform hover:scale-105 shadow-lg shadow-amber-500/30"
          >
            <Play fill="currentColor" /> Start Game
          </button>
        </div>
      )}

      {gameState === 'gameover' && (
        <div className="absolute inset-0 bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-center text-white z-20 animate-in fade-in duration-300">
          <h2 className="text-3xl font-bold mb-2 text-red-500">Game Over</h2>
          <div className="text-6xl font-black mb-4">{score}</div>
          <p className="text-slate-400 mb-8">Best: {highScore}</p>
          <button
            onClick={resetGame}
            className="flex items-center gap-2 px-8 py-4 bg-white text-slate-900 hover:bg-slate-200 font-bold rounded-full transition-all transform hover:scale-105 shadow-xl"
          >
            <RotateCcw size={20} /> Try Again
          </button>
        </div>
      )}
    </div>
  );
};

export default GameCanvas;
