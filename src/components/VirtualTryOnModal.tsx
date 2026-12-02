"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import { SAMPLE_HAND_MODELS, HandModel } from "@/utils/handModels";
import { MetalType, DiamondShape, METAL_PALETTES } from "./Ring360CanvasRenderer";

interface VirtualTryOnModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMetal?: MetalType;
  initialShape?: DiamondShape;
  initialCarat?: number;
  onAddToCart?: (config: { metal: MetalType; shape: DiamondShape; carat: number }) => void;
}

const SHAPE_OPTIONS: { id: DiamondShape; label: string; icon: string }[] = [
  { id: "pear", label: "Pear", icon: "💧" },
  { id: "round", label: "Round", icon: "⚪" },
  { id: "oval", label: "Oval", icon: "🥚" },
  { id: "emerald", label: "Emerald", icon: "🟩" },
];

const METAL_OPTIONS: { id: MetalType; label: string; swatch: string }[] = [
  { id: "yellow-gold", label: "14K Yellow Gold", swatch: "#D4AF37" },
  { id: "white-gold", label: "18K White Gold", swatch: "#E5E7EB" },
  { id: "rose-gold", label: "14K Rose Gold", swatch: "#C98A7D" },
];

export default function VirtualTryOnModal({
  isOpen,
  onClose,
  initialMetal = "yellow-gold",
  initialShape = "pear",
  initialCarat = 2.0,
  onAddToCart,
}: VirtualTryOnModalProps) {
  // Step: "tryon" (interactive on-hand stage) or "capture" (retake / upload hand)
  const [activeStep, setActiveStep] = useState<"tryon" | "capture">("tryon");

  // Hand state
  const [selectedModel, setSelectedModel] = useState<HandModel>(SAMPLE_HAND_MODELS[0]);
  const [uploadedHandUrl, setUploadedHandUrl] = useState<string | null>(null);
  const [handFlipped, setHandFlipped] = useState<boolean>(false);

  // Camera state
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraCountdown, setCameraCountdown] = useState<number | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Ring positioning on hand (% based relative to rendered hand image box)
  const DEFAULT_RING_POS = { x: 56.2, y: 36.2 };
  const [ringPos, setRingPos] = useState<{ x: number; y: number }>(DEFAULT_RING_POS);
  const [ringRotation, setRingRotation] = useState<number>(0);

  // Hand stage & natural image sizing for exact responsive ring alignment
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [handNaturalSize, setHandNaturalSize] = useState<{ width: number; height: number }>({
    width: 393,
    height: 424,
  });

  // Ring configuration
  const [metal, setMetal] = useState<MetalType>(initialMetal);
  const [shape, setShape] = useState<DiamondShape>(initialShape);
  const [carat, setCarat] = useState<number>(initialCarat); // 0.5 to 3.0

  // Dropdown open states
  const [isShapeDropdownOpen, setIsShapeDropdownOpen] = useState<boolean>(false);
  const [isMetalDropdownOpen, setIsMetalDropdownOpen] = useState<boolean>(false);

  // Toast / feedback
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // DOM Refs
  const stageRef = useRef<HTMLDivElement | null>(null);
  const handBoxRef = useRef<HTMLDivElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Drag interaction
  const isDraggingRef = useRef<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const ringStartPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Two-finger pinch & rotate references
  const initialTouchDistRef = useRef<number | null>(null);
  const initialTouchAngleRef = useRef<number | null>(null);
  const initialCaratRef = useRef<number>(2.0);
  const initialRotRef = useRef<number>(0);

  // Synchronize props on open
  useEffect(() => {
    if (isOpen) {
      setMetal(initialMetal);
      setShape(initialShape);
      setCarat(initialCarat);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      stopCamera();
    }
    return () => {
      document.body.style.overflow = "";
      stopCamera();
    };
  }, [isOpen, initialMetal, initialShape, initialCarat]);

  // Measure hand stage for aspect-exact hand & ring layout across mobile and desktop
  useEffect(() => {
    if (!isOpen || activeStep !== "tryon") return;
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isOpen, activeStep]);

  // Hand file processing
  const processHandFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setCameraError("Please select a valid image file");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === "string") {
        setUploadedHandUrl(event.target.result);
        setRingPos({ x: 50, y: 45 });
        setRingRotation(0);
        setActiveStep("tryon");
        setFeedbackMsg("Hand photo loaded! Drag the ring onto your finger.");
        setTimeout(() => setFeedbackMsg(null), 3000);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processHandFile(file);
    }
    e.target.value = "";
  };

  // Camera Management
  const startCamera = async () => {
    setCameraError(null);
    setIsCameraActive(true);
    try {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 1280 } },
      });
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err: unknown) {
      console.error("Camera access error:", err);
      setCameraError("Camera permission denied. You can upload an image from your gallery.");
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setIsCameraActive(false);
    setCameraCountdown(null);
  };

  const snapPhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 800;
    canvas.height = video.videoHeight || 1000;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const photoUrl = canvas.toDataURL("image/jpeg", 0.92);
    stopCamera();
    setUploadedHandUrl(photoUrl);
    setRingPos({ x: 50, y: 45 });
    setRingRotation(0);
    setActiveStep("tryon");
  };

  // Drag & Touch gestures
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    ringStartPosRef.current = { ...ringPos };
  };

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      const targetEl = handBoxRef.current || stageRef.current;
      if (!isDraggingRef.current || !targetEl) return;
      const rect = targetEl.getBoundingClientRect();
      const rawDeltaX = ((e.clientX - dragStartRef.current.x) / rect.width) * 100;
      const deltaX = handFlipped ? -rawDeltaX : rawDeltaX;
      const deltaY = ((e.clientY - dragStartRef.current.y) / rect.height) * 100;

      setRingPos({
        x: Math.max(8, Math.min(92, ringStartPosRef.current.x + deltaX)),
        y: Math.max(8, Math.min(92, ringStartPosRef.current.y + deltaY)),
      });
    },
    [handFlipped]
  );

  const handleMouseUp = useCallback(() => {
    isDraggingRef.current = false;
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  // Touch handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (!stageRef.current) return;
    if (e.touches.length === 1) {
      isDraggingRef.current = true;
      const touch = e.touches[0];
      dragStartRef.current = { x: touch.clientX, y: touch.clientY };
      ringStartPosRef.current = { ...ringPos };
      initialTouchDistRef.current = null;
    } else if (e.touches.length === 2) {
      isDraggingRef.current = false;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      initialTouchDistRef.current = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      initialTouchAngleRef.current = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * (180 / Math.PI);
      initialCaratRef.current = carat;
      initialRotRef.current = ringRotation;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const targetEl = handBoxRef.current || stageRef.current;
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();

    if (e.touches.length === 1 && isDraggingRef.current) {
      const touch = e.touches[0];
      const rawDeltaX = ((touch.clientX - dragStartRef.current.x) / rect.width) * 100;
      const deltaX = handFlipped ? -rawDeltaX : rawDeltaX;
      const deltaY = ((touch.clientY - dragStartRef.current.y) / rect.height) * 100;
      setRingPos({
        x: Math.max(8, Math.min(92, ringStartPosRef.current.x + deltaX)),
        y: Math.max(8, Math.min(92, ringStartPosRef.current.y + deltaY)),
      });
    } else if (e.touches.length === 2 && initialTouchDistRef.current !== null) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const currentAngle = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * (180 / Math.PI);
      const scaleChange = currentDist / initialTouchDistRef.current;
      const angleChange = currentAngle - (initialTouchAngleRef.current || 0);
      setCarat(Math.max(0.5, Math.min(3.0, initialCaratRef.current * scaleChange)));
      setRingRotation((initialRotRef.current + angleChange) % 360);
    }
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
    initialTouchDistRef.current = null;
  };

  // High-Resolution Composite Photo Export
  const handleSaveAndShare = async () => {
    setIsSaving(true);
    try {
      const handImg = new window.Image();
      handImg.crossOrigin = "anonymous";
      const handSrc = uploadedHandUrl || selectedModel.imageUrl;
      await new Promise<void>((resolve, reject) => {
        handImg.onload = () => resolve();
        handImg.onerror = reject;
        handImg.src = handSrc;
      });

      const handRatio =
        handImg.naturalWidth && handImg.naturalHeight
          ? handImg.naturalWidth / handImg.naturalHeight
          : 393 / 424;
      const exportWidth = 1200;
      const handAreaHeight = Math.round(exportWidth / handRatio);
      const footerHeight = 120;

      const canvas = document.createElement("canvas");
      canvas.width = exportWidth;
      canvas.height = handAreaHeight + footerHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context failed");

      if (handFlipped) {
        ctx.save();
        ctx.translate(exportWidth, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(handImg, 0, 0, exportWidth, handAreaHeight);
        ctx.restore();
      } else {
        ctx.drawImage(handImg, 0, 0, exportWidth, handAreaHeight);
      }

      // Draw ring matching exact on-screen placement and carat scale
      const ringImg = new window.Image();
      ringImg.crossOrigin = "anonymous";
      const ringSrc = `/secret-garden-${shape}-${metal}.png`;
      await new Promise<void>((resolve, reject) => {
        ringImg.onload = () => {
          const xNorm = handFlipped ? 1 - ringPos.x / 100 : ringPos.x / 100;
          const targetX = xNorm * exportWidth;
          const targetY = (ringPos.y / 100) * handAreaHeight;
          const caratScale = 0.78 + ((carat - 0.5) / 2.5) * 0.42;
          const ringW = exportWidth * 0.098 * caratScale;
          const ringH = ringW * (240 / 420);

          ctx.save();
          ctx.translate(targetX, targetY);
          ctx.rotate((handFlipped ? -ringRotation : ringRotation) * (Math.PI / 180));

          // Realistic contact shadow
          ctx.save();
          ctx.filter = "blur(8px)";
          ctx.fillStyle = "rgba(45, 30, 20, 0.38)";
          ctx.beginPath();
          ctx.ellipse(0, ringH * 0.32, ringW * 0.4, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Draw the ring
          ctx.drawImage(ringImg, -ringW / 2, -ringH / 2, ringW, ringH);
          ctx.restore();
          resolve();
        };
        ringImg.onerror = reject;
        ringImg.src = ringSrc;
      });

      // Branding watermark
      ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
      ctx.fillRect(0, canvas.height - 120, canvas.width, 120);

      ctx.fillStyle = "#133b34";
      ctx.font = "bold 28px serif";
      ctx.fillText("SECRET GARDEN DIAMOND RING", 50, canvas.height - 65);

      ctx.font = "500 20px sans-serif";
      ctx.fillStyle = "#57534e";
      ctx.fillText(
        `${carat.toFixed(1)} Ct. ${shape.toUpperCase()} • ${METAL_OPTIONS.find((m) => m.id === metal)?.label}`,
        50,
        canvas.height - 30
      );

      const compositeDataUrl = canvas.toDataURL("image/jpeg", 0.92);

      if (navigator.share && navigator.canShare) {
        try {
          const blob = await (await fetch(compositeDataUrl)).blob();
          const file = new File([blob], "Secret-Garden-Ring-Try-On.jpg", { type: "image/jpeg" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: "My Secret Garden Ring Try-On",
              text: `Check out how this ${carat.toFixed(1)} Ct. Secret Garden ring looks on my hand!`,
            });
            setFeedbackMsg("Shared successfully!");
            setTimeout(() => setFeedbackMsg(null), 3000);
            setIsSaving(false);
            return;
          }
        } catch {}
      }

      const link = document.createElement("a");
      link.download = `Secret-Garden-Ring-${carat.toFixed(1)}ct-${metal}.jpg`;
      link.href = compositeDataUrl;
      link.click();
      setFeedbackMsg("Try-on photo saved to your device!");
      setTimeout(() => setFeedbackMsg(null), 3500);
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const currentHandSrc = uploadedHandUrl || selectedModel.imageUrl;
  const handRatio =
    handNaturalSize.width > 0 && handNaturalSize.height > 0
      ? handNaturalSize.width / handNaturalSize.height
      : 393 / 424;

  const hasStageMeasured = stageSize.width > 0 && stageSize.height > 0;
  const boxW = hasStageMeasured
    ? Math.min(stageSize.width, stageSize.height * handRatio)
    : 393;
  const boxH = hasStageMeasured ? boxW / handRatio : 424;

  const caratScaleFactor = 0.78 + ((carat - 0.5) / 2.5) * 0.42;
  const ringWidthPx = boxW * 0.098 * caratScaleFactor;
  const ringHeightPx = ringWidthPx * (240 / 420);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 md:p-6 select-none">
      
      {/* Globally Mounted File Inputs - Ready on any device */}
      <input
        id="be-camera-file-input"
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileUpload}
        className="hidden"
      />
      <input
        id="be-gallery-file-input"
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Main Container - Compact Fullscreen on Mobile, Balanced Two-Column Studio on Desktop */}
      <div className="relative w-full h-[100dvh] sm:h-[min(820px,calc(100dvh-2rem))] sm:max-w-[420px] md:max-w-[880px] lg:max-w-[920px] md:h-[min(640px,calc(100dvh-3rem))] bg-white sm:rounded-[32px] md:rounded-[28px] shadow-2xl flex flex-col overflow-hidden border border-stone-200">
        
        {/* Top Header Bar */}
        <div className="h-12 md:h-14 px-4 md:px-6 flex items-center justify-between z-30 shrink-0 bg-white/95 backdrop-blur-md border-b border-stone-100">
          {activeStep === "tryon" ? (
            <button
              onClick={() => setActiveStep("capture")}
              className="flex items-center gap-1 text-stone-800 hover:text-stone-950 text-xs font-semibold tracking-tight transition cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="m15 18-6-6 6-6" />
              </svg>
              <span>Retake Photo</span>
            </button>
          ) : (
            <span className="text-xs font-serif font-bold text-stone-800 tracking-wider">
              SELECT YOUR HAND
            </span>
          )}

          <span className="hidden md:inline-block text-[11px] font-medium uppercase tracking-[0.18em] text-stone-400">
            Virtual Try-On Studio
          </span>

          <div className="flex items-center gap-3">
            {/* Flip Hand Icon */}
            <button
              onClick={() => setHandFlipped(!handFlipped)}
              className="p-1.5 text-stone-600 hover:text-stone-900 transition rounded-full hover:bg-stone-100 cursor-pointer"
              title="Flip Hand"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 21h5v-5" />
              </svg>
            </button>

            {/* Close Button (✕) */}
            <button
              onClick={onClose}
              className="p-1.5 text-stone-600 hover:text-stone-950 transition rounded-full hover:bg-stone-100 cursor-pointer"
              title="Close"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Toast Feedback */}
        {feedbackMsg && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 bg-[#133b34] text-white text-[11px] font-semibold px-4 py-2 rounded-full shadow-lg animate-bounce">
            {feedbackMsg}
          </div>
        )}

        {/* STEP 1: CAPTURE / RETAKE PHOTO VIEW */}
        {activeStep === "capture" ? (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-between max-w-md w-full mx-auto">
            <div className="text-center w-full mt-4">
              <h3 className="font-serif text-2xl text-stone-900 font-normal">
                Try on Your Hand
              </h3>
              <p className="text-xs text-stone-500 mt-2 max-w-xs mx-auto leading-relaxed">
                Snap a photo with your camera, upload from your photo library, or use the model hand.
              </p>
            </div>

            {/* Viewfinder if Webcam is active */}
            {isCameraActive ? (
              <div className="w-full aspect-[4/5] bg-black rounded-3xl overflow-hidden relative border-2 border-[#133b34] flex flex-col">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-6">
                  <button
                    onClick={snapPhoto}
                    className="w-14 h-14 rounded-full border-4 border-white bg-[#133b34] flex items-center justify-center shadow-lg active:scale-95 transition"
                  >
                    <div className="w-5 h-5 rounded-full bg-white" />
                  </button>
                  <button onClick={stopCamera} className="p-2.5 rounded-full bg-black/60 text-white text-xs">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full flex flex-col gap-3.5 my-auto">
                {/* Option 1: Mobile Camera Snap */}
                <label
                  htmlFor="be-camera-file-input"
                  onClick={(e) => {
                    if (!/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
                      e.preventDefault();
                      startCamera();
                    }
                  }}
                  className="w-full py-4 px-5 rounded-2xl bg-[#f7f5f2] hover:bg-[#eeebe6] border border-stone-200 flex items-center gap-3.5 transition cursor-pointer group shadow-2xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#133b34] text-white flex items-center justify-center text-lg">
                    📷
                  </div>
                  <div className="text-left flex-1">
                    <div className="text-xs font-bold text-stone-900">Take Photo with Camera</div>
                    <div className="text-[10px] text-stone-500">Hold your hand flat in good lighting</div>
                  </div>
                  <span className="text-stone-400 group-hover:text-stone-900">→</span>
                </label>

                {/* Option 2: Gallery Upload */}
                <label
                  htmlFor="be-gallery-file-input"
                  className="w-full py-4 px-5 rounded-2xl bg-[#f7f5f2] hover:bg-[#eeebe6] border border-stone-200 flex items-center gap-3.5 transition cursor-pointer group shadow-2xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-stone-900 text-white flex items-center justify-center text-lg">
                    🖼️
                  </div>
                  <div className="text-left flex-1">
                    <div className="text-xs font-bold text-stone-900">Upload Hand from Photos</div>
                    <div className="text-[10px] text-stone-500">Choose any picture from your photo library</div>
                  </div>
                  <span className="text-stone-400 group-hover:text-stone-900">→</span>
                </label>

                {/* Option 3: Model Hand Preset */}
                <button
                  onClick={() => {
                    setUploadedHandUrl(null);
                    setHandNaturalSize({ width: 393, height: 424 });
                    setRingPos(DEFAULT_RING_POS);
                    setRingRotation(0);
                    setActiveStep("tryon");
                  }}
                  className="w-full py-3.5 px-5 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 text-xs font-semibold transition cursor-pointer"
                >
                  Use Model Hand
                </button>
              </div>
            )}

            {cameraError && (
              <div className="p-3 rounded-xl bg-amber-50 text-amber-900 text-[11px] text-center w-full">
                {cameraError}
              </div>
            )}

            <div className="text-center pb-2">
              <button
                onClick={() => setActiveStep("tryon")}
                className="text-stone-500 hover:text-stone-800 text-xs underline font-medium"
              >
                Back to Ring Try-On
              </button>
            </div>
          </div>
        ) : (
          /* STEP 2: INTERACTIVE ON-HAND STAGE + RESPONSIVE CONTROLS */
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden relative">
            
            {/* Hand Stage (Touch & Drag Ring) */}
            <div
              ref={stageRef}
              onMouseDown={handleMouseDown}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              style={{
                background: uploadedHandUrl
                  ? "#f4f3ef"
                  : handFlipped
                  ? "linear-gradient(270deg, #cbccc7 0%, #d4d6d1 55%, #ddded9 100%)"
                  : "linear-gradient(90deg, #cbccc7 0%, #d4d6d1 55%, #ddded9 100%)",
              }}
              className={`flex-1 min-h-0 relative overflow-hidden flex justify-center select-none cursor-grab active:cursor-grabbing ${
                uploadedHandUrl ? "items-center" : "items-end"
              }`}
            >
              {/* Aspect-Locked Hand Wrapper so ring stays aligned on finger at every viewport size */}
              <div
                ref={handBoxRef}
                style={{
                  width: hasStageMeasured ? `${boxW}px` : "100%",
                  height: hasStageMeasured ? `${boxH}px` : "100%",
                  WebkitMaskImage: uploadedHandUrl
                    ? undefined
                    : "linear-gradient(to bottom, transparent 0%, black 1.5%, black 100%)",
                  maskImage: uploadedHandUrl
                    ? undefined
                    : "linear-gradient(to bottom, transparent 0%, black 1.5%, black 100%)",
                }}
                className={`relative shrink-0 transition-transform duration-300 ${
                  handFlipped ? "scale-x-[-1]" : ""
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentHandSrc}
                  alt="Hand Model"
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                      setHandNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
                    }
                  }}
                  className="w-full h-full object-contain pointer-events-none select-none"
                  draggable={false}
                />

                {/* Draggable Secret Garden Ring Overlay */}
                <div
                  className="absolute cursor-grab active:cursor-grabbing pointer-events-auto"
                  style={{
                    left: `${ringPos.x}%`,
                    top: `${ringPos.y}%`,
                    transform: `translate(-50%, -50%) rotate(${ringRotation}deg)`,
                    transformOrigin: "center center",
                  }}
                >
                  {/* Subtle realistic contact shadow under the ring */}
                  <div
                    className="absolute rounded-full pointer-events-none"
                    style={{
                      width: `${Math.max(24, ringWidthPx * 0.85)}px`,
                      height: `${Math.max(8, ringHeightPx * 0.34)}px`,
                      left: "50%",
                      top: "68%",
                      transform: "translate(-50%, -50%)",
                      background:
                        "radial-gradient(ellipse at center, rgba(30, 20, 10, 0.42) 0%, rgba(30, 20, 10, 0.14) 55%, transparent 75%)",
                      filter: "blur(3px)",
                    }}
                  />

                  {/* Photorealistic Secret Garden Ring Cutout */}
                  <div
                    className="relative flex items-center justify-center"
                    style={{
                      width: `${ringWidthPx}px`,
                      height: `${ringHeightPx}px`,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/secret-garden-${shape}-${metal}.png`}
                      alt="Secret Garden Diamond Ring"
                      className="w-full h-full object-contain drop-shadow-sm select-none pointer-events-none"
                      draggable={false}
                    />

                    {/* Diamond Light Specular Glint */}
                    <div className="absolute top-0.5 left-1/2 -translate-x-1/2 w-3 h-3 pointer-events-none flex items-center justify-center">
                      <span className="w-1 h-1 rounded-full bg-white/95 shadow-[0_0_6px_2px_rgba(255,255,255,0.85)] animate-pulse" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Subtle Desktop Drag Hint */}
              <div className="hidden md:flex items-center gap-1.5 absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-white/80 backdrop-blur-sm text-[10px] font-medium text-stone-600 pointer-events-none shadow-xs">
                <span>Drag ring on hand to position</span>
              </div>
            </div>

            {/* CONTROL PANEL (Bottom Sheet on Mobile, Dedicated Side Panel on Desktop) */}
            <div className="bg-white px-5 pt-3.5 pb-5 border-t border-stone-200/80 shadow-[0_-10px_30px_rgba(0,0,0,0.06)] shrink-0 z-30 flex flex-col gap-3 md:w-[340px] lg:w-[360px] md:border-t-0 md:border-l md:border-stone-100 md:shadow-none md:p-6 md:justify-between md:overflow-y-auto">
              
              <div className="flex flex-col gap-3 md:gap-5">
                {/* Row 1: Product Name & Shop CTA */}
                <div className="flex items-center justify-between gap-3">
                  <div className="text-left leading-tight">
                    <h3 className="font-serif text-sm md:text-lg font-semibold text-stone-900 tracking-tight">
                      Secret Garden
                    </h3>
                    <p className="hidden md:block text-[11px] text-stone-500 mt-1">
                      {carat.toFixed(1)} Ct. {SHAPE_OPTIONS.find((s) => s.id === shape)?.label} &bull;{" "}
                      {METAL_OPTIONS.find((m) => m.id === metal)?.label}
                    </p>
                  </div>
                  {/* <button
                    onClick={() => {
                      if (onAddToCart) onAddToCart({ metal, shape, carat });
                      onClose();
                    }}
                    style={{ backgroundColor: "#133b34" }}
                    className="px-5 py-1.5 md:py-2 rounded-full text-white text-xs font-semibold tracking-wide shadow-xs active:scale-95 transition cursor-pointer hover:opacity-90 shrink-0"
                  >
                    Shop
                  </button> */}
                </div>

                {/* Row 2: Carat Slider (1/2 Ct. to 3 Ct.) */}
                <div className="flex flex-col gap-1 md:gap-2 md:pt-1">
                  <div className="hidden md:flex items-center justify-between text-xs font-semibold text-stone-700">
                    <span>Diamond Carat</span>
                    <span className="font-mono text-[#133b34]">{carat.toFixed(1)} Ct.</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-medium text-stone-500 pt-2 md:pt-1">
                    <span>1/2 Ct.</span>
                    <div className="flex-1 mx-3 flex items-center relative">
                      <input
                        type="range"
                        min="0.5"
                        max="3.0"
                        step="0.1"
                        value={carat}
                        onChange={(e) => setCarat(parseFloat(e.target.value))}
                        className="w-full accent-[#133b34] cursor-pointer h-1.5 bg-stone-200 rounded-lg appearance-none"
                      />
                      {/* Live Carat Pill Indicator */}
                      <div
                        className="md:hidden absolute -top-4 pointer-events-none -translate-x-1/2 px-1.5 py-0.5 rounded-full text-white text-[9px] font-bold"
                        style={{
                          backgroundColor: "#133b34",
                          left: `${((carat - 0.5) / 2.5) * 100}%`,
                        }}
                      >
                        {carat.toFixed(1)}
                      </div>
                    </div>
                    <span>3 Ct.</span>
                  </div>
                </div>

                {/* Row 3: Selectors (Side-by-side on Mobile, Stacked Labeled Selectors on Desktop) */}
                <div className="grid grid-cols-2 md:grid-cols-1 gap-2 md:gap-3 relative">
                  
                  {/* Diamond Shape Selector */}
                  <div className="relative">
                    <span className="hidden md:block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                      Diamond Shape
                    </span>
                    <button
                      onClick={() => {
                        setIsShapeDropdownOpen(!isShapeDropdownOpen);
                        setIsMetalDropdownOpen(false);
                      }}
                      className="w-full py-2.5 px-3 rounded-xl border border-stone-200 bg-white hover:border-stone-400 text-stone-800 text-xs font-semibold flex items-center justify-between transition cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 capitalize truncate">
                        <span>{SHAPE_OPTIONS.find((s) => s.id === shape)?.icon}</span>
                        <span>{SHAPE_OPTIONS.find((s) => s.id === shape)?.label}</span>
                      </span>
                      <svg className="w-3.5 h-3.5 text-stone-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </button>

                    {/* Shape Dropdown Menu */}
                    {isShapeDropdownOpen && (
                      <div className="absolute bottom-full mb-1 md:bottom-auto md:top-full md:mt-1.5 left-0 right-0 bg-white border border-stone-200 rounded-2xl shadow-xl p-1.5 z-50 flex flex-col gap-1">
                        {SHAPE_OPTIONS.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => {
                              setShape(s.id);
                              setIsShapeDropdownOpen(false);
                            }}
                            className={`w-full py-2 px-3 rounded-xl text-left text-xs font-medium flex items-center gap-2 transition ${
                              shape === s.id ? "bg-stone-100 font-bold text-stone-900" : "hover:bg-stone-50 text-stone-700"
                            }`}
                          >
                            <span>{s.icon}</span>
                            <span>{s.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Metal Selector */}
                  <div className="relative">
                    <span className="hidden md:block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1.5">
                      Precious Metal
                    </span>
                    <button
                      onClick={() => {
                        setIsMetalDropdownOpen(!isMetalDropdownOpen);
                        setIsShapeDropdownOpen(false);
                      }}
                      className="w-full py-2.5 px-3 rounded-xl border border-stone-200 bg-white hover:border-stone-400 text-stone-800 text-xs font-semibold flex items-center justify-between transition cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                          style={{ backgroundColor: METAL_OPTIONS.find((m) => m.id === metal)?.swatch }}
                        />
                        <span className="truncate">{METAL_OPTIONS.find((m) => m.id === metal)?.label}</span>
                      </span>
                      <svg className="w-3.5 h-3.5 text-stone-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </button>

                    {/* Metal Dropdown Menu */}
                    {isMetalDropdownOpen && (
                      <div className="absolute bottom-full mb-1 md:bottom-auto md:top-full md:mt-1.5 left-0 right-0 bg-white border border-stone-200 rounded-2xl shadow-xl p-1.5 z-50 flex flex-col gap-1">
                        {METAL_OPTIONS.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => {
                              setMetal(m.id);
                              setIsMetalDropdownOpen(false);
                            }}
                            className={`w-full py-2 px-3 rounded-xl text-left text-xs font-medium flex items-center gap-2 transition ${
                              metal === m.id ? "bg-stone-100 font-bold text-stone-900" : "hover:bg-stone-50 text-stone-700"
                            }`}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                              style={{ backgroundColor: m.swatch }}
                            />
                            <span>{m.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                </div>
              </div>

              {/* Row 4: Full-Width Save & Share Button */}
              {/* <div className="flex flex-col gap-2 md:pt-4">
                <button
                  onClick={handleSaveAndShare}
                  disabled={isSaving}
                  style={{ backgroundColor: "#133b34" }}
                  className="w-full py-3.5 rounded-xl text-white text-xs font-semibold tracking-wide transition shadow-sm active:scale-98 cursor-pointer flex items-center justify-center gap-2 hover:opacity-95"
                >
                  <span>{isSaving ? "Saving Try-On Photo..." : "Save & Share"}</span>
                </button>
                <p className="hidden md:block text-[11px] text-center text-stone-400">
                  Use Flip Hand above to mirror left or right hand
                </p>
              </div> */}

            </div>

          </div>
        )}

      </div>
    </div>
  );
}
