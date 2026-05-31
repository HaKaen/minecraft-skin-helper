import { useState, useRef, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { Upload, Download, RefreshCw, Palette, Edit3, X, ChevronLeft, ChevronRight, Wand2, Pipette, PaintBucket } from "lucide-react";
import "./App.css";
import { SkinViewer, IdleAnimation } from "skinview3d";
import feinbergTemplate from "./assets/feinberg.png";

import { SKIN_CONFIG, UI_CONFIG } from "./constants/config";
import { PARTS, PartMapping } from "./constants/parts";
import { classifyHeadPalette, classifyBodyPalette, LabeledColor } from "./utils/heuristics";

const PART_GROUPS = [
  { label: "Head Base", prefix: "head" },
  { label: "Torso Base", prefix: "torso" },
  { label: "Right Arm", prefix: "arm_right" },
  { label: "Left Arm", prefix: "arm_left" },
  { label: "Right Leg", prefix: "leg_right" },
  { label: "Left Leg", prefix: "leg_left" },
  { label: "Hat Overlay", prefix: "hat" },
  { label: "Jacket Overlay", prefix: "jacket" },
  { label: "Right Sleeve", prefix: "sleeve_right" },
  { label: "Left Sleeve", prefix: "sleeve_left" },
  { label: "Right Pants", prefix: "pants_right" },
  { label: "Left Pants", prefix: "pants_left" },
];

function App() {
  const [activeTab, setActiveTab] = useState<typeof UI_CONFIG.TABS[keyof typeof UI_CONFIG.TABS]>(UI_CONFIG.TABS.PALETTE);
  const [headRefs, setHeadRefs] = useState<string[]>([]);
  const [bodyRefs, setBodyRefs] = useState<string[]>([]);
  const [headPalette, setHeadPalette] = useState<string[]>([]);
  const [bodyPalette, setBodyPalette] = useState<string[]>([]);
  const [labeledHeadPalette, setLabeledHeadPalette] = useState<LabeledColor[]>([]);
  const [labeledBodyPalette, setLabeledBodyPalette] = useState<LabeledColor[]>([]);
  const [paletteLoading, setPaletteLoading] = useState(false);
  const [eyeLeftColor, setEyeLeftColor] = useState<string>(SKIN_CONFIG.DEFAULT_EYE_COLOR);
  const [eyeRightColor, setEyeRightColor] = useState<string>(SKIN_CONFIG.DEFAULT_EYE_COLOR);

  const [editorColor, setEditorColor] = useState<string>(SKIN_CONFIG.DEFAULT_EDITOR_COLOR);
  const [isDrawing, setIsDrawing] = useState(false);
  const [showOuterLayer, setShowOuterLayer] = useState(true);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const editorCanvasRef = useRef<HTMLCanvasElement>(null);

  const skinCanvasRef = useRef<HTMLCanvasElement>(null);
  const viewerContainerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<SkinViewer | null>(null);

  const templateViewerContainerRef = useRef<HTMLDivElement>(null);
  const templateViewerRef = useRef<SkinViewer | null>(null);

  const [generatedParts, setGeneratedParts] = useState<Record<string, string>>({});
  const [guidedStep, setGuidedStep] = useState(0);
  const [autofilling, setAutofilling] = useState(false);
  const [activeTool, setActiveTool] = useState<"pencil" | "fill" | "eyedropper">("pencil");
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  useEffect(() => {
    if (skinCanvasRef.current) {
      const ctx = skinCanvasRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, SKIN_CONFIG.DIMENSIONS, SKIN_CONFIG.DIMENSIONS);
      }
    }
  }, []);

  useEffect(() => {
    if (editorCanvasRef.current && skinCanvasRef.current) {
      const eCtx = editorCanvasRef.current.getContext('2d');
      if (eCtx) {
        eCtx.clearRect(0, 0, editorCanvasRef.current.width, editorCanvasRef.current.height);
        if (activeTab === UI_CONFIG.TABS.GUIDED_EDITOR) {
          const part = PARTS[guidedStep];
          eCtx.drawImage(
            skinCanvasRef.current,
            part.tx, part.ty, part.w, part.h, // Source
            0, 0, part.w, part.h            // Destination
          );
        } else if (activeTab === UI_CONFIG.TABS.FREEHAND_EDITOR) {
          if (showOuterLayer) {
            eCtx.drawImage(skinCanvasRef.current, 0, 0);
          } else {
            // Draw stripped version
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = skinCanvasRef.current.width;
            tempCanvas.height = skinCanvasRef.current.height;
            const tempCtx = tempCanvas.getContext('2d');
            if (tempCtx) {
              tempCtx.drawImage(skinCanvasRef.current, 0, 0);
              PARTS.filter(p => p.layer === 2).forEach(p => {
                tempCtx.clearRect(p.tx, p.ty, p.w, p.h);
              });
              eCtx.drawImage(tempCanvas, 0, 0);
            }
          }
        }
      }
    }
  }, [activeTab, generatedParts, guidedStep, showOuterLayer]);

  useEffect(() => {
    if (viewerContainerRef.current && !viewerRef.current) {
      viewerRef.current = new SkinViewer({
        canvas: document.createElement("canvas"),
        width: viewerContainerRef.current.clientWidth,
        height: viewerContainerRef.current.clientHeight,
        animation: new IdleAnimation()
      });
      viewerContainerRef.current.appendChild(viewerRef.current.canvas);

      const resizeObserver = new ResizeObserver(() => {
        if (viewerContainerRef.current && viewerRef.current) {
          viewerRef.current.width = viewerContainerRef.current.clientWidth;
          viewerRef.current.height = viewerContainerRef.current.clientHeight;
        }
      });
      resizeObserver.observe(viewerContainerRef.current);
      return () => resizeObserver.disconnect();
    }
  }, []);

  useEffect(() => {
    if (templateViewerContainerRef.current && !templateViewerRef.current) {
      templateViewerRef.current = new SkinViewer({
        canvas: document.createElement("canvas"),
        width: templateViewerContainerRef.current.clientWidth,
        height: templateViewerContainerRef.current.clientHeight,
        animation: new IdleAnimation()
      });
      templateViewerContainerRef.current.appendChild(templateViewerRef.current.canvas);
      templateViewerRef.current.loadSkin(feinbergTemplate);

      const resizeObserver = new ResizeObserver(() => {
        if (templateViewerContainerRef.current && templateViewerRef.current) {
          templateViewerRef.current.width = templateViewerContainerRef.current.clientWidth;
          templateViewerRef.current.height = templateViewerContainerRef.current.clientHeight;
        }
      });
      resizeObserver.observe(templateViewerContainerRef.current);
      return () => resizeObserver.disconnect();
    }
  }, []);

  const stripOuterLayer = (canvas: HTMLCanvasElement): string => {
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) return canvas.toDataURL();

    ctx.drawImage(canvas, 0, 0);
    PARTS.filter(p => p.layer === 2).forEach(p => {
      ctx.clearRect(p.tx, p.ty, p.w, p.h);
    });
    return tempCanvas.toDataURL();
  };

  const updateViewerSkin = () => {
    if (skinCanvasRef.current && viewerRef.current) {
      if (showOuterLayer) {
        const dataUrl = skinCanvasRef.current.toDataURL(SKIN_CONFIG.EXPORT_MIME_TYPE);
        viewerRef.current.loadSkin(dataUrl);
      } else {
        const dataUrl = stripOuterLayer(skinCanvasRef.current);
        viewerRef.current.loadSkin(dataUrl);
      }
    }
  };

  const updateTemplateViewerSkin = () => {
    if (templateViewerRef.current) {
      const img = new Image();
      img.onload = () => {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = SKIN_CONFIG.DIMENSIONS;
        tempCanvas.height = SKIN_CONFIG.DIMENSIONS;
        const ctx = tempCanvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, SKIN_CONFIG.DIMENSIONS, SKIN_CONFIG.DIMENSIONS);
          if (showOuterLayer) {
            templateViewerRef.current?.loadSkin(tempCanvas.toDataURL());
          } else {
            PARTS.filter(p => p.layer === 2).forEach(p => {
              ctx.clearRect(p.tx, p.ty, p.w, p.h);
            });
            templateViewerRef.current?.loadSkin(tempCanvas.toDataURL());
          }
        }
      };
      img.src = feinbergTemplate;
    }
  };

  useEffect(() => {
    updateViewerSkin();
    updateTemplateViewerSkin();
  }, [showOuterLayer]);

  useEffect(() => {
    if (activeTab === UI_CONFIG.TABS.GUIDED_EDITOR && viewerRef.current) {
      const id = PARTS[guidedStep].id;
      const camera = viewerRef.current.camera;
      if (id.includes('front')) { camera.position.set(0, 0, 40); }
      else if (id.includes('back')) { camera.position.set(0, 0, -40); }
      else if (id.includes('left')) { camera.position.set(40, 0, 0); }
      else if (id.includes('right')) { camera.position.set(-40, 0, 0); }
      else if (id.includes('top')) { camera.position.set(0, 40, 0); }
      else if (id.includes('bottom')) { camera.position.set(0, -40, 0); }
      viewerRef.current.controls.update();
    }
  }, [guidedStep, activeTab]);

  const handleLoadSkin = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png';
    input.style.display = 'none';
    document.body.appendChild(input);

    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (re) => {
          const img = new Image();
          img.onload = () => {
            if (skinCanvasRef.current && editorCanvasRef.current) {
              const sCtx = skinCanvasRef.current.getContext('2d');
              const eCtx = editorCanvasRef.current.getContext('2d');
              if (sCtx && eCtx) {
                pushStateToUndo();
                // Ensure skin canvas is 64x64
                sCtx.clearRect(0, 0, SKIN_CONFIG.DIMENSIONS, SKIN_CONFIG.DIMENSIONS);
                sCtx.drawImage(img, 0, 0, SKIN_CONFIG.DIMENSIONS, SKIN_CONFIG.DIMENSIONS);

                // Update editor canvas
                eCtx.clearRect(0, 0, editorCanvasRef.current.width, editorCanvasRef.current.height);
                if (activeTab === UI_CONFIG.TABS.GUIDED_EDITOR) {
                  const part = PARTS[guidedStep];
                  // Draw the specific part from the newly loaded image
                  eCtx.drawImage(img, part.tx, part.ty, part.w, part.h, 0, 0, part.w, part.h);
                } else {
                  eCtx.drawImage(img, 0, 0, editorCanvasRef.current.width, editorCanvasRef.current.height);
                }

                updateViewerSkin();
                // Trigger re-render to sync any other components
                setGeneratedParts(prev => ({ ...prev, lastLoad: Date.now().toString() }));
              }
            }
          };
          img.src = re.target?.result as string;
        };
        reader.readAsDataURL(file);
      }
      document.body.removeChild(input);
    };

    input.click();
  };



  const pushStateToUndo = () => {
    if (skinCanvasRef.current) {
      const dataUrl = skinCanvasRef.current.toDataURL();
      setUndoStack(prev => {
        const newStack = [...prev, dataUrl];
        if (newStack.length > 30) {
          newStack.shift();
        }
        return newStack;
      });
      setRedoStack([]);
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previousStateString = undoStack[undoStack.length - 1];
    if (skinCanvasRef.current) {
      const currentUrl = skinCanvasRef.current.toDataURL();
      setRedoStack(prev => [...prev, currentUrl]);

      const img = new Image();
      img.onload = () => {
        const ctx = skinCanvasRef.current?.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, SKIN_CONFIG.DIMENSIONS, SKIN_CONFIG.DIMENSIONS);
          ctx.drawImage(img, 0, 0);

          const eCtx = editorCanvasRef.current?.getContext('2d');
          if (eCtx && editorCanvasRef.current) {
            eCtx.clearRect(0, 0, editorCanvasRef.current.width, editorCanvasRef.current.height);
            if (activeTab === UI_CONFIG.TABS.GUIDED_EDITOR) {
              const part = PARTS[guidedStep];
              eCtx.drawImage(skinCanvasRef.current!, part.tx, part.ty, part.w, part.h, 0, 0, part.w, part.h);
            } else {
              eCtx.drawImage(skinCanvasRef.current!, 0, 0);
            }
          }

          updateViewerSkin();
          setGeneratedParts(prev => ({ ...prev, undoRedo: Date.now().toString() }));
          setUndoStack(prev => prev.slice(0, -1));
        }
      };
      img.src = previousStateString;
    }
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextStateString = redoStack[redoStack.length - 1];
    if (skinCanvasRef.current) {
      const currentUrl = skinCanvasRef.current.toDataURL();
      setUndoStack(prev => [...prev, currentUrl]);

      const img = new Image();
      img.onload = () => {
        const ctx = skinCanvasRef.current?.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, SKIN_CONFIG.DIMENSIONS, SKIN_CONFIG.DIMENSIONS);
          ctx.drawImage(img, 0, 0);

          const eCtx = editorCanvasRef.current?.getContext('2d');
          if (eCtx && editorCanvasRef.current) {
            eCtx.clearRect(0, 0, editorCanvasRef.current.width, editorCanvasRef.current.height);
            if (activeTab === UI_CONFIG.TABS.GUIDED_EDITOR) {
              const part = PARTS[guidedStep];
              eCtx.drawImage(skinCanvasRef.current!, part.tx, part.ty, part.w, part.h, 0, 0, part.w, part.h);
            } else {
              eCtx.drawImage(skinCanvasRef.current!, 0, 0);
            }
          }

          updateViewerSkin();
          setGeneratedParts(prev => ({ ...prev, undoRedo: Date.now().toString() }));
          setRedoStack(prev => prev.slice(0, -1));
        }
      };
      img.src = nextStateString;
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undoStack, redoStack, activeTab, guidedStep]);

  const paintPixel = (e: React.MouseEvent<HTMLCanvasElement>, isGuided: boolean = false) => {
    if (!editorCanvasRef.current || !skinCanvasRef.current) return;

    const rect = editorCanvasRef.current.getBoundingClientRect();
    let x: number, y: number;

    if (isGuided) {
      const part = PARTS[guidedStep];
      const scaleX = part.w / rect.width;
      const scaleY = part.h / rect.height;
      x = part.tx + Math.floor((e.clientX - rect.left) * scaleX);
      y = part.ty + Math.floor((e.clientY - rect.top) * scaleY);
    } else {
      const scaleX = SKIN_CONFIG.DIMENSIONS / rect.width;
      const scaleY = SKIN_CONFIG.DIMENSIONS / rect.height;
      x = Math.floor((e.clientX - rect.left) * scaleX);
      y = Math.floor((e.clientY - rect.top) * scaleY);
    }

    const sCtx = skinCanvasRef.current.getContext('2d');
    const eCtx = editorCanvasRef.current.getContext('2d');

    if (sCtx && eCtx) {
      const part = PARTS[guidedStep];
      const editorX = isGuided ? x - part.tx : x;
      const editorY = isGuided ? y - part.ty : y;

      if (activeTool === "eyedropper") {
        // Sample color from skin canvas (which has full state)
        const imgData = sCtx.getImageData(x, y, 1, 1).data;
        if (imgData[3] === 0) {
          setEditorColor(SKIN_CONFIG.DEFAULT_EDITOR_COLOR);
        } else {
          const hex = `#${((1 << 24) + (imgData[0] << 16) + (imgData[1] << 8) + imgData[2]).toString(16).slice(1)}`;
          setEditorColor(hex);
        }
        setActiveTool("pencil"); // Switch back
        return;
      }

      if (activeTool === "fill") {
        const minX = isGuided ? part.tx : 0;
        const minY = isGuided ? part.ty : 0;
        const maxX = isGuided ? part.tx + part.w : SKIN_CONFIG.DIMENSIONS;
        const maxY = isGuided ? part.ty + part.h : SKIN_CONFIG.DIMENSIONS;

        // Bounded Flood Fill definition
        const boundedFloodFill = (
          ctx: CanvasRenderingContext2D,
          startX: number,
          startY: number,
          fillColor: string,
          minX_val: number,
          minY_val: number,
          maxX_val: number,
          maxY_val: number
        ) => {
          const width = ctx.canvas.width;
          const height = ctx.canvas.height;
          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;

          const targetIdx = (startY * width + startX) * 4;
          const tr = data[targetIdx];
          const tg = data[targetIdx + 1];
          const tb = data[targetIdx + 2];
          const ta = data[targetIdx + 3];

          let fillR = 0, fillG = 0, fillB = 0, fillA = 255;
          if (fillColor === "transparent") {
            fillR = 0; fillG = 0; fillB = 0; fillA = 0;
          } else {
            fillR = parseInt(fillColor.slice(1, 3), 16);
            fillG = parseInt(fillColor.slice(3, 5), 16);
            fillB = parseInt(fillColor.slice(5, 7), 16);
          }

          if (tr === fillR && tg === fillG && tb === fillB && ta === fillA) {
            return;
          }

          const queue: [number, number][] = [[startX, startY]];
          const visited = new Set<string>();

          while (queue.length > 0) {
            const [cx, cy] = queue.shift()!;
            const key = `${cx},${cy}`;
            if (visited.has(key)) continue;
            visited.add(key);

            const idx = (cy * width + cx) * 4;
            const r = data[idx];
            const g = data[idx+1];
            const b = data[idx+2];
            const a = data[idx+3];

            if (r === tr && g === tg && b === tb && a === ta) {
              data[idx] = fillR;
              data[idx+1] = fillG;
              data[idx+2] = fillB;
              data[idx+3] = fillA;

              if (cx > minX_val) queue.push([cx - 1, cy]);
              if (cx < maxX_val - 1) queue.push([cx + 1, cy]);
              if (cy > minY_val) queue.push([cx, cy - 1]);
              if (cy < maxY_val - 1) queue.push([cx, cy + 1]);
            }
          }

          ctx.putImageData(imgData, 0, 0);
        };

        boundedFloodFill(sCtx, x, y, editorColor, minX, minY, maxX, maxY);

        // Sync editor canvas by drawing from skin canvas
        if (isGuided) {
          eCtx.clearRect(0, 0, editorCanvasRef.current.width, editorCanvasRef.current.height);
          eCtx.drawImage(skinCanvasRef.current, part.tx, part.ty, part.w, part.h, 0, 0, part.w, part.h);
        } else {
          eCtx.clearRect(0, 0, editorCanvasRef.current.width, editorCanvasRef.current.height);
          eCtx.drawImage(skinCanvasRef.current, 0, 0);
        }

        updateViewerSkin();
        setGeneratedParts(prev => ({ ...prev, fillTemp: Date.now().toString() }));
        return;
      }

      if (editorColor === SKIN_CONFIG.DEFAULT_EDITOR_COLOR) {
        sCtx.clearRect(x, y, 1, 1);
        eCtx.clearRect(editorX, editorY, 1, 1);
      } else {
        sCtx.fillStyle = editorColor;
        sCtx.fillRect(x, y, 1, 1);
        eCtx.fillStyle = editorColor;
        eCtx.fillRect(editorX, editorY, 1, 1);
      }
      updateViewerSkin();
    }
  };
  };

  const updateHoveredPart = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!editorCanvasRef.current) return;
    const rect = editorCanvasRef.current.getBoundingClientRect();
    const scaleX = SKIN_CONFIG.DIMENSIONS / rect.width;
    const scaleY = SKIN_CONFIG.DIMENSIONS / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    const part = PARTS.find(p => x >= p.tx && x < p.tx + p.w && y >= p.ty && y < p.ty + p.h);
    setHoveredPart(part ? part.label : "Empty / Transparent Area");
  };

  const updateHeadPaletteColor = (oldHex: string, newHex: string) => {
    setHeadPalette(prev => prev.map(c => c === oldHex ? newHex : c));
    setLabeledHeadPalette(prev => prev.map(item => item.hex === oldHex ? { ...item, hex: newHex } : item));
    if (editorColor === oldHex) {
      setEditorColor(newHex);
    }
  };

  const updateBodyPaletteColor = (oldHex: string, newHex: string) => {
    setBodyPalette(prev => prev.map(c => c === oldHex ? newHex : c));
    setLabeledBodyPalette(prev => prev.map(item => item.hex === oldHex ? { ...item, hex: newHex } : item));
    if (editorColor === oldHex) {
      setEditorColor(newHex);
    }
  };

  const handleExtractPalette = async () => {
    setPaletteLoading(true);
    try {
      if (headRefs.length > 0) {
        const hPal = await invoke<string[]>("extract_palette", { imagesBase64: headRefs, k: SKIN_CONFIG.K_CLUSTERS_HEAD });
        setHeadPalette(hPal);
        const labeledH = classifyHeadPalette(hPal);
        setLabeledHeadPalette(labeledH);

        // Also identify some cool defaults for eyes if possible!
        const sclera = labeledH.find(item => item.label === "Eye Sclera")?.hex;
        const pupil = labeledH.find(item => item.label === "Hair Accessory / Eye Iris")?.hex;
        if (sclera) {
          setEyeLeftColor(sclera);
        }
        if (pupil) {
          setEyeRightColor(pupil);
        }

        try {
          // Call the brand new Rust-side feature classifier for deep structural insights
          const rustReport = await invoke<{
            skin_colors: string[];
            hair_colors: string[];
            eye_colors: string[];
            clothing_colors: string[];
          }>("detect_character_features", { imageBase64: headRefs[0] });
          console.log("Rust Backend Semantic Feature-Detection Report:", rustReport);
        } catch (re) {
          console.warn("Rust feature classification warning:", re);
        }
      }
      if (bodyRefs.length > 0) {
        const bPal = await invoke<string[]>("extract_palette", { imagesBase64: bodyRefs, k: SKIN_CONFIG.K_CLUSTERS_BODY });
        setBodyPalette(bPal);
        setLabeledBodyPalette(classifyBodyPalette(bPal));
      }
    } catch (e) {
      console.error("Extraction failed", e);
    }
    setPaletteLoading(false);
  };

  const handleAutoFillPart = async (part: PartMapping) => {
    const isHeadOrHat = part.id.startsWith("head") || part.id.startsWith("hat");
    const refs = isHeadOrHat ? headRefs : bodyRefs;
    const palette = isHeadOrHat ? headPalette : bodyPalette;

    if (refs.length === 0) {
      alert(`Please upload at least one ${isHeadOrHat ? "head" : "body"} reference image first.`);
      return;
    }
    if (palette.length === 0) {
      alert(`Please extract the ${isHeadOrHat ? "head" : "body"} palette first.`);
      return;
    }

    setAutofilling(true);
    try {
      const refImg = refs[0];
      const croppedBase64 = await invoke<string>("process_crop", {
        imageBase64: refImg,
        targetW: part.w,
        targetH: part.h,
        palette: palette,
      });

      const img = new Image();
      img.onload = () => {
        if (skinCanvasRef.current && editorCanvasRef.current) {
          const sCtx = skinCanvasRef.current.getContext('2d');
          const eCtx = editorCanvasRef.current.getContext('2d');
          if (sCtx && eCtx) {
            sCtx.drawImage(img, part.tx, part.ty);
            if (activeTab === UI_CONFIG.TABS.GUIDED_EDITOR) {
              eCtx.clearRect(0, 0, editorCanvasRef.current.width, editorCanvasRef.current.height);
              eCtx.drawImage(img, 0, 0);
            } else {
              eCtx.drawImage(img, part.tx, part.ty);
            }
            updateViewerSkin();
            setGeneratedParts(prev => ({ ...prev, [part.id]: croppedBase64 }));
          }
        }
      };
      img.src = croppedBase64;
    } catch (e) {
      console.error("Auto fill failed:", e);
    } finally {
      setAutofilling(false);
    }
  };

  const handleAutoFillGroup = async () => {
    const currentPrefix = PART_GROUPS.find(g => PARTS[guidedStep].id.startsWith(g.prefix))?.prefix || "";
    if (!currentPrefix) return;

    const isHeadOrHat = currentPrefix.startsWith("head") || currentPrefix.startsWith("hat");
    const refs = isHeadOrHat ? headRefs : bodyRefs;
    const palette = isHeadOrHat ? headPalette : bodyPalette;

    if (refs.length === 0) {
      alert(`Please upload at least one ${isHeadOrHat ? "head" : "body"} reference image first.`);
      return;
    }
    if (palette.length === 0) {
      alert(`Please extract the ${isHeadOrHat ? "head" : "body"} palette first.`);
      return;
    }

    setAutofilling(true);
    try {
      const refImg = refs[0];
      const groupParts = PARTS.filter(p => p.id.startsWith(currentPrefix));
      const skinCanvas = skinCanvasRef.current;
      const sCtx = skinCanvas?.getContext('2d');
      if (!skinCanvas || !sCtx) return;

      const newGeneratedParts = { ...generatedParts };

      for (const part of groupParts) {
        const croppedBase64 = await invoke<string>("process_crop", {
          imageBase64: refImg,
          targetW: part.w,
          targetH: part.h,
          palette: palette,
        });

        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            sCtx.drawImage(img, part.tx, part.ty);
            newGeneratedParts[part.id] = croppedBase64;
            resolve();
          };
          img.src = croppedBase64;
        });
      }

      setGeneratedParts(newGeneratedParts);

      // Refresh the editor canvas for the *current* guided step
      const currentPart = PARTS[guidedStep];
      const currentCrop = newGeneratedParts[currentPart.id];
      if (currentCrop && editorCanvasRef.current) {
        const eCtx = editorCanvasRef.current.getContext('2d');
        if (eCtx) {
          const img = new Image();
          img.onload = () => {
            eCtx.clearRect(0, 0, editorCanvasRef.current!.width, editorCanvasRef.current!.height);
            eCtx.drawImage(img, 0, 0);
            updateViewerSkin();
          };
          img.src = currentCrop;
        }
      } else {
        updateViewerSkin();
      }
    } catch (err) {
      console.error(err);
      alert("Error auto-filling group: " + err);
    } finally {
      setAutofilling(false);
    }
  };

  const handleAutoFillAll = async () => {
    if (headRefs.length === 0 && bodyRefs.length === 0) {
      alert("Please upload at least one head reference or body reference image first.");
      return;
    }
    setAutofilling(true);
    try {
      const updatedParts: Record<string, string> = { ...generatedParts };

      for (const part of PARTS) {
        const isHeadOrHat = part.id.startsWith("head") || part.id.startsWith("hat");
        const refs = isHeadOrHat ? headRefs : bodyRefs;
        const palette = isHeadOrHat ? headPalette : bodyPalette;

        if (refs.length > 0 && palette.length > 0) {
          const refImg = refs[0];
          try {
            const croppedBase64 = await invoke<string>("process_crop", {
              imageBase64: refImg,
              targetW: part.w,
              targetH: part.h,
              palette: palette,
            });
            updatedParts[part.id] = croppedBase64;

            const img = new Image();
            await new Promise<void>((resolve) => {
              img.onload = () => {
                if (skinCanvasRef.current) {
                  const sCtx = skinCanvasRef.current.getContext('2d');
                  if (sCtx) {
                    sCtx.drawImage(img, part.tx, part.ty);
                  }
                }
                resolve();
              };
              img.src = croppedBase64;
            });
          } catch (err) {
            console.error(`Failed to autofill part ${part.id}`, err);
          }
        }
      }

      setGeneratedParts(updatedParts);
      updateViewerSkin();
    } finally {
      setAutofilling(false);
    }
  };

  const removeHeadRef = (index: number) => {
    setHeadRefs(prev => prev.filter((_, i) => i !== index));
  };

  const removeBodyRef = (index: number) => {
    setBodyRefs(prev => prev.filter((_, i) => i !== index));
  };

  const handleDownload = async () => {
    if (skinCanvasRef.current) {
      try {
        const dataUrl = skinCanvasRef.current.toDataURL(SKIN_CONFIG.EXPORT_MIME_TYPE);
        const filePath = await save({
          filters: [{
            name: 'PNG Image',
            extensions: ['png']
          }],
          defaultPath: SKIN_CONFIG.DEFAULT_EXPORT_FILENAME
        });

        if (filePath) {
          await invoke('save_skin_to_file', { filePath, imageBase64: dataUrl });
        }
      } catch (err) {
        console.error("Failed to save skin:", err);
      }
    }
  };

  return (
    <div className="app-container">
      {/* LEFT COLUMN: Editor & Palette */}
      <div className="column editor-col">
        <div className="header">
          <h1>Minecraft Skin Gen</h1>
          <p>K-Means Pixelization & Assembly</p>
        </div>

        {/* Express Mode Wizard Tracker */}
        <div style={{
          background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.08) 0%, rgba(168, 85, 247, 0.03) 100%)',
          border: '1px solid var(--border-glass)',
          borderRadius: '8px',
          padding: '12px',
          marginBottom: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#818cf8' }}>
              ⚡ Express Generation Wizard
            </span>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
              {headRefs.length > 0 || bodyRefs.length > 0
                ? (headPalette.length > 0
                  ? (Object.keys(generatedParts).length > 0 ? "Step 4: Refine & Export" : "Step 3: Generate Skin")
                  : "Step 2: Detect Attributes")
                : "Step 1: Upload References"}
            </span>
          </div>

          {/* Progress indicators */}
          <div style={{ display: 'flex', gap: '4px', height: '4px' }}>
            <div style={{ flex: 1, borderRadius: '2px', background: (headRefs.length > 0 || bodyRefs.length > 0) ? 'var(--primary)' : 'rgba(255,255,255,0.1)' }} />
            <div style={{ flex: 1, borderRadius: '2px', background: (headPalette.length > 0) ? 'var(--primary)' : 'rgba(255,255,255,0.1)' }} />
            <div style={{ flex: 1, borderRadius: '2px', background: (Object.keys(generatedParts).length > 0) ? 'var(--primary)' : 'rgba(255,255,255,0.1)' }} />
          </div>

          <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)', lineHeight: '1.4' }}>
            {!(headRefs.length > 0 || bodyRefs.length > 0) && (
              <><strong>Upload</strong> references (drag and drop face/body images) to let our AI scan the character structure.</>
            )}
            {(headRefs.length > 0 || bodyRefs.length > 0) && headPalette.length === 0 && (
              <>Excellent! Now click <strong>Extract Palettes</strong> below to scan details like hair/eye colors.</>
            )}
            {headPalette.length > 0 && Object.keys(generatedParts).length === 0 && (
              <>Ready! Click <strong>Auto-Generate Full Skin</strong> to render customized texture maps onto the 3D model.</>
            )}
            {Object.keys(generatedParts).length > 0 && (
              <>Complete! Select <strong>Guided</strong> or <strong>Overview</strong> tabs to touch up individual pixels, or click the download icons!</>
            )}
          </p>
        </div>

        <div className="tabs">
          <button className={`tab-btn ${activeTab === UI_CONFIG.TABS.PALETTE ? 'active' : ''}`} onClick={() => setActiveTab(UI_CONFIG.TABS.PALETTE)}>
            <Palette size={UI_CONFIG.ICON_SIZE_TABS} /> 1. Palette
          </button>
          <button className={`tab-btn ${activeTab === UI_CONFIG.TABS.GUIDED_EDITOR ? 'active' : ''}`} onClick={() => setActiveTab(UI_CONFIG.TABS.GUIDED_EDITOR)}>
            <Wand2 size={UI_CONFIG.ICON_SIZE_TABS} /> 2. Guided
          </button>
          <button className={`tab-btn ${activeTab === UI_CONFIG.TABS.FREEHAND_EDITOR ? 'active' : ''}`} onClick={() => setActiveTab(UI_CONFIG.TABS.FREEHAND_EDITOR)}>
            <Edit3 size={UI_CONFIG.ICON_SIZE_TABS} /> 3. Overview
          </button>
        </div>

        <div className="scroll-content" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {activeTab === UI_CONFIG.TABS.PALETTE && (
            <div className="palette-section" style={{ position: 'relative' }}>
              {paletteLoading && (
                <div className="loading-overlay">
                  <RefreshCw className="animate-spin" size={UI_CONFIG.ICON_SIZE_LOADING} />
                  <p>Analyzing colors...</p>
                </div>
              )}
              <h3>Head References</h3>
              <label className="upload-box" style={{ padding: UI_CONFIG.UPLOAD_BOX_PADDING }}>
                <input type="file" multiple accept="image/*" onChange={(e) => {
                  Array.from(e.target.files || []).forEach(f => {
                    const r = new FileReader();
                    r.onload = () => setHeadRefs(p => [...p, r.result as string]);
                    r.readAsDataURL(f);
                  });
                }} style={{ display: 'none' }} />
                <Upload className="icon" size={UI_CONFIG.ICON_SIZE_UPLOAD} style={{ margin: '0 auto 8px' }} />
                <p>Drop head images ({headRefs.length})</p>
              </label>

              {headRefs.length > 0 && (
                <div className="ref-images">
                  {headRefs.map((src, idx) => (
                    <div key={idx} className="ref-image-item">
                      <img src={src} alt={`Head ref ${idx}`} />
                      <button className="remove-ref-btn" onClick={() => removeHeadRef(idx)}>
                        <X size={UI_CONFIG.ICON_SIZE_X} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="head-palette-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <h4 style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>Eyes & Head Palette</h4>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                  {/* Eye Colors */}
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border-glass)' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Eyes:</span>
                    <input
                      type="color"
                      value={eyeLeftColor}
                      onChange={(e) => setEyeLeftColor(e.target.value)}
                      className="eye-picker"
                      title="Left Eye Color"
                    />
                    <input
                      type="color"
                      value={eyeRightColor}
                      onChange={(e) => setEyeRightColor(e.target.value)}
                      className="eye-picker"
                      title="Right Eye Color"
                    />
                  </div>

                  {/* Extracted Head Swatches */}
                  {headPalette.map(c => (
                    <div key={c} className="swatch" style={{ backgroundColor: c }} title={c} />
                  ))}
                </div>

                {labeledHeadPalette.length > 0 && (
                  <div style={{ marginTop: '12px' }}>
                    <h5 style={{ margin: '0 0 6px 0', fontSize: '12px', color: 'var(--text-muted)' }}>Character Head Attributes</h5>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '8px' }}>
                      {labeledHeadPalette.map((item, idx) => (
                        <div key={idx} style={{
                          background: 'rgba(255, 255, 255, 0.02)',
                          border: '1px solid var(--border-glass)',
                          borderRadius: '6px',
                          padding: '8px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '10px', fontWeight: 'bold', color: '#a5b4fc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '85px' }} title={item.label}>
                              {item.label}
                            </span>
                            <span style={{
                              fontSize: '8px',
                              padding: '1px 3px',
                              borderRadius: '3px',
                              background: item.confidence === 'high' ? 'rgba(34, 197, 94, 0.12)' : item.confidence === 'medium' ? 'rgba(234, 179, 8, 0.12)' : 'rgba(148, 163, 184, 0.12)',
                              color: item.confidence === 'high' ? '#4ade80' : item.confidence === 'medium' ? '#fde047' : '#cbd5e1'
                            }}>
                              {item.confidence}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <input
                              type="color"
                              value={item.hex}
                              onChange={(e) => updateHeadPaletteColor(item.hex, e.target.value)}
                              style={{
                                width: '22px',
                                height: '22px',
                                border: 'none',
                                borderRadius: '4px',
                                background: 'none',
                                cursor: 'pointer'
                              }}
                            />
                            <span style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--text-main)' }}>{item.hex}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <h3>Body References</h3>
              <label className="upload-box" style={{ padding: UI_CONFIG.UPLOAD_BOX_PADDING }}>
                <input type="file" multiple accept="image/*" onChange={(e) => {
                  Array.from(e.target.files || []).forEach(f => {
                    const r = new FileReader();
                    r.onload = () => setBodyRefs(p => [...p, r.result as string]);
                    r.readAsDataURL(f);
                  });
                }} style={{ display: 'none' }} />
                <Upload className="icon" size={UI_CONFIG.ICON_SIZE_UPLOAD} style={{ margin: '0 auto 8px' }} />
                <p>Drop body images ({bodyRefs.length})</p>
              </label>

              {bodyRefs.length > 0 && (
                <div className="ref-images">
                  {bodyRefs.map((src, idx) => (
                    <div key={idx} className="ref-image-item">
                      <img src={src} alt={`Body ref ${idx}`} />
                      <button className="remove-ref-btn" onClick={() => removeBodyRef(idx)}>
                        <X size={UI_CONFIG.ICON_SIZE_X} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {bodyPalette.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="swatches">
                    {bodyPalette.map(c => <div key={c} className="swatch" style={{ backgroundColor: c }} title={c} />)}
                  </div>

                  {labeledBodyPalette.length > 0 && (
                    <div style={{ marginTop: '12px' }}>
                      <h5 style={{ margin: '0 0 6px 0', fontSize: '12px', color: 'var(--text-muted)' }}>Character Body Attributes</h5>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '8px' }}>
                        {labeledBodyPalette.map((item, idx) => (
                          <div key={idx} style={{
                            background: 'rgba(255, 255, 255, 0.02)',
                            border: '1px solid var(--border-glass)',
                            borderRadius: '6px',
                            padding: '8px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px'
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '10px', fontWeight: 'bold', color: '#a5b4fc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '85px' }} title={item.label}>
                                {item.label}
                              </span>
                              <span style={{
                                fontSize: '8px',
                                padding: '1px 3px',
                                borderRadius: '3px',
                                background: item.confidence === 'high' ? 'rgba(34, 197, 94, 0.12)' : item.confidence === 'medium' ? 'rgba(234, 179, 8, 0.12)' : 'rgba(148, 163, 184, 0.12)',
                                color: item.confidence === 'high' ? '#4ade80' : item.confidence === 'medium' ? '#fde047' : '#cbd5e1'
                              }}>
                                {item.confidence}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <input
                                type="color"
                                value={item.hex}
                                onChange={(e) => updateBodyPaletteColor(item.hex, e.target.value)}
                                style={{
                                  width: '22px',
                                  height: '22px',
                                  border: 'none',
                                  borderRadius: '4px',
                                  background: 'none',
                                  cursor: 'pointer'
                                }}
                              />
                              <span style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--text-main)' }}>{item.hex}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: "flex", gap: "10px", marginTop: "15px" }}>
                <button className="btn" style={{ flex: 1 }} onClick={handleExtractPalette} disabled={paletteLoading || (headRefs.length === 0 && bodyRefs.length === 0)}>
                  {paletteLoading ? <RefreshCw className="animate-spin" /> : <Palette size={16} style={{ marginRight: '6px' }} />}
                  {paletteLoading ? "Extracting..." : "Extract Palettes"}
                </button>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={handleAutoFillAll} disabled={autofilling || (headPalette.length === 0 && bodyPalette.length === 0)}>
                  {autofilling ? <RefreshCw className="animate-spin" /> : <Wand2 size={16} style={{ marginRight: '6px' }} />}
                  {autofilling ? "Auto-generating..." : "Auto-Generate Full Skin"}
                </button>
              </div>

            </div>
          )}

          {activeTab === UI_CONFIG.TABS.GUIDED_EDITOR && (
            <div className="palette-section">
              <div className="step-info">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <p style={{ margin: 0, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700, fontSize: '10px', color: 'var(--primary)' }}>Step {guidedStep + 1} of {PARTS.length}</p>
                    <h3>{PARTS[guidedStep].label}</h3>
                  </div>
                </div>
                <div className="guided-progress">
                  <div className="guided-progress-bar" style={{ width: `${((guidedStep + 1) / PARTS.length) * 100}%` }} />
                </div>
              </div>

              {/* Group & Face Selector Panel */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid var(--border-glass)',
                borderRadius: '8px',
                padding: '12px',
                marginBottom: '15px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>Studio Group</span>
                </div>
                <select 
                  className="eye-picker" 
                  style={{ 
                    width: '100%', 
                    padding: '8px', 
                    borderRadius: '6px', 
                    background: 'rgba(0,0,0,0.3)', 
                    color: 'white', 
                    border: '1px solid var(--border-glass)' 
                  }}
                  value={PART_GROUPS.find(g => PARTS[guidedStep].id.startsWith(g.prefix))?.prefix || ""}
                  onChange={(e) => {
                    const prefix = e.target.value;
                    const firstPartIdx = PARTS.findIndex(p => p.id.startsWith(prefix));
                    if (firstPartIdx !== -1) {
                      setGuidedStep(firstPartIdx);
                    }
                  }}
                >
                  {PART_GROUPS.map(g => (
                    <option key={g.prefix} value={g.prefix}>{g.label}</option>
                  ))}
                </select>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>Faces</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '4px' }}>
                  {PARTS.filter(p => p.id.startsWith(PART_GROUPS.find(g => PARTS[guidedStep].id.startsWith(g.prefix))?.prefix || ""))
                    .map(p => {
                      const idx = PARTS.findIndex(part => part.id === p.id);
                      const isSelected = idx === guidedStep;
                      const isFilled = !!generatedParts[p.id];
                      let faceLabel = p.label.split(" - ")[1] || p.label;
                      // Shorten labels (e.g. "Front" -> "FR", "Bottom" -> "BT") to fit perfectly in 6 columns
                      const labelMap: Record<string, string> = {
                        "Top": "TOP", "Bottom": "BTM", "Right": "REG", "Front": "FRN", "Left": "LFT", "Back": "BCK"
                      };
                      const displayLabel = labelMap[faceLabel] || faceLabel.substring(0, 3).toUpperCase();
                      return (
                        <button
                          key={p.id}
                          className="btn"
                          style={{
                            padding: '6px 2px',
                            fontSize: '9px',
                            fontWeight: isSelected ? 'bold' : 'normal',
                            background: isSelected ? 'var(--primary)' : 'rgba(255,255,255,0.03)',
                            border: isSelected ? '1px solid white' : '1px solid var(--border-glass)',
                            borderRadius: '4px',
                            position: 'relative',
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                          onClick={() => setGuidedStep(idx)}
                          title={p.label}
                        >
                          {displayLabel}
                          {isFilled && (
                            <span style={{
                              position: 'absolute',
                              top: '2px',
                              right: '2px',
                              width: '4px',
                              height: '4px',
                              background: '#4ade80',
                              borderRadius: '50%'
                            }} />
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>

              <div className="control-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Colors & Tools</span>
                  <div style={{ display: 'flex', gap: '2px', background: 'rgba(255,255,255,0.05)', padding: '2px', borderRadius: '6px', border: '1px solid var(--border-glass)' }}>
                    <button
                      className={`tool-btn ${activeTool === "pencil" ? "active" : ""}`}
                      style={{
                        padding: '4px 6px',
                        background: activeTool === "pencil" ? "var(--primary)" : "transparent",
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      onClick={() => setActiveTool("pencil")}
                      title="Pencil"
                    >
                      <Edit3 size={11} />
                    </button>
                    <button
                      className={`tool-btn ${activeTool === "fill" ? "active" : ""}`}
                      style={{
                        padding: '4px 6px',
                        background: activeTool === "fill" ? "var(--primary)" : "transparent",
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      onClick={() => setActiveTool("fill")}
                      title="Flood Fill"
                    >
                      <PaintBucket size={11} />
                    </button>
                    <button
                      className={`tool-btn ${activeTool === "eyedropper" ? "active" : ""}`}
                      style={{
                        padding: '4px 6px',
                        background: activeTool === "eyedropper" ? "var(--primary)" : "transparent",
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      onClick={() => setActiveTool("eyedropper")}
                      title="Eyedropper"
                    >
                      <Pipette size={11} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '4px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                      onClick={() => handleAutoFillPart(PARTS[guidedStep])}
                      disabled={autofilling || (PARTS[guidedStep].id.startsWith("head") || PARTS[guidedStep].id.startsWith("hat") ? headRefs.length === 0 : bodyRefs.length === 0)}
                      title="Generates a customized pixel pattern for this single face of the current part based on extracted colors"
                    >
                      <Wand2 size={11} />
                      Face
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '4px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                      onClick={handleAutoFillGroup}
                      disabled={autofilling || (PARTS[guidedStep].id.startsWith("head") || PARTS[guidedStep].id.startsWith("hat") ? headRefs.length === 0 : bodyRefs.length === 0)}
                      title="Generates customized pixel patterns for all 6 faces of this body part group"
                    >
                      <Wand2 size={11} />
                      Group
                    </button>
                  </div>
                </div>
                <div className="swatches">
                  <div
                    className={`swatch ${editorColor === SKIN_CONFIG.DEFAULT_EDITOR_COLOR ? 'selected' : ''}`}
                    style={{ background: `repeating-conic-gradient(#808080 0% 25%, transparent 0% 50%) 50% / 10px 10px` }}
                    onClick={() => setEditorColor(SKIN_CONFIG.DEFAULT_EDITOR_COLOR)}
                    title="Eraser"
                  />
                  {[...headPalette, ...bodyPalette].map(c => (
                    <div
                      key={c}
                      className={`swatch ${editorColor === c ? 'selected' : ''}`}
                      style={{ backgroundColor: c }}
                      onClick={() => setEditorColor(c)}
                    />
                  ))}
                </div>
              </div>

              <div className="canvas-container-guided">
                <canvas
                  ref={editorCanvasRef}
                  width={PARTS[guidedStep].w}
                  height={PARTS[guidedStep].h}
                  style={{ width: '100%', height: '100%', imageRendering: 'pixelated', cursor: 'crosshair' }}
                  onMouseDown={(e) => { pushStateToUndo(); setIsDrawing(true); paintPixel(e, true); }}
                  onMouseMove={(e) => isDrawing && paintPixel(e, true)}
                  onMouseUp={() => setIsDrawing(false)}
                  onMouseLeave={() => setIsDrawing(false)}
                />
              </div>

              <div className="guided-nav">
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setGuidedStep(s => Math.max(0, s - 1))} disabled={guidedStep === 0}>
                  <ChevronLeft size={18} /> Previous
                </button>
                <button className="btn" style={{ flex: 1 }} onClick={() => {
                  if (guidedStep === PARTS.length - 1) {
                    setActiveTab(UI_CONFIG.TABS.FREEHAND_EDITOR);
                  } else {
                    setGuidedStep(s => s + 1);
                  }
                }}>
                  {guidedStep === PARTS.length - 1 ? "Finish & Overview" : "Next Face"} <ChevronRight size={18} />
                </button>
              </div>
            </div>
          )}

          {activeTab === UI_CONFIG.TABS.FREEHAND_EDITOR && (
            <div className="palette-section">
              <div className="control-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label>Full Editor</label>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.05)', padding: '4px 10px', borderRadius: '20px', border: '1px solid var(--border-glass)' }}>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Outer Layer</span>
                      <button
                        onClick={() => setShowOuterLayer(!showOuterLayer)}
                        style={{
                          width: '32px',
                          height: '18px',
                          borderRadius: '10px',
                          background: showOuterLayer ? 'var(--primary)' : '#444',
                          border: 'none',
                          position: 'relative',
                          cursor: 'pointer',
                          transition: 'background 0.3s'
                        }}
                      >
                        <div style={{
                          width: '14px',
                          height: '14px',
                          borderRadius: '50%',
                          background: 'white',
                          position: 'absolute',
                          top: '2px',
                          left: showOuterLayer ? '16px' : '2px',
                          transition: 'left 0.3s'
                        }} />
                      </button>
                    </div>
                    <button className="btn btn-secondary" style={{ padding: '4px 12px', fontSize: '11px', borderRadius: '20px' }} onClick={handleLoadSkin}>
                      Load Skin File
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', marginTop: '12px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Tools & Brushes</span>
                  <div style={{ display: 'flex', gap: '4px', background: 'rgba(255,255,255,0.05)', padding: '2px', borderRadius: '6px', border: '1px solid var(--border-glass)' }}>
                    <button
                      className={`tool-btn ${activeTool === "pencil" ? "active" : ""}`}
                      style={{
                        padding: '4px 8px',
                        background: activeTool === "pencil" ? "var(--primary)" : "transparent",
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      onClick={() => setActiveTool("pencil")}
                      title="Pencil"
                    >
                      <Edit3 size={11} />
                    </button>
                    <button
                      className={`tool-btn ${activeTool === "fill" ? "active" : ""}`}
                      style={{
                        padding: '4px 8px',
                        background: activeTool === "fill" ? "var(--primary)" : "transparent",
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      onClick={() => setActiveTool("fill")}
                      title="Flood Fill"
                    >
                      <PaintBucket size={11} />
                    </button>
                    <button
                      className={`tool-btn ${activeTool === "eyedropper" ? "active" : ""}`}
                      style={{
                        padding: '4px 8px',
                        background: activeTool === "eyedropper" ? "var(--primary)" : "transparent",
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      onClick={() => setActiveTool("eyedropper")}
                      title="Eyedropper"
                    >
                      <Pipette size={11} />
                    </button>
                  </div>
                </div>
                <div className="swatches" style={{ marginBottom: '8px' }}>
                  <div
                    className={`swatch ${editorColor === SKIN_CONFIG.DEFAULT_EDITOR_COLOR ? 'selected' : ''}`}
                    style={{ background: `repeating-conic-gradient(#808080 0% 25%, transparent 0% 50%) 50% / 10px 10px` }}
                    onClick={() => setEditorColor(SKIN_CONFIG.DEFAULT_EDITOR_COLOR)}
                  />
                  {[...headPalette, ...bodyPalette].map(c => (
                    <div
                      key={c}
                      className={`swatch ${editorColor === c ? 'selected' : ''}`}
                      style={{ backgroundColor: c }}
                      onClick={() => setEditorColor(c)}
                    />
                  ))}
                </div>
              </div>

              <div className="control-group">
                <div style={{ position: 'relative', width: '100%', aspectRatio: '1/1', background: `repeating-conic-gradient(rgba(255,255,255,0.03) 0% 25%, transparent 0% 50%) 50% / ${UI_CONFIG.GRID_PATTERN_SIZE} ${UI_CONFIG.GRID_PATTERN_SIZE}`, borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-glass)' }}>
                  <canvas
                    ref={editorCanvasRef}
                    width={SKIN_CONFIG.DIMENSIONS}
                    height={SKIN_CONFIG.DIMENSIONS}
                    style={{ width: '100%', height: '100%', imageRendering: 'pixelated', cursor: 'crosshair' }}
                    onMouseDown={(e) => { pushStateToUndo(); setIsDrawing(true); paintPixel(e); }}
                    onMouseMove={(e) => { updateHoveredPart(e); if (isDrawing) paintPixel(e); }}
                    onMouseUp={() => setIsDrawing(false)}
                    onMouseLeave={() => { setIsDrawing(false); setHoveredPart(null); }}
                  />
                </div>
                <div style={{ minHeight: '24px', marginTop: '8px', padding: '8px', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '6px', border: '1px solid var(--primary)' }}>
                  {hoveredPart ? (
                    <div style={{ fontSize: '13px', color: '#a5b4fc', fontWeight: '700', textAlign: 'center' }}>
                      <Edit3 size={UI_CONFIG.ICON_SIZE_X} style={{ marginRight: '6px' }} /> {hoveredPart}
                    </div>
                  ) : (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center' }}>
                      Hover over the canvas to see part labels
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {Object.keys(generatedParts).length > 0 && (
          <button className="btn" onClick={handleDownload} style={{ marginTop: 'auto' }}>
            <Download size={UI_CONFIG.ICON_SIZE_ACTION} /> Download Skin
          </button>
        )}
      </div>

      {/* MIDDLE COLUMN: Our Skin Preview */}
      <div className="column skin-col">
        <div className="col-header">
          <Edit3 size={14} color="#a5b4fc" />
          <h2>Skin</h2>
        </div>
        <div className="viewer-container" ref={viewerContainerRef}>
          {/* SkinViewer canvas will be appended here */}
        </div>
        <canvas ref={skinCanvasRef} width={SKIN_CONFIG.DIMENSIONS} height={SKIN_CONFIG.DIMENSIONS} style={{ display: 'none' }} />
      </div>

      {/* RIGHT COLUMN: Feinberg Template Preview */}
      <div className="column template-col">
        <div className="col-header">
          <Palette size={14} color="#a5b4fc" />
          <h2>Ref</h2>
        </div>
        <div className="viewer-container" ref={templateViewerContainerRef}>
          {/* SkinViewer canvas will be appended here */}
        </div>
      </div>
    </div>
  );
}

export default App;
