"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { MetalType, DiamondShape } from "./Ring360CanvasRenderer";

interface Ring360ViewerProps {
  initialMetal?: MetalType;
  initialShape?: DiamondShape;
  referenceImageUrl?: string;
  className?: string;
  onOpenVirtualTryOn?: () => void;
}

export default function Ring360Viewer({
  className = "",
  onOpenVirtualTryOn,
}: Ring360ViewerProps) {
  // Rotation state: 192 local photorealistic frames
  const totalFrames = 192;
  const [currentFrame, setCurrentFrame] = useState<number>(1);

  // Zoom and Pan state
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [interactionMode, setInteractionMode] = useState<"rotate" | "pan">("rotate");

  // In-memory decoded image cache & progressive preloader state
  const [loadedFrameSet, setLoadedFrameSet] = useState<ReadonlySet<number>>(() => new Set());
  const loadedImagesRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const inFlightFramesRef = useRef<Set<number>>(new Set());
  const activeTargetFrameRef = useRef<number>(2);

  // Drag interaction tracking
  const isDraggingRef = useRef<boolean>(false);
  const lastXRef = useRef<number>(0);
  const lastYRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);

  const intCurrentFrame = Math.round(currentFrame);
  const normalizedFrame = ((intCurrentFrame % totalFrames) + totalFrames) % totalFrames;
  const currentDegrees = Math.round((normalizedFrame / totalFrames) * 360) % 360;

  // Local 192-Frame Path Generator (Saved in public/ring-360-frames/)
  const getLocal192FrameUrl = useCallback((frameIdx: number) => {
    const normalized = (((Math.round(frameIdx) % 192) + 192) % 192) + 1;
    const padded = String(normalized).padStart(3, "0");
    return `/ring-360-frames/frame-${padded}.jpg`;
  }, []);

  const targetLocalFrameNum = normalizedFrame + 1;

  useEffect(() => {
    activeTargetFrameRef.current = targetLocalFrameNum;
  }, [targetLocalFrameNum]);

  const loadLocalFrame = useCallback(
    (frameNum: number): Promise<void> => {
      const normalized = ((((frameNum - 1) % 192) + 192) % 192) + 1;
      if (
        loadedImagesRef.current.has(normalized) ||
        inFlightFramesRef.current.has(normalized)
      ) {
        return Promise.resolve();
      }

      inFlightFramesRef.current.add(normalized);

      return new Promise<void>((resolve) => {
        const img = new window.Image();
        img.decoding = "async";
        img.onload = async () => {
          try {
            if (typeof img.decode === "function") {
              await img.decode();
            }
          } catch {
            // Ignore decode errors; image is still usable once loaded
          }
          inFlightFramesRef.current.delete(normalized);
          loadedImagesRef.current.set(normalized, img);
          setLoadedFrameSet((prev) => {
            if (prev.has(normalized)) return prev;
            const next = new Set(prev);
            next.add(normalized);
            return next;
          });
          resolve();
        };
        img.onerror = () => {
          inFlightFramesRef.current.delete(normalized);
          resolve();
        };
        img.src = getLocal192FrameUrl(normalized);
      });
    },
    [getLocal192FrameUrl]
  );

  // Progressive, concurrency-limited preload (avoids 192 simultaneous requests on server)
  useEffect(() => {
    if (loadedImagesRef.current.size >= 192) {
      return;
    }

    let cancelled = false;

    const priorityOrder: number[] = [];
    const seen = new Set<number>();
    const addFrame = (f: number) => {
      if (!seen.has(f)) {
        seen.add(f);
        priorityOrder.push(f);
      }
    };

    // Priority: initial frame -> 9 keyframes -> every 4th -> every 2nd -> rest
    addFrame(activeTargetFrameRef.current);
    [1, 24, 48, 72, 96, 120, 144, 168, 192].forEach(addFrame);
    for (const step of [4, 2, 1]) {
      for (let i = 1; i <= 192; i += step) {
        addFrame(i);
      }
    }

    const queue = priorityOrder.filter(
      (f) => !loadedImagesRef.current.has(f)
    );

    const CONCURRENCY = 6;
    const worker = async () => {
      while (!cancelled && queue.length > 0) {
        const nextFrame = queue.shift();
        if (nextFrame !== undefined) {
          await loadLocalFrame(nextFrame);
        }
      }
    };

    const startTimer = setTimeout(() => {
      if (cancelled) return;
      void Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () =>
          worker()
        )
      );
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(startTimer);
    };
  }, [loadLocalFrame]);

  // Prioritize the active frame immediately if user scrubs to an unloaded frame
  useEffect(() => {
    if (!loadedImagesRef.current.has(targetLocalFrameNum)) {
      loadLocalFrame(targetLocalFrameNum);
    }
  }, [targetLocalFrameNum, loadLocalFrame]);

  // Inertia glide when drag is released
  const applyInertia = useCallback(() => {
    if (Math.abs(velocityRef.current) < 0.05) {
      velocityRef.current = 0;
      return;
    }

    setCurrentFrame((prev) => {
      const next = prev + velocityRef.current;
      return ((next % totalFrames) + totalFrames) % totalFrames;
    });

    velocityRef.current *= 0.92;
    animFrameRef.current = requestAnimationFrame(applyInertia);
  }, []);

  // Pointer Drag Handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;
    velocityRef.current = 0;
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;

    const deltaX = e.clientX - lastXRef.current;
    const deltaY = e.clientY - lastYRef.current;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;

    if (interactionMode === "pan" && zoom > 1) {
      setPan((prev) => ({
        x: prev.x + deltaX,
        y: prev.y + deltaY,
      }));
    } else {
      // Rotation Mode: horizontal drag changes frame
      const sensitivity = 0.75;
      const frameDelta = -deltaX * sensitivity;
      velocityRef.current = frameDelta * 0.45;

      setCurrentFrame((prev) => {
        const next = prev + frameDelta;
        return ((next % totalFrames) + totalFrames) % totalFrames;
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);

    if (interactionMode === "rotate" && Math.abs(velocityRef.current) > 0.1) {
      animFrameRef.current = requestAnimationFrame(applyInertia);
    }
  };

  // Zoom control
  const handleZoomChange = (newZoom: number) => {
    const clamped = Math.max(1, Math.min(4, newZoom));
    setZoom(clamped);
    if (clamped === 1) {
      setPan({ x: 0, y: 0 });
      setInteractionMode("rotate");
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        setCurrentFrame((prev) => (prev - 1 + totalFrames) % totalFrames);
      } else if (e.key === "ArrowRight") {
        setCurrentFrame((prev) => (prev + 1) % totalFrames);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Active Image URL for Current Frame (falls back to nearest loaded frame while streaming)
  const getCurrentFrameUrl = () => {
    const target = targetLocalFrameNum;
    if (loadedFrameSet.size === 0 || loadedFrameSet.has(target)) {
      return getLocal192FrameUrl(target);
    }
    let bestFrame = target;
    let bestDist = Infinity;
    for (const frameNum of loadedFrameSet) {
      const rawDiff = Math.abs(frameNum - target);
      const circularDist = Math.min(rawDiff, 192 - rawDiff);
      if (circularDist < bestDist) {
        bestDist = circularDist;
        bestFrame = frameNum;
      }
    }
    return getLocal192FrameUrl(bestFrame);
  };

  return (
    <div className={`flex flex-col w-full h-full select-none justify-between overflow-hidden ${className}`}>
      {/* Top Mode Bar */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-stone-200 shrink-0 text-xs">
        <div className="flex items-center flex-wrap gap-1.5 p-1 bg-stone-100 rounded-xl text-xs font-medium">
          {/* Real Local Downloaded 192-Frame 360 Spin */}
          <button
            onClick={() => setCurrentFrame(1)}
            className="px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer bg-amber-600 text-white shadow-sm font-semibold"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
            <span>Secret Garden 360° (192 Local Frames)</span>
          </button>
        </div>
      </div>

      {/* Main Interactive Stage Container */}
      <div
        className="relative w-full flex-1 min-h-0 bg-white rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm border border-stone-200/80 my-1.5 sm:my-2.5 touch-none group mx-auto flex items-center justify-center"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {/* Photorealistic 192 Local Frames (Instant Load from public/ring-360-frames/) */}
        <div className="w-full h-full flex items-center justify-center p-4 sm:p-6 cursor-grab active:cursor-grabbing relative">
          <div
            className="relative w-full h-full flex items-center justify-center transition-transform duration-75 ease-out"
            style={{
              transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
            }}
          >
            <img
              src={getCurrentFrameUrl()}
              alt={`Secret Garden Ring 360 - Frame ${normalizedFrame + 1} of 192`}
              className="max-w-full max-h-full object-contain pointer-events-none select-none transition-opacity duration-75"
              draggable={false}
            />
          </div>
        </div>

        {/* Top Header Controls Bar: Degree Badge (Left) & Actions (Right) */}
        <div className="absolute top-2.5 sm:top-4 inset-x-2.5 sm:inset-x-4 flex items-start justify-between gap-2 z-10 pointer-events-none">
          {/* Top-Left: Degree Badge & Frame Counter */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-sm border border-stone-200 text-stone-800 text-[11px] sm:text-xs font-medium shrink-0">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
              <span>{currentDegrees}° View</span>
              <span className="hidden sm:inline text-stone-300">|</span>
              <span className="hidden sm:inline font-mono text-stone-600">
                {`Frame ${normalizedFrame + 1} of ${totalFrames}`}
              </span>
            </div>

            {zoom > 1 && (
              <div className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-full bg-stone-900/80 backdrop-blur-md text-white text-[10px] sm:text-xs font-medium shrink-0">
                {zoom.toFixed(1)}x
              </div>
            )}
          </div>

          {/* Top-Right: Actions & Zoom Controls */}
          <div className="flex flex-col items-end gap-1.5 sm:gap-2 pointer-events-auto">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {onOpenVirtualTryOn && (
                <button
                  onClick={onOpenVirtualTryOn}
                  className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white shadow-md text-[11px] sm:text-xs font-semibold group/vbtn cursor-pointer transition active:scale-95 shrink-0"
                  title="Virtual Try-On: Test on hand"
                >
                  <span className="text-xs sm:text-sm">🖐️</span>
                  <span><span className="hidden sm:inline">Virtual </span>Try-On</span>
                </button>
              )}
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center bg-white/90 backdrop-blur-md rounded-xl p-0.5 sm:p-1 shadow-sm border border-stone-200">
              <button
                onClick={() => handleZoomChange(zoom - 0.5)}
                disabled={zoom <= 1}
                className="p-1 sm:p-1.5 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-stone-100 disabled:opacity-40 transition cursor-pointer"
                title="Zoom Out"
              >
                <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                </svg>
              </button>
              <span className="text-[10px] sm:text-[11px] font-mono px-1 sm:px-1.5 text-stone-600 min-w-6 sm:min-w-7 text-center">
                {zoom.toFixed(0)}x
              </span>
              <button
                onClick={() => handleZoomChange(zoom + 0.5)}
                disabled={zoom >= 4}
                className="p-1 sm:p-1.5 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-stone-100 disabled:opacity-40 transition cursor-pointer"
                title="Zoom In"
              >
                <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  <line x1="11" y1="8" x2="11" y2="14" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Center Prompt Banner: "Interactive Video – Drag to Rotate" */}
        <div className="absolute bottom-3 sm:bottom-4 inset-x-2 flex flex-col items-center justify-center pointer-events-none transition-opacity duration-300">
            <div className="flex items-center gap-2 px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full bg-white/95 backdrop-blur-md shadow-md border border-stone-200/90 text-stone-700 text-[11px] sm:text-xs tracking-wide whitespace-nowrap">
              <svg
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600 animate-drag-pulse shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" />
                <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" />
                <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8" />
                <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
              </svg>
              <span className="font-medium text-stone-800">
                Interactive Video &ndash; Drag to Rotate
              </span>
              <span className="hidden sm:inline text-stone-300">|</span>
              <span className="hidden sm:inline text-[11px] text-stone-500 font-mono">
                192 Local 4K Frames
              </span>
            </div>
          </div>
      </div>
    </div>
  );
}
