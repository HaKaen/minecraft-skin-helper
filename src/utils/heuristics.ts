export interface LabeledColor {
  hex: string;
  label: string;
  confidence: "high" | "medium" | "low";
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  let r = parseInt(hex.slice(1, 3), 16) / 255;
  let g = parseInt(hex.slice(3, 5), 16) / 255;
  let b = parseInt(hex.slice(5, 7), 16) / 255;

  let max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;

  if (max !== min) {
    let d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function classifyHeadPalette(colors: string[]): LabeledColor[] {
  // Sort colors to try to identify the skin tone and hair color logically
  const hslColors = colors.map(hex => ({ hex, ...hexToHsl(hex) }));

  // Skin tone heuristic points:
  // - Hue: Warm (10 to 45 deg)
  // - Saturation: moderate (15% to 55%)
  // - Lightness: light-medium (40% to 85%)
  const skinCandidates = hslColors
    .filter(c => {
      const hueOk = c.h >= 10 && c.h <= 45;
      const satOk = c.s >= 12 && c.s <= 55;
      const lightOk = c.l >= 40 && c.l <= 85;
      return hueOk && satOk && lightOk;
    })
    // Prefer colors in the typical skin-tone core
    .sort((a, b) => {
      const distA = Math.abs(a.h - 25) + Math.abs(a.s - 30);
      const distB = Math.abs(b.h - 25) + Math.abs(b.s - 30);
      return distA - distB;
    });

  const skinHex = skinCandidates[0]?.hex || null;

  return hslColors.map(({ hex, h, s, l }) => {
    let label = "Accent Details";
    let confidence: "high" | "medium" | "low" = "low";

    if (hex === skinHex) {
      label = "Skin Tone";
      confidence = "high";
    } else if (l > 88 && s < 10) {
      label = "Eye Sclera";
      confidence = "high";
    } else if (l < 15) {
      label = "Shadow / Eyelashes";
      confidence = "medium";
    } else {
      // Find what fits hair
      // Hair is usually dark warm, brown, black, grey or saturated dyed
      const isWarm = (h >= 10 && h <= 50) || h >= 340;
      if (l < 45 && (isWarm || s < 15)) {
        label = "Hair";
        confidence = "medium";
      } else if (s > 40) {
        label = "Hair Accessory / Eye Iris";
        confidence = "medium";
      } else {
        label = "Head Accessory/Detail";
        confidence = "low";
      }
    }

    return { hex, label, confidence };
  });
}

export function classifyBodyPalette(colors: string[]): LabeledColor[] {
  const hslColors = colors.map(hex => ({ hex, ...hexToHsl(hex) }));
  
  // Usually, the first a few dominant colors from k-means stand for shirt or pants pants
  // Let's analyze based on saturation & lightness to find a jacket/shirt vs generic pants.
  return hslColors.map(({ hex, h, s, l }, idx) => {
    let label = "Clothing Detail";
    let confidence: "high" | "medium" | "low" = "low";

    if (idx === 0) {
      label = "Primary Shirt";
      confidence = "high";
    } else if (idx === 1) {
      label = "Primary Pants";
      confidence = "high";
    } else if (idx === 2) {
      label = "Secondary Shirt/Jacket";
      confidence = "medium";
    } else if (l < 22 && s < 20) {
      label = "Shoes / Leather";
      confidence = "high";
    } else if (s > 50) {
      label = "Vibrant trim / Accessory";
      confidence = "medium";
    } else {
      label = "Pants/Belt Accessory";
      confidence = "low";
    }

    return { hex, label, confidence };
  });
}
