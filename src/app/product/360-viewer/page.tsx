"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Ring360Viewer from "@/components/Ring360Viewer";
import { MetalType, DiamondShape } from "@/components/Ring360CanvasRenderer";

const VirtualTryOnModal = dynamic(
  () => import("@/components/VirtualTryOnModal"),
  { ssr: false }
);

export default function Ring360ViewerPage() {
  const [selectedMetal, setSelectedMetal] = useState<MetalType>("yellow-gold");
  const [selectedShape, setSelectedShape] = useState<DiamondShape>("pear");
  const [selectedCarat, setSelectedCarat] = useState<number>(2.0);
  const [isVirtualTryOnOpen, setIsVirtualTryOnOpen] = useState<boolean>(false);
  const [hasOpenedTryOn, setHasOpenedTryOn] = useState<boolean>(false);
  const [addedToast, setAddedToast] = useState<boolean>(false);

  const openVirtualTryOn = () => {
    setHasOpenedTryOn(true);
    setIsVirtualTryOnOpen(true);
  };

  const handleAddToCart = () => {
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 3500);
  };

  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full overflow-hidden bg-[#fcfbf9] text-stone-900 flex flex-col">
      {/* Top Header Bar */}
      <header className="h-12 sm:h-14 px-4 sm:px-8 border-b border-stone-200/80 bg-white/90 backdrop-blur-md flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3">
          <span className="font-serif text-base sm:text-lg font-semibold tracking-tight text-stone-900">
            Secret Garden Diamond Ring
          </span>
          <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
            360° View
          </span>
        </div>

        <button
          onClick={openVirtualTryOn}
          className="flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white shadow-md text-xs font-bold tracking-tight active:scale-95 transition cursor-pointer"
        >
          <span className="text-sm">🖐️</span>
          <span>Virtual Try-On</span>
        </button>
      </header>

      {/* Main Single-Screen 360 Stage */}
      <main className="flex-1 min-h-0 w-full max-w-5xl mx-auto p-2 sm:p-3 flex flex-col justify-center items-center overflow-hidden">
        <Ring360Viewer
          initialMetal={selectedMetal}
          initialShape={selectedShape}
          referenceImageUrl="/ring-reference.jpg"
          onOpenVirtualTryOn={openVirtualTryOn}
        />
      </main>

      {/* Virtual Try-On AR Simulator Modal (lazy-loaded on first open) */}
      {hasOpenedTryOn && (
        <VirtualTryOnModal
          isOpen={isVirtualTryOnOpen}
          onClose={() => setIsVirtualTryOnOpen(false)}
          initialMetal={selectedMetal}
          initialShape={selectedShape}
          initialCarat={selectedCarat}
          onAddToCart={(config) => {
            setSelectedMetal(config.metal);
            setSelectedShape(config.shape);
            setSelectedCarat(config.carat);
            handleAddToCart();
          }}
        />
      )}

      {/* Added to Bag Toast */}
      {addedToast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-stone-900 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-fade-in text-xs font-medium">
          <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-bold">
            ✓
          </span>
          <span>Added to your shopping bag! Compliments on your exquisite taste.</span>
        </div>
      )}
    </div>
  );
}
