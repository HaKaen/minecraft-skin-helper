export interface PartMapping {
  id: string;
  label: string;
  w: number;
  h: number;
  tx: number;
  ty: number;
  layer: number;
}

export const PARTS: PartMapping[] = [
  // Head
  { id: "head_top", label: "Head - Top", w: 8, h: 8, tx: 8, ty: 0, layer: 1 },
  { id: "head_bottom", label: "Head - Bottom", w: 8, h: 8, tx: 16, ty: 0, layer: 1 },
  { id: "head_right", label: "Head - Right", w: 8, h: 8, tx: 0, ty: 8, layer: 1 },
  { id: "head_front", label: "Head - Front", w: 8, h: 8, tx: 8, ty: 8, layer: 1 },
  { id: "head_left", label: "Head - Left", w: 8, h: 8, tx: 16, ty: 8, layer: 1 },
  { id: "head_back", label: "Head - Back", w: 8, h: 8, tx: 24, ty: 8, layer: 1 },
  // Torso
  { id: "torso_top", label: "Torso - Top", w: 8, h: 4, tx: 20, ty: 16, layer: 1 },
  { id: "torso_bottom", label: "Torso - Bottom", w: 8, h: 4, tx: 28, ty: 16, layer: 1 },
  { id: "torso_right", label: "Torso - Right", w: 4, h: 12, tx: 16, ty: 20, layer: 1 },
  { id: "torso_front", label: "Torso - Front", w: 8, h: 12, tx: 20, ty: 20, layer: 1 },
  { id: "torso_left", label: "Torso - Left", w: 4, h: 12, tx: 28, ty: 20, layer: 1 },
  { id: "torso_back", label: "Torso - Back", w: 8, h: 12, tx: 32, ty: 20, layer: 1 },
  // Right Arm
  { id: "arm_right_top", label: "Right Arm - Top", w: 4, h: 4, tx: 44, ty: 16, layer: 1 },
  { id: "arm_right_bottom", label: "Right Arm - Bottom", w: 4, h: 4, tx: 48, ty: 16, layer: 1 },
  { id: "arm_right_right", label: "Right Arm - Right", w: 4, h: 12, tx: 40, ty: 20, layer: 1 },
  { id: "arm_right_front", label: "Right Arm - Front", w: 4, h: 12, tx: 44, ty: 20, layer: 1 },
  { id: "arm_right_left", label: "Right Arm - Left", w: 4, h: 12, tx: 48, ty: 20, layer: 1 },
  { id: "arm_right_back", label: "Right Arm - Back", w: 4, h: 12, tx: 52, ty: 20, layer: 1 },
  // Right Leg
  { id: "leg_right_top", label: "Right Leg - Top", w: 4, h: 4, tx: 4, ty: 16, layer: 1 },
  { id: "leg_right_bottom", label: "Right Leg - Bottom", w: 4, h: 4, tx: 8, ty: 16, layer: 1 },
  { id: "leg_right_right", label: "Right Leg - Right", w: 4, h: 12, tx: 0, ty: 20, layer: 1 },
  { id: "leg_right_front", label: "Right Leg - Front", w: 4, h: 12, tx: 4, ty: 20, layer: 1 },
  { id: "leg_right_left", label: "Right Leg - Left", w: 4, h: 12, tx: 8, ty: 20, layer: 1 },
  { id: "leg_right_back", label: "Right Leg - Back", w: 4, h: 12, tx: 12, ty: 20, layer: 1 },
  // Left Arm
  { id: "arm_left_top", label: "Left Arm - Top", w: 4, h: 4, tx: 36, ty: 48, layer: 1 },
  { id: "arm_left_bottom", label: "Left Arm - Bottom", w: 4, h: 4, tx: 40, ty: 48, layer: 1 },
  { id: "arm_left_right", label: "Left Arm - Right", w: 4, h: 12, tx: 32, ty: 52, layer: 1 },
  { id: "arm_left_front", label: "Left Arm - Front", w: 4, h: 12, tx: 36, ty: 52, layer: 1 },
  { id: "arm_left_left", label: "Left Arm - Left", w: 4, h: 12, tx: 40, ty: 52, layer: 1 },
  { id: "arm_left_back", label: "Left Arm - Back", w: 4, h: 12, tx: 44, ty: 52, layer: 1 },
  // Left Leg
  { id: "leg_left_top", label: "Left Leg - Top", w: 4, h: 4, tx: 20, ty: 48, layer: 1 },
  { id: "leg_left_bottom", label: "Left Leg - Bottom", w: 4, h: 4, tx: 24, ty: 48, layer: 1 },
  { id: "leg_left_right", label: "Left Leg - Right", w: 4, h: 12, tx: 16, ty: 52, layer: 1 },
  { id: "leg_left_front", label: "Left Leg - Front", w: 4, h: 12, tx: 20, ty: 52, layer: 1 },
  { id: "leg_left_left", label: "Left Leg - Left", w: 4, h: 12, tx: 24, ty: 52, layer: 1 },
  { id: "leg_left_back", label: "Left Leg - Back", w: 4, h: 12, tx: 28, ty: 52, layer: 1 },

  // --- LAYER 2 (Overlay) ---
  // Hat
  { id: "hat_top", label: "Hat - Top", w: 8, h: 8, tx: 40, ty: 0, layer: 2 },
  { id: "hat_bottom", label: "Hat - Bottom", w: 8, h: 8, tx: 48, ty: 0, layer: 2 },
  { id: "hat_right", label: "Hat - Right", w: 8, h: 8, tx: 32, ty: 8, layer: 2 },
  { id: "hat_front", label: "Hat - Front", w: 8, h: 8, tx: 40, ty: 8, layer: 2 },
  { id: "hat_left", label: "Hat - Left", w: 8, h: 8, tx: 48, ty: 8, layer: 2 },
  { id: "hat_back", label: "Hat - Back", w: 8, h: 8, tx: 56, ty: 8, layer: 2 },
  // Jacket
  { id: "jacket_top", label: "Jacket - Top", w: 8, h: 4, tx: 20, ty: 32, layer: 2 },
  { id: "jacket_bottom", label: "Jacket - Bottom", w: 8, h: 4, tx: 28, ty: 32, layer: 2 },
  { id: "jacket_right", label: "Jacket - Right", w: 4, h: 12, tx: 16, ty: 36, layer: 2 },
  { id: "jacket_front", label: "Jacket - Front", w: 8, h: 12, tx: 20, ty: 36, layer: 2 },
  { id: "jacket_left", label: "Jacket - Left", w: 4, h: 12, tx: 28, ty: 36, layer: 2 },
  { id: "jacket_back", label: "Jacket - Back", w: 8, h: 12, tx: 32, ty: 36, layer: 2 },
  // Sleeves (Right)
  { id: "sleeve_right_top", label: "Right Sleeve - Top", w: 4, h: 4, tx: 44, ty: 32, layer: 2 },
  { id: "sleeve_right_bottom", label: "Right Sleeve - Bottom", w: 4, h: 4, tx: 48, ty: 32, layer: 2 },
  { id: "sleeve_right_right", label: "Right Sleeve - Right", w: 4, h: 12, tx: 40, ty: 36, layer: 2 },
  { id: "sleeve_right_front", label: "Right Sleeve - Front", w: 4, h: 12, tx: 44, ty: 36, layer: 2 },
  { id: "sleeve_right_left", label: "Right Sleeve - Left", w: 4, h: 12, tx: 48, ty: 36, layer: 2 },
  { id: "sleeve_right_back", label: "Right Sleeve - Back", w: 4, h: 12, tx: 52, ty: 36, layer: 2 },
  // Pants (Right)
  { id: "pants_right_top", label: "Right Pants - Top", w: 4, h: 4, tx: 4, ty: 32, layer: 2 },
  { id: "pants_right_bottom", label: "Right Pants - Bottom", w: 4, h: 4, tx: 8, ty: 32, layer: 2 },
  { id: "pants_right_right", label: "Right Pants - Right", w: 4, h: 12, tx: 0, ty: 36, layer: 2 },
  { id: "pants_right_front", label: "Right Pants - Front", w: 4, h: 12, tx: 4, ty: 36, layer: 2 },
  { id: "pants_right_left", label: "Right Pants - Left", w: 4, h: 12, tx: 8, ty: 36, layer: 2 },
  { id: "pants_right_back", label: "Right Pants - Back", w: 4, h: 12, tx: 12, ty: 36, layer: 2 },
  // Sleeves (Left)
  { id: "sleeve_left_top", label: "Left Sleeve - Top", w: 4, h: 4, tx: 52, ty: 48, layer: 2 },
  { id: "sleeve_left_bottom", label: "Left Sleeve - Bottom", w: 4, h: 4, tx: 56, ty: 48, layer: 2 },
  { id: "sleeve_left_right", label: "Left Sleeve - Right", w: 4, h: 12, tx: 48, ty: 52, layer: 2 },
  { id: "sleeve_left_front", label: "Left Sleeve - Front", w: 4, h: 12, tx: 52, ty: 52, layer: 2 },
  { id: "sleeve_left_left", label: "Left Sleeve - Left", w: 4, h: 12, tx: 56, ty: 52, layer: 2 },
  { id: "sleeve_left_back", label: "Left Sleeve - Back", w: 4, h: 12, tx: 60, ty: 52, layer: 2 },
  // Pants (Left)
  { id: "pants_left_top", label: "Left Pants - Top", w: 4, h: 4, tx: 4, ty: 48, layer: 2 },
  { id: "pants_left_bottom", label: "Left Pants - Bottom", w: 4, h: 4, tx: 8, ty: 48, layer: 2 },
  { id: "pants_left_right", label: "Left Pants - Right", w: 4, h: 12, tx: 0, ty: 52, layer: 2 },
  { id: "pants_left_front", label: "Left Pants - Front", w: 4, h: 12, tx: 4, ty: 52, layer: 2 },
  { id: "pants_left_left", label: "Left Pants - Left", w: 4, h: 12, tx: 8, ty: 52, layer: 2 },
  { id: "pants_left_back", label: "Left Pants - Back", w: 4, h: 12, tx: 12, ty: 52, layer: 2 },
];
