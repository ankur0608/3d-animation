"use client";

import React, { useState } from "react";
import { MetalType, DiamondShape, METAL_PALETTES } from "./Ring360CanvasRenderer";

interface ProductDetailsProps {
  selectedMetal: MetalType;
  onSelectMetal: (metal: MetalType) => void;
  selectedShape: DiamondShape;
  onSelectShape: (shape: DiamondShape) => void;
  selectedCarat: number;
  onSelectCarat: (carat: number) => void;
  onOpenFullView: () => void;
  onOpenVirtualTryOn?: () => void;
}

export default function ProductDetails({
  selectedMetal,
  onSelectMetal,
  selectedShape,
  onSelectShape,
  selectedCarat,
  onSelectCarat,
  onOpenFullView,
  onOpenVirtualTryOn,
}: ProductDetailsProps) {
  const [ringSize, setRingSize] = useState<string>("6.5");
  const [isAdded, setIsAdded] = useState<boolean>(false);

  // Price calculations based on metal & carat
  const basePrice = 2850;
  const caratMultiplier = (selectedCarat - 1.0) * 1600;
  const metalPremium = selectedMetal === "white-gold" ? 150 : 0;
  const totalPrice = basePrice + caratMultiplier + metalPremium;

  const handleAddToCart = () => {
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 3000);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Rating & Reviews */}
      <div>
        <div className="flex items-center gap-2 text-xs text-stone-600">
          <div className="flex text-amber-500">
            {"★★★★★"}
          </div>
          <span className="font-semibold text-stone-900">4.9</span>
          <span className="text-stone-400">&bull;</span>
          <span className="underline cursor-pointer hover:text-stone-900">128 Customer Reviews</span>
          <span className="text-stone-400">&bull;</span>
          <span className="text-emerald-700 font-medium">GIA Certified &amp; Laser Inscribed</span>
        </div>
      </div>

      {/* Price Block */}
      <div className="flex items-baseline gap-3 pb-4 border-b border-stone-200">
        <span className="text-3xl font-serif text-stone-900">
          ${totalPrice.toLocaleString("en-US")}
        </span>
        <span className="text-xs text-stone-500">
          (Setting + {selectedCarat.toFixed(1)}ct Diamond included)
        </span>
      </div>

      {/* 360 Feature Highlight Pill */}
      <div className="bg-amber-50/80 border border-amber-200/80 rounded-2xl p-4 flex items-start gap-3.5">
        <div className="p-2 bg-amber-600 text-white rounded-xl mt-0.5">
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
            <path d="M16 21h5v-5" />
          </svg>
        </div>
        <div className="flex-1 text-xs">
          <div className="font-semibold text-stone-900 flex items-center justify-between">
            <span>360° Interactive Drag-To-Rotate</span>
            <button
              onClick={onOpenFullView}
              className="text-amber-800 underline hover:text-amber-900 font-semibold"
            >
              Open Full Screen &rarr;
            </button>
          </div>
          <p className="text-stone-600 mt-1 leading-relaxed">
            Drag left and right across the viewer to spin this ring 360°. Click &ldquo;See Full Image&rdquo; to zoom into micro diamond facets, floral vine curves, and prong craft in full screen.
          </p>
        </div>
      </div>

      {/* Metal Selection */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-center text-xs">
          <span className="font-semibold text-stone-800 uppercase tracking-wide">
            Metal: <span className="font-normal text-stone-600">{METAL_PALETTES[selectedMetal].name}</span>
          </span>
          <span className="text-stone-500">18K Solid Gold</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {(["yellow-gold", "white-gold", "rose-gold"] as MetalType[]).map((m) => {
            const isSelected = selectedMetal === m;
            return (
              <button
                key={m}
                onClick={() => onSelectMetal(m)}
                className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all ${
                  isSelected
                    ? "border-stone-900 bg-stone-900 text-white shadow-sm ring-1 ring-stone-900"
                    : "border-stone-200 bg-white hover:border-stone-400 text-stone-700"
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full shrink-0 border border-black/10"
                  style={{
                    backgroundColor: METAL_PALETTES[m].primary,
                    backgroundImage: `linear-gradient(135deg, ${METAL_PALETTES[m].highlight} 0%, ${METAL_PALETTES[m].primary} 50%, ${METAL_PALETTES[m].shadow} 100%)`,
                  }}
                />
                <span className="text-xs font-medium truncate">{METAL_PALETTES[m].label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Diamond Shape Selection */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-center text-xs">
          <span className="font-semibold text-stone-800 uppercase tracking-wide">
            Diamond Cut: <span className="font-normal capitalize text-stone-600">{selectedShape} Brilliant</span>
          </span>
          <span className="text-emerald-700 font-medium">Ideal Cut &bull; Color F &bull; VVS1</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {(
            [
              { id: "pear", label: "Pear (Original)" },
              { id: "round", label: "Round" },
              { id: "oval", label: "Oval" },
              { id: "emerald", label: "Emerald" },
            ] as { id: DiamondShape; label: string }[]
          ).map((s) => {
            const isSelected = selectedShape === s.id;
            return (
              <button
                key={s.id}
                onClick={() => onSelectShape(s.id)}
                className={`py-2 px-1 text-center rounded-xl border text-xs transition-all ${
                  isSelected
                    ? "border-amber-700 bg-amber-50 text-amber-950 font-semibold shadow-xs"
                    : "border-stone-200 bg-white hover:border-stone-300 text-stone-700"
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Carat Size Selection */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-center text-xs">
          <span className="font-semibold text-stone-800 uppercase tracking-wide">
            Carat Weight: <span className="font-normal text-stone-600">{selectedCarat.toFixed(1)} Carats</span>
          </span>
          <span className="text-stone-500 font-mono">Approx. 9.8 &times; 6.5 mm</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[1.5, 2.0, 2.5, 3.0].map((c) => {
            const isSelected = selectedCarat === c;
            return (
              <button
                key={c}
                onClick={() => onSelectCarat(c)}
                className={`py-2 rounded-xl border text-xs font-medium transition-all ${
                  isSelected
                    ? "border-stone-900 bg-stone-900 text-white"
                    : "border-stone-200 bg-white hover:border-stone-400 text-stone-800"
                }`}
              >
                {c.toFixed(1)} ct
              </button>
            );
          })}
        </div>
      </div>

      {/* Ring Size Selection */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-center text-xs">
          <span className="font-semibold text-stone-800 uppercase tracking-wide">
            Ring Size: <span className="font-normal text-stone-600">US {ringSize}</span>
          </span>
          <button className="text-amber-800 underline hover:text-amber-900">
            Free Printable Ring Sizer
          </button>
        </div>
        <select
          value={ringSize}
          onChange={(e) => setRingSize(e.target.value)}
          className="w-full p-2.5 bg-white border border-stone-200 rounded-xl text-xs font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
        >
          {["4.0", "4.5", "5.0", "5.5", "6.0", "6.5", "7.0", "7.5", "8.0", "8.5", "9.0"].map((size) => (
            <option key={size} value={size}>
              Size US {size} (Ships in 2 business days)
            </option>
          ))}
        </select>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-2.5 pt-2">
        {/* Virtual Try-On Primary Button */}
        {onOpenVirtualTryOn && (
          <button
            onClick={onOpenVirtualTryOn}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-50 to-amber-100 hover:from-amber-100 hover:to-amber-200 border-2 border-amber-500 text-stone-900 font-semibold text-xs tracking-wide transition shadow-sm flex items-center justify-between cursor-pointer group"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-amber-500 text-white flex items-center justify-center text-sm shadow-xs group-hover:scale-110 transition">
                🖐️
              </span>
              <div className="text-left leading-tight">
                <div className="font-bold text-amber-950 text-xs">
                  Virtual Try-On &bull; See on Your Hand
                </div>
                <div className="text-[10px] text-amber-800 font-normal">
                  Take a photo or test with hand models to drag and fit
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-bold uppercase tracking-wider">
              Try AR
            </span>
          </button>
        )}

        <button
          onClick={handleAddToCart}
          className="w-full py-4 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-medium text-sm tracking-wide transition shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          {isAdded ? (
            <>
              <svg className="w-5 h-5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>Added to Your Shopping Bag!</span>
            </>
          ) : (
            <>
              <svg className="w-5 h-5 text-stone-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                <path d="M3 6h18" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              <span>Add to Bag &bull; Free Overnight Insured Shipping</span>
            </>
          )}
        </button>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            onClick={onOpenFullView}
            className="py-3 px-3 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-800 font-semibold flex items-center justify-center gap-1.5 transition"
          >
            <svg className="w-4 h-4 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 3h6v6" />
              <path d="M9 21H3v-6" />
              <path d="M21 3l-7 7" />
              <path d="M3 21l7-7" />
            </svg>
            <span>Inspect 360 Full Screen</span>
          </button>

          <button className="py-3 px-3 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-800 font-medium flex items-center justify-center gap-1.5 transition">
            <svg className="w-4 h-4 text-stone-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
              <line x1="16" x2="16" y1="2" y2="6" />
              <line x1="8" x2="8" y1="2" y2="6" />
              <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
            <span>Book Virtual Appointment</span>
          </button>
        </div>
      </div>

      {/* Trust Badges */}
      <div className="grid grid-cols-3 gap-3 pt-4 border-t border-stone-200 text-stone-600 text-center">
        <div className="flex flex-col items-center gap-1">
          <svg className="w-5 h-5 text-stone-800" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <span className="text-[11px] font-medium">Free Lifetime Warranty</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <svg className="w-5 h-5 text-stone-800" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          <span className="text-[11px] font-medium">30-Day Free Returns</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <svg className="w-5 h-5 text-stone-800" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 14 14" />
          </svg>
          <span className="text-[11px] font-medium">Free Resizing within 60 Days</span>
        </div>
      </div>
    </div>
  );
}
