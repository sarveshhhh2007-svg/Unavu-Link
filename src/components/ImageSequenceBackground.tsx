"use client";

import { useEffect, useRef, useState } from "react";

interface ImageSequenceBackgroundProps {
  isSuccess: boolean;
  onAnimationComplete: () => void;
}

// Utility: Linear Interpolation for Smooth 3D Tilting
const lerp = (start: number, end: number, factor: number) => {
  return start + (end - start) * factor;
};

export function ImageSequenceBackground({ isSuccess, onAnimationComplete }: ImageSequenceBackgroundProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  
  const [imagesLoaded, setImagesLoaded] = useState(false);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  
  // Synchronous Logic State entirely stripped of library abstractions
  const stateRef = useRef({
    frame: 0,
    playSpeed: 0.5, // 30Hz relative floor mapping targeting native 60fps cycles
    mouseX: 0, 
    mouseY: 0,
    currentRotateX: 0, 
    currentRotateY: 0,
    burstStartedAt: null as number | null
  });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      stateRef.current.mouseX = x * 5;
      stateRef.current.mouseY = y * 5;
    };
    
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  useEffect(() => {
    const loadImages = async () => {
      const loadPromises = [];
      const totalFrames = 80;
      
      for (let i = 0; i < totalFrames; i++) {
        const indexNumber = i.toString().padStart(3, '0');
        const src = `/Energy_filaments_grow_202604120003_000/Energy_filaments_grow_202604120003_${indexNumber}.jpg`;
        
        const promise = new Promise<HTMLImageElement>((resolve) => {
          const img = new Image();
          img.src = src;
          img.onload = () => resolve(img);
          img.onerror = () => resolve(img); 
        });
        loadPromises.push(promise);
      }
      
      imagesRef.current = await Promise.all(loadPromises);
      setImagesLoaded(true);
    };
    
    loadImages();
  }, []);

  useEffect(() => {
    if (!imagesLoaded || imagesRef.current.length === 0) return;
    
    let isAnimating = true;
    let reqId: number;
    let lastTime = performance.now();
    const imagesArray = imagesRef.current;
    
    const render = (time: number) => {
       if (!isAnimating) return;
       const dt = time - lastTime;
       lastTime = time;
       const s = stateRef.current;

       // 1. Lerp Mouse Parallax Calculations (Extremely Smooth dampening)
       s.currentRotateX = lerp(s.currentRotateX, -s.mouseY, 0.015);
       s.currentRotateY = lerp(s.currentRotateY, s.mouseX, 0.015);

       if (wrapperRef.current) {
          wrapperRef.current.style.transform = `rotateX(${s.currentRotateX}deg) rotateY(${s.currentRotateY}deg) scale(1.05)`;
       }

       // 2. Base Looping Logic / Transition Logic
       let isTransitioning = false;
       
       if (!isSuccess) {
         // Locked relative tick syncing
         const safeDt = Math.min(dt, 50); 
         s.frame = (s.frame + (safeDt / 16.66) * s.playSpeed) % imagesArray.length;
       } else {
         isTransitioning = true;
         if (s.burstStartedAt === null) s.burstStartedAt = time;
         
         const elapsed = time - s.burstStartedAt;
         const duration = 1500;
         const progress = Math.min(elapsed / duration, 1);
         const easeProgress = 1 - Math.pow(1 - progress, 3);
         
         s.frame = lerp(s.frame, imagesArray.length - 1, easeProgress);
         
         if (canvasRef.current) {
             const opacityLevel = Math.max(0, 1 - Math.pow(progress, 4));
             canvasRef.current.style.opacity = (opacityLevel * 0.6).toString();
         }
         
         if (progress >= 1) {
             onAnimationComplete();
             isAnimating = false;
         }
       }

       // 3. Central Canvas Draw Executions
       const canvas = canvasRef.current;
       const ctx = canvas?.getContext('2d');
       
       if (canvas && ctx) {
         if (canvas.width !== window.innerWidth) canvas.width = window.innerWidth;
         if (canvas.height !== window.innerHeight) canvas.height = window.innerHeight;
         
         const frameIndex = Math.max(0, Math.min(imagesArray.length - 1, Math.floor(s.frame)));
         const currentFrameImg = imagesArray[frameIndex];
         
         ctx.clearRect(0,0, canvas.width, canvas.height);
         
         if (isTransitioning && currentFrameImg) {
            const glowStrength = Math.min((time - (s.burstStartedAt || time)) / 500, 2);
            ctx.globalCompositeOperation = 'screen';
            ctx.drawImage(currentFrameImg, glowStrength * 10, 0, canvas.width, canvas.height);
            
            ctx.globalCompositeOperation = 'screen';
            ctx.fillStyle = 'rgba(0,40,255,0.8)';
            ctx.drawImage(currentFrameImg, -glowStrength * 10, 0, canvas.width, canvas.height);
            
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 0.5;
         }

         if (currentFrameImg) {
           ctx.drawImage(currentFrameImg, 0, 0, canvas.width, canvas.height);
         }
         
         ctx.globalAlpha = 1.0;
       }
       
       if (isAnimating) {
         reqId = requestAnimationFrame(render);
       }
    };
    reqId = requestAnimationFrame(render);
    
    return () => {
        isAnimating = false;
        cancelAnimationFrame(reqId);
    };
  }, [imagesLoaded, isSuccess, onAnimationComplete]);

  return (
    <div 
      ref={containerRef}
      className="absolute inset-0 z-0 flex justify-center items-center overflow-hidden bg-[#0B0E14]"
      style={{ perspective: "1200px" }}
    >
      <div
        ref={wrapperRef}
        className="w-[110%] h-[110%] pointer-events-none origin-center"
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full object-cover opacity-60 mix-blend-screen pointer-events-none"
          style={{ willChange: "transform, opacity" }}
        />
      </div>
    </div>
  );
}
