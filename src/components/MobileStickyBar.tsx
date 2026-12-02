"use client";

import React from "react";
import { MetalType, DiamondShape } from "./Ring360CanvasRenderer";

interface MobileStickyBarProps {
  price: number;
  selectedMetal: MetalType;
  selectedShape: DiamondShape;
  selectedCarat: number;
  onOpenVirtualTryOn: () => void;
  onAddToCart: () => void;
}

export default function MobileStickyBar({
  price,
  selectedMetal,
  selectedShape,
  selectedCarat,
  onOpenVirtualTryOn,
  onAddToCart,
}: MobileStickyBarProps) {
  return (
    <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 px-4 py-3 shadow-[0_-8px_25px_rgba(0,0,0,0.08)] sm:hidden">
      <div className="flex items-center gap-2.5">
        
        {/* Virtual Try-On Button (Prominent Camera / Hand Icon) */}
        <button
          onClick={onOpenVirtualTryOn}
          className="flex-1 py-3 px-3 rounded-2xl bg-amber-50 hover:bg-amber-100/80 border-2 border-amber-500/80 text-amber-950 font-semibold text-xs tracking-tight transition flex items-center justify-center gap-2 shadow-xs active:scale-98 relative overflow-hidden group cursor-pointer"
        >
          {/* Subtle Live Ping Dot */}
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-600" />
          </span>

          <span className="text-base">🖐️</span>
          <div className="flex flex-col text-left leading-none">
            <span className="font-bold text-stone-900 text-[11px] uppercase tracking-wider">
              Virtual Try-On
            </span>
            <span className="text-[9px] text-amber-800 font-normal">
              See On Your Hand
            </span>
          </div>
        </button>

        {/* Add to Bag CTA Button */}
        <button
          onClick={onAddToCart}
          className="flex-[1.2] py-3 px-3 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs tracking-wide transition flex items-center justify-center gap-1.5 shadow-md active:scale-98 cursor-pointer"
        >
          <div className="flex flex-col text-center leading-tight">
            <span>Add to Bag</span>
            <span className="text-[10px] text-stone-300 font-normal font-mono">
              ${price.toLocaleString("en-US")}
            </span>
          </div>
        </button>

      </div>
    </div>
  );
}
