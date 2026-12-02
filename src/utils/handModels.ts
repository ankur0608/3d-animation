/**
 * Realistic Hand Models with Diverse Skin Tones
 * Includes photographic studio hand model matching Brilliant Earth
 * and vector models across fair, olive, tan, and deep skin tones.
 */

export interface HandModel {
  id: string;
  name: string;
  tone: string;
  description: string;
  colorSwatch: string;
  defaultRingPos: { x: number; y: number; scale: number; rotation: number };
  imageUrl: string;
}

export const SAMPLE_HAND_MODELS: HandModel[] = [
  {
    id: "be-photo-hand",
    name: "Classic Studio Hand",
    tone: "Natural Tone",
    description: "Photorealistic hand model with natural proportions",
    colorSwatch: "#dfb48c",
    defaultRingPos: { x: 56.2, y: 36.2, scale: 1, rotation: 0 },
    imageUrl: "/hands/studio-bare-hand.jpg",
  },
  {
    id: "hand-fair",
    name: "Fair Porcelain",
    tone: "Light Tone",
    description: "Cool rose undertones, delicate proportions",
    colorSwatch: "#f7e3d7",
    defaultRingPos: { x: 56.2, y: 36.2, scale: 1, rotation: 0 },
    imageUrl: "/hands/studio-bare-hand.jpg",
  },
  {
    id: "hand-olive",
    name: "Warm Olive",
    tone: "Medium Tone",
    description: "Warm golden undertones, naturally flattering with yellow gold",
    colorSwatch: "#dfb48c",
    defaultRingPos: { x: 56.2, y: 36.2, scale: 1, rotation: 0 },
    imageUrl: "/hands/studio-bare-hand.jpg",
  },
  {
    id: "hand-deep",
    name: "Rich Espresso",
    tone: "Deep Tone",
    description: "Luminous deep bronze undertones, stunning brilliance with platinum & gold",
    colorSwatch: "#6a432d",
    defaultRingPos: { x: 56.2, y: 36.2, scale: 1, rotation: 0 },
    imageUrl: "/hands/studio-bare-hand.jpg",
  },
];
