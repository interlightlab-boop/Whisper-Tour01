import React, { useEffect, useRef } from 'react';
import { AudioVisualizerService } from '../services/audioService';

interface VisualizerProps {
  stream: MediaStream | null;
  isActive: boolean;
}

const Visualizer: React.FC<VisualizerProps> = ({ stream, isActive }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const visualizerRef = useRef<AudioVisualizerService>(new AudioVisualizerService());

  useEffect(() => {
    if (isActive && stream && canvasRef.current) {
      visualizerRef.current.initialize(stream);
      visualizerRef.current.draw(canvasRef.current);
    } else {
      visualizerRef.current.cleanup();
    }

    return () => {
      visualizerRef.current.cleanup();
    };
  }, [stream, isActive]);

  return (
    <div className="w-full h-32 bg-gray-900 rounded-lg overflow-hidden border border-gray-700 shadow-inner relative">
      {!isActive && (
        <div className="absolute inset-0 flex items-center justify-center text-gray-500 text-sm">
          소리 신호 없음
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={600}
        height={150}
        className="w-full h-full object-cover opacity-90"
      />
    </div>
  );
};

export default Visualizer;