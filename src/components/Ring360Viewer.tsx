"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  MetalType,
  DiamondShape,
  METAL_PALETTES,
} from "./Ring360CanvasRenderer";

interface Ring360ViewerProps {
  initialMetal?: MetalType;
  initialShape?: DiamondShape;
  referenceImageUrl?: string;
  className?: string;
  onOpenVirtualTryOn?: () => void;
}

export type ViewerMode =
  | "local-192-frames" // 192 local downloaded photorealistic frames of Brilliant Earth Secret Garden Ring
  | "upload-custom"; // User uploaded single photo or multi-frame sequence

export default function Ring360Viewer({
  initialMetal = "yellow-gold",
  initialShape = "pear",
  referenceImageUrl = "/ring-reference.jpg",
  className = "",
  onOpenVirtualTryOn,
}: Ring360ViewerProps) {
  // Active mode - default to local 192 downloaded photorealistic frames!
  const [activeMode, setActiveMode] = useState<ViewerMode>("local-192-frames");

  // Style configurations
  const [metal, setMetal] = useState<MetalType>(initialMetal);
  const [shape, setShape] = useState<DiamondShape>(initialShape);
  const [carat, setCarat] = useState<number>(2.0);

  // Rotation state: 192 frames for Brilliant Earth, or dynamic for user sequence
  const totalFrames = activeMode === "local-192-frames" ? 192 : 72;
  const [currentFrame, setCurrentFrame] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playSpeed, setPlaySpeed] = useState<number>(1); // 1x, 2x

  // Zoom and Pan state
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [interactionMode, setInteractionMode] = useState<"rotate" | "pan">("rotate");

  // Full Image Modal State
  const [isFullImageOpen, setIsFullImageOpen] = useState<boolean>(false);

  // In-memory image cache for instant 60fps local frame rendering
  const [imagesPreloaded, setImagesPreloaded] = useState<boolean>(false);

  // Custom User Uploaded Images
  const [userSequenceFrames, setUserSequenceFrames] = useState<string[]>([]);
  const [userSequenceName, setUserSequenceName] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Drag interaction tracking
  const isDraggingRef = useRef<boolean>(false);
  const lastXRef = useRef<number>(0);
  const lastYRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);

  // Check upload state
  const isSingleUpload = activeMode === "upload-custom" && userSequenceFrames.length === 1;
  const isMultiUpload = activeMode === "upload-custom" && userSequenceFrames.length > 1;

  const effectiveTotal = isMultiUpload ? userSequenceFrames.length : totalFrames;

  const intCurrentFrame = Math.round(currentFrame);
  const normalizedFrame = ((intCurrentFrame % effectiveTotal) + effectiveTotal) % effectiveTotal;
  const currentDegrees = Math.round((normalizedFrame / effectiveTotal) * 360) % 360;

  // Single photo 3D rotation angles
  const rotY = ((currentDegrees - 90) % 360) * 0.9;
  const rotX = Math.sin((currentDegrees * Math.PI) / 180) * 6;
  const rotZ = Math.sin((currentDegrees * Math.PI) / 180) * 3;
  const lightGleam = (Math.sin((currentDegrees * Math.PI) / 90) + 1) / 2;

  // Local 192-Frame Path Generator (Saved in public/ring-360-frames/)
  const getLocal192FrameUrl = (frameIdx: number) => {
    const normalized = (((Math.round(frameIdx) % 192) + 192) % 192) + 1;
    const padded = String(normalized).padStart(3, "0");
    return `/ring-360-frames/frame-${padded}.jpg`;
  };

  // Preload all 192 local frames into browser cache for instant 60fps scrubbing
  useEffect(() => {
    if (activeMode !== "local-192-frames") return;

    // Preload milestone keyframes first
    const milestoneSteps = [1, 24, 48, 72, 96, 120, 144, 168, 192];
    milestoneSteps.forEach((f) => {
      const img = new window.Image();
      img.src = getLocal192FrameUrl(f);
    });

    // Then preload the remaining frames in background
    const timer = setTimeout(() => {
      for (let i = 1; i <= 192; i++) {
        const img = new window.Image();
        img.src = getLocal192FrameUrl(i);
      }
      setImagesPreloaded(true);
    }, 200);

    return () => clearTimeout(timer);
  }, [activeMode]);



  // Auto-play rotation animation loop
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setCurrentFrame((prev) => (prev + 1) % effectiveTotal);
    }, 35 / playSpeed);

    return () => clearInterval(interval);
  }, [isPlaying, playSpeed, effectiveTotal]);

  // Inertia glide when drag is released
  const applyInertia = useCallback(() => {
    if (Math.abs(velocityRef.current) < 0.05) {
      velocityRef.current = 0;
      return;
    }

    setCurrentFrame((prev) => {
      const next = prev + velocityRef.current;
      return ((next % effectiveTotal) + effectiveTotal) % effectiveTotal;
    });

    velocityRef.current *= 0.92;
    animFrameRef.current = requestAnimationFrame(applyInertia);
  }, [effectiveTotal]);

  // Pointer Drag Handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;
    velocityRef.current = 0;
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (isPlaying) setIsPlaying(false);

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
      const sensitivity = activeMode === "local-192-frames" ? 0.75 : 0.45;
      const frameDelta = -deltaX * sensitivity;
      velocityRef.current = frameDelta * 0.45;

      setCurrentFrame((prev) => {
        const next = prev + frameDelta;
        return ((next % effectiveTotal) + effectiveTotal) % effectiveTotal;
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
        setCurrentFrame((prev) => (prev - 1 + effectiveTotal) % effectiveTotal);
      } else if (e.key === "ArrowRight") {
        setCurrentFrame((prev) => (prev + 1) % effectiveTotal);
      } else if (e.key === " " && !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === "Escape" && isFullImageOpen) {
        setIsFullImageOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [effectiveTotal, isFullImageOpen]);

  // Handle uploading user's own photos
  const handleSequenceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileList = Array.from(files).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true })
    );

    const urls = fileList.map((file) => URL.createObjectURL(file));
    setUserSequenceFrames(urls);
    setUserSequenceName(fileList.length === 1 ? fileList[0].name : `${fileList.length} Frames 360°`);
    setActiveMode("upload-custom");
    setCurrentFrame(18);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Jump to quick angle
  const jumpToAngle = (degrees: number) => {
    const targetFrame = Math.round((degrees / 360) * effectiveTotal) % effectiveTotal;
    setCurrentFrame(targetFrame);
  };

  // Active Image URL for Current Frame
  const getCurrentFrameUrl = () => {
    if (activeMode === "local-192-frames") {
      return getLocal192FrameUrl(normalizedFrame + 1);
    }
    if (activeMode === "upload-custom" && userSequenceFrames.length > 0) {
      if (isSingleUpload) return userSequenceFrames[0];
      return userSequenceFrames[normalizedFrame % userSequenceFrames.length];
    }
    return referenceImageUrl;
  };

  return (
    <div className={`flex flex-col w-full h-full select-none justify-between overflow-hidden ${className}`}>
      {/* Top Mode Bar */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-stone-200 shrink-0 text-xs">
        <div className="flex items-center flex-wrap gap-1.5 p-1 bg-stone-100 rounded-xl text-xs font-medium">
          {/* TAB 1: Real Local Downloaded 192-Frame 360 Spin */}
          <button
            onClick={() => {
              setActiveMode("local-192-frames");
              setCurrentFrame(1);
            }}
            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              activeMode === "local-192-frames"
                ? "bg-amber-600 text-white shadow-sm font-semibold"
                : "text-stone-700 hover:text-stone-900 hover:bg-white/70"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
            <span>Secret Garden 360° (192 Local Frames)</span>
          </button>

          {/* TAB 2: Uploaded Image(s) */}
          <button
            onClick={() => {
              if (userSequenceFrames.length === 0) {
                fileInputRef.current?.click();
              } else {
                setActiveMode("upload-custom");
              }
            }}
            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              activeMode === "upload-custom"
                ? "bg-stone-900 text-white shadow-sm font-semibold"
                : "text-stone-700 hover:text-stone-900 hover:bg-white/70"
            }`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span>
              {userSequenceFrames.length > 0 ? `Uploaded (${userSequenceName.slice(0, 14)})` : "+ Upload Image / Frames"}
            </span>
          </button>



          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={handleSequenceUpload}
          />
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          {activeMode === "upload-custom" && userSequenceFrames.length > 0 && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center gap-1 cursor-pointer"
              title="Upload another image or multi-frame sequence"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>Replace / Add Angles</span>
            </button>
          )}

  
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
        {/* MODE 1: Photorealistic 192 Local Frames (Instant Load from public/ring-360-frames/) */}
        {activeMode === "local-192-frames" && (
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
        )}

        {/* MODE 2: Uploaded Custom Photo (Single 3D Turntable OR Multi-Frame 360 Sequence) */}
        {activeMode === "upload-custom" && (
          <div className="w-full h-full flex items-center justify-center p-6 cursor-grab active:cursor-grabbing relative overflow-hidden">
            {userSequenceFrames.length === 0 ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-stone-300 rounded-3xl hover:border-amber-500 hover:bg-amber-50/40 transition cursor-pointer text-center max-w-sm"
              >
                <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mb-3">
                  <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                </div>
                <h4 className="text-sm font-semibold text-stone-900">Upload Any Image / Ring Photo</h4>
                <p className="text-xs text-stone-500 mt-1">
                  Upload a single photo or multiple 360° frames. You can drag horizontally to rotate it smoothly!
                </p>
                <span className="mt-3 px-3 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-semibold">
                  Browse File(s)
                </span>
              </div>
            ) : isSingleUpload ? (
              /* SINGLE UPLOADED IMAGE: 3D Perspective Rotation with Dynamic Lighting & Shadow */
              <div
                className="relative w-full h-full flex items-center justify-center transition-transform duration-75 ease-out"
                style={{
                  perspective: "1200px",
                  transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
                }}
              >
                <div
                  className="relative w-full h-full flex items-center justify-center"
                  style={{
                    transform: `rotateY(${rotY}deg) rotateX(${rotX}deg) rotateZ(${rotZ}deg)`,
                    transformStyle: "preserve-3d",
                  }}
                >
                  {/* Dynamic Studio Shadow */}
                  <div
                    className="absolute -bottom-6 w-3/4 h-8 rounded-full pointer-events-none transition-all duration-75"
                    style={{
                      background: "radial-gradient(ellipse at center, rgba(30, 20, 10, 0.45) 0%, rgba(50, 40, 30, 0.15) 50%, rgba(255, 255, 255, 0) 75%)",
                      transform: `scaleX(${Math.max(0.3, Math.abs(Math.cos((currentDegrees * Math.PI) / 180)))}) translateY(${
                        Math.sin((currentDegrees * Math.PI) / 180) * 8
                      }px)`,
                      filter: "blur(5px)",
                    }}
                  />

                  {/* Uploaded Image */}
                  <div className="relative w-full h-full flex items-center justify-center">
                    <img
                      src={userSequenceFrames[0]}
                      alt="Uploaded Ring - 360 Turntable"
                      className="max-w-full max-h-full object-contain filter drop-shadow-2xl pointer-events-none select-none rounded-2xl"
                      draggable={false}
                    />

                    {/* Dynamic Glint Reflection */}
                    <div
                      className="absolute inset-0 pointer-events-none rounded-2xl"
                      style={{
                        background: `linear-gradient(${105 + (currentDegrees % 180)}deg, rgba(255,255,255,0) 30%, rgba(255,255,255,${
                          0.22 + lightGleam * 0.18
                        }) 50%, rgba(255,255,255,0) 70%)`,
                        mixBlendMode: "overlay",
                      }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* MULTI-FRAME SEQUENCE: Frame-by-frame 360 scrubbing */
              <div
                className="relative w-full h-full flex items-center justify-center"
                style={{
                  transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
                }}
              >
                <img
                  src={getCurrentFrameUrl()}
                  alt="Custom 360 Sequence Frame"
                  className="max-w-full max-h-full object-contain filter drop-shadow-2xl pointer-events-none select-none"
                  draggable={false}
                />
              </div>
            )}
          </div>
        )}



        {/* Top Header Controls Bar: Degree Badge (Left) & Actions (Right) */}
        <div className="absolute top-2.5 sm:top-4 inset-x-2.5 sm:inset-x-4 flex items-start justify-between gap-2 z-10 pointer-events-none">
          {/* Top-Left: Degree Badge & Frame Counter */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-sm border border-stone-200 text-stone-800 text-[11px] sm:text-xs font-medium shrink-0">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
              <span>{currentDegrees}° View</span>
              <span className="hidden sm:inline text-stone-300">|</span>
              <span className="hidden sm:inline font-mono text-stone-600">
                {isSingleUpload ? "3D Turntable Spin" : `Frame ${normalizedFrame + 1} of ${effectiveTotal}`}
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

              <button
                onClick={() => setIsFullImageOpen(true)}
                className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white/95 backdrop-blur-md hover:bg-stone-900 hover:text-white transition-all text-stone-800 shadow-sm border border-stone-200 text-[11px] sm:text-xs font-semibold group/btn cursor-pointer shrink-0"
                title="Expand to Full Image View (Rotate & Zoom in Full Screen)"
              >
                <svg
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform group-hover/btn:scale-110 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M15 3h6v6" />
                  <path d="M9 21H3v-6" />
                  <path d="M21 3l-7 7" />
                  <path d="M3 21l7-7" />
                </svg>
                <span className="hidden sm:inline">See Full Image</span>
                <span className="sm:hidden">Full</span>
              </button>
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
                {activeMode === "local-192-frames"
                  ? "192 Local 4K Frames"
                  : isSingleUpload
                  ? "3D Turntable"
                  : "360° Sequence"}
              </span>
            </div>
          </div>
      </div>

      {/* Helper Note for Single Uploaded Photo */}
      {isSingleUpload && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-amber-700">&#9432;</span>
            <span>
              <strong>Single Photo Loaded:</strong> Dragging rotates this photo in 3D perspective. For true 360° showing the real back of this ring (like Brilliant Earth), upload a sequence of multiple angle photos!
            </span>
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 bg-amber-700 hover:bg-amber-800 text-white font-medium rounded-lg shrink-0 cursor-pointer text-[11px]"
          >
            + Add Angles
          </button>
        </div>
      )}

      {/* Control Bar: Timeline Scrubber, Play/Pause, Preset Angles */}
      <div className="flex flex-col gap-2 p-2.5 sm:p-3.5 bg-white rounded-2xl border border-stone-200 shadow-xs shrink-0 w-full mx-auto">
          {/* Timeline Slider / Degree Scrubber */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className={`p-2.5 rounded-xl transition flex items-center justify-center shadow-sm cursor-pointer ${
                isPlaying
                  ? "bg-amber-600 text-white hover:bg-amber-700"
                  : "bg-stone-900 text-white hover:bg-stone-800"
              }`}
              title={isPlaying ? "Pause 360 Spin" : "Auto-Rotate 360"}
            >
              {isPlaying ? (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
              )}
            </button>

            {/* Interactive 360 Degree Range Slider */}
            <div className="flex-1 flex flex-col gap-1">
              <div className="flex justify-between text-[11px] text-stone-500 font-medium">
                <span>0° (Hero Front)</span>
                <span>90° (Floral Profile)</span>
                <span>180° (Back Band)</span>
                <span>270° (Side Vine)</span>
                <span>360°</span>
              </div>
              <input
                type="range"
                min={0}
                max={effectiveTotal - 1}
                value={normalizedFrame}
                onChange={(e) => setCurrentFrame(Number(e.target.value))}
                className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
              />
            </div>

            {/* Speed Toggle */}
            <button
              onClick={() => setPlaySpeed((s) => (s === 1 ? 2 : s === 2 ? 0.5 : 1))}
              className="px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-mono font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
              title="Rotation Speed"
            >
              {playSpeed}x
            </button>
          </div>

          {/* Quick Angle Jump Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <span className="text-stone-400 text-[11px] font-medium mr-1">Angles:</span>
              {[
                { label: "Front (Hero)", deg: 0 },
                { label: "Quarter 45°", deg: 45 },
                { label: "Profile 90°", deg: 90 },
                { label: "Back 180°", deg: 180 },
                { label: "Detail 270°", deg: 270 },
              ].map((p) => (
                <button
                  key={p.deg}
                  onClick={() => jumpToAngle(p.deg)}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    Math.abs(currentDegrees - p.deg) < 10
                      ? "bg-amber-100 text-amber-900 font-semibold"
                      : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsFullImageOpen(true)}
                className="flex items-center gap-1 text-stone-700 hover:text-stone-900 font-medium px-2 py-1 rounded-lg hover:bg-stone-100 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 3h6v6" />
                  <path d="M9 21H3v-6" />
                  <path d="M21 3l-7 7" />
                  <path d="M3 21l7-7" />
                </svg>
                <span>Full View</span>
              </button>
            </div>
          </div>
        </div>

      {/* =========================================================================
          FULL IMAGE & FULLSCREEN MODAL (USER REQUIREMENT)
          "so user can see full image and also rotate this full image"
         ========================================================================= */}
      {isFullImageOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/95 backdrop-blur-2xl flex flex-col animate-in fade-in duration-200">
          {/* Modal Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-stone-800 text-stone-200">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-amber-400 animate-pulse" />
              <div>
                <h3 className="text-sm font-semibold text-white tracking-wide">
                  {isSingleUpload ? "Uploaded Ring Photo" : "Secret Garden Diamond Ring"} &ndash; 360° Full Image Inspection
                </h3>
                <p className="text-xs text-stone-400">
                  Drag anywhere on screen to rotate &bull; Use zoom controls or pinch to inspect macro diamond facets and floral vines
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Zoom Controls inside modal */}
              <div className="flex items-center bg-stone-900 rounded-xl p-1 border border-stone-700">
                <button
                  onClick={() => handleZoomChange(zoom - 0.5)}
                  disabled={zoom <= 1}
                  className="p-2 text-stone-300 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Zoom Out"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    <line x1="8" y1="11" x2="14" y2="11" />
                  </svg>
                </button>
                <span className="text-xs font-mono px-2 text-amber-400 min-w-8 text-center">
                  {zoom.toFixed(1)}x
                </span>
                <button
                  onClick={() => handleZoomChange(zoom + 0.5)}
                  disabled={zoom >= 4}
                  className="p-2 text-stone-300 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Zoom In"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    <line x1="11" y1="8" x2="11" y2="14" />
                    <line x1="8" y1="11" x2="14" y2="11" />
                  </svg>
                </button>
                {zoom > 1 && (
                  <button
                    onClick={() => handleZoomChange(1)}
                    className="text-[11px] px-2 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded ml-1 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              {/* Close Modal Button */}
              <button
                onClick={() => setIsFullImageOpen(false)}
                className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition cursor-pointer"
                title="Close Full Image (Esc)"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          {/* Modal Main Fullscreen Stage (Drag to rotate enabled!) */}
          <div
            className="flex-1 relative overflow-hidden flex items-center justify-center p-6 cursor-grab active:cursor-grabbing touch-none select-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {isSingleUpload ? (
              /* Single photo 3D perspective rotation inside fullscreen modal */
              <div
                className="relative w-full h-full max-w-4xl max-h-[85vh] transition-transform duration-75 flex items-center justify-center"
                style={{
                  perspective: "1400px",
                  transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
                }}
              >
                <div
                  className="relative w-full h-full max-w-[650px] max-h-[650px] flex items-center justify-center"
                  style={{
                    transform: `rotateY(${rotY}deg) rotateX(${rotX}deg) rotateZ(${rotZ}deg)`,
                    transformStyle: "preserve-3d",
                  }}
                >
                  <img
                    src={userSequenceFrames[0]}
                    alt="Uploaded Ring Full View"
                    className="max-w-full max-h-full object-contain filter drop-shadow-[0_25px_60px_rgba(0,0,0,0.85)] pointer-events-none select-none rounded-3xl"
                    draggable={false}
                  />
                  <div
                    className="absolute inset-0 pointer-events-none rounded-3xl"
                    style={{
                      background: `linear-gradient(${105 + (currentDegrees % 180)}deg, rgba(255,255,255,0) 30%, rgba(255,255,255,${
                        0.22 + lightGleam * 0.18
                      }) 50%, rgba(255,255,255,0) 70%)`,
                      mixBlendMode: "overlay",
                    }}
                  />
                </div>
              </div>
            ) : (
              /* Multi-frame sequence in fullscreen modal (Local 192 or Custom Sequence) */
              <div
                className="relative w-full h-full max-w-4xl max-h-[85vh] transition-transform duration-75 flex items-center justify-center"
                style={{
                  transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
                }}
              >
                <img
                  src={getCurrentFrameUrl()}
                  alt="Secret Garden Ring Full Image 360 View"
                  className="max-w-full max-h-full object-contain filter drop-shadow-[0_25px_60px_rgba(0,0,0,0.85)] pointer-events-none select-none"
                  draggable={false}
                />
              </div>
            )}

            {/* In-Modal Floating Drag Prompt */}
            <div className="absolute bottom-8 flex items-center gap-3 px-6 py-2.5 rounded-full bg-stone-900/90 backdrop-blur-md border border-stone-700/80 text-stone-200 text-xs shadow-2xl pointer-events-none">
              <svg className="w-4 h-4 text-amber-400 animate-drag-pulse" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" />
                <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" />
                <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8" />
                <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
              </svg>
              <span className="font-medium text-white">Drag anywhere on screen to rotate 360°</span>
              <span className="text-stone-500">&bull;</span>
              <span className="font-mono text-amber-400">{currentDegrees}°</span>
              {!isSingleUpload && (
                <>
                  <span className="text-stone-500">&bull;</span>
                  <span className="font-mono text-stone-400">
                    Frame {normalizedFrame + 1}/{effectiveTotal}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Modal Bottom Controls */}
          <div className="px-6 py-3 border-t border-stone-800 bg-stone-900/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {isPlaying ? "Pause Rotation" : "Auto-Spin 360°"}
              </button>
              <span className="text-xs text-stone-400 ml-2 hidden sm:inline">
                Press Space to play/pause &bull; Left/Right arrow keys to rotate
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {[0, 45, 90, 180, 270].map((deg) => (
                <button
                  key={deg}
                  onClick={() => jumpToAngle(deg)}
                  className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs cursor-pointer"
                >
                  {deg}°
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
