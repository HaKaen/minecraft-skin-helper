/**
 * Minecraft Skin Configuration
 * Contains all the magic numbers and default values for the skin generator.
 */

export const SKIN_CONFIG = {
  // Minecraft skins are 64x64 pixels
  DIMENSIONS: 64,

  // Default colors used in the application
  DEFAULT_EYE_COLOR: "#ffffff",
  DEFAULT_EDITOR_COLOR: "transparent",

  // K-means clustering parameters for palette extraction
  K_CLUSTERS_HEAD: 7,
  K_CLUSTERS_BODY: 10,

  // Default export settings
  DEFAULT_EXPORT_FILENAME: "skin.png",
  EXPORT_MIME_TYPE: "image/png",
};

export const UI_CONFIG = {
  // Icon sizes for Lucide icons
  ICON_SIZE_TABS: 16,
  ICON_SIZE_UPLOAD: 24,
  ICON_SIZE_LOADING: 32,
  ICON_SIZE_ACTION: 18,
  ICON_SIZE_X: 12,

  // Spacing and layout
  UPLOAD_BOX_PADDING: "16px",
  COLOR_PICKER_SIZE: "40px",
  GRID_PATTERN_SIZE: "20px",

  // Tab identifiers
  TABS: {
    PALETTE: "palette",
    GUIDED_EDITOR: "guided",
    FREEHAND_EDITOR: "editor",
  } as const,
};
