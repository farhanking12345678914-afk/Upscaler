import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronsLeftRight } from 'lucide-react';

interface ComparisonSliderProps {
  beforeUrl: string;
  afterUrl: string;
  format: string;
}

export const ComparisonSlider: React.FC<ComparisonSliderProps> = ({ beforeUrl, afterUrl, format }) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isResizing, setIsResizing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = () => setIsResizing(true);
  const handleMouseUp = () => setIsResizing(false);

  const handleMove = useCallback((clientX: number) => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
      const percentage = (x / rect.width) * 100;
      setSliderPosition(percentage);
    }
  }, []);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isResizing) handleMove(e.clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (isResizing) handleMove(e.touches[0].clientX);
  };

  useEffect(() => {
    const stopResizing = () => setIsResizing(false);
    window.addEventListener('mouseup', stopResizing);
    window.addEventListener('touchend', stopResizing);
    return () => {
      window.removeEventListener('mouseup', stopResizing);
      window.removeEventListener('touchend', stopResizing);
    };
  }, []);

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-64 md:h-96 rounded-lg overflow-hidden cursor-col-resize select-none bg-gray-900 border border-gray-700"
      onMouseDown={handleMouseDown}
      onTouchStart={handleMouseDown}
      onMouseMove={handleMouseMove}
      onTouchMove={handleTouchMove}
    >
      {/* Before Image (Background) */}
      <img 
        src={beforeUrl} 
        alt="Original" 
        className="absolute inset-0 w-full h-full object-contain pointer-events-none" 
      />
      
      {/* Label Before */}
      <div className="absolute top-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded backdrop-blur-sm z-10">
        Original
      </div>

      {/* After Image (Clipped) */}
      <div 
        className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
      >
        <img 
          src={afterUrl} 
          alt="Enhanced" 
          className="absolute inset-0 w-full h-full object-contain" 
        />
      </div>

       {/* Label After */}
       <div className="absolute top-2 right-2 bg-indigo-600/80 text-white text-xs px-2 py-1 rounded backdrop-blur-sm z-10">
        Enhanced {format.split('/')[1].toUpperCase()}
      </div>

      {/* Slider Handle */}
      <div 
        className="absolute top-0 bottom-0 w-1 bg-white cursor-col-resize z-20 shadow-[0_0_10px_rgba(0,0,0,0.5)]"
        style={{ left: `${sliderPosition}%` }}
      >
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-lg">
          <ChevronsLeftRight className="w-4 h-4 text-gray-900" />
        </div>
      </div>
    </div>
  );
};