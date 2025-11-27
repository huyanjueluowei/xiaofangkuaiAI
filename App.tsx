import React, { useState } from 'react';
import GameCanvas from './components/GameCanvas';

const App: React.FC = () => {
  // We can lift state here if we need global app context, 
  // but for this game, most state is self-contained in GameCanvas logic.
  
  return (
    <div className="w-full h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
      {/* Game Container */}
      <div className="w-full h-full max-h-[800px] flex flex-col">
        <GameCanvas onScoreUpdate={(val) => console.log('Score:', val)} />
      </div>
      
      {/* Footer / Instructions */}
      <div className="mt-4 text-slate-500 text-xs text-center">
        Made with React & Canvas
      </div>
    </div>
  );
};

export default App;
