import { useState, useRef, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { Upload, Download, RefreshCw, Palette, Edit3, X, ChevronLeft, ChevronRight, Wand2 } from "lucide-react";
import "./App.css";
import { SkinViewer, IdleAnimation } from "skinview3d";
import feinbergTemplate from "./assets/feinberg.png";

import { SKIN_CONFIG, UI_CONFIG } from "./constants/config";
import { PARTS } from "./constants/parts";

function App() {
  const [activeTab, setActiveTab] = useState<typeof UI_CONFIG.TABS[keyof typeof UI_CONFIG.TABS]>(UI_CONFIG.TABS.PALETTE);
  const [headRefs, setHeadRefs] = useState<string[]>([]);
  const [bodyRefs, setBodyRefs] = useState<string[]>([]);
  const [headPalette, setHeadPalette] = useState<string[]>([]);
  const [bodyPalette, setBodyPalette] = useState<string[]>([]);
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



  const paintPixel = (e: React.MouseEvent<HTMLCanvasElement>, isGuided: boolean = false) => {
    if (!editorCanvasRef.current || !skinCanvasRef.current) return;

    const rect = editorCanvasRef.current.getBoundingClientRect();
    let x, y;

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

  const handleExtractPalette = async () => {
    setPaletteLoading(true);
    try {
      if (headRefs.length > 0) {
        const hPal = await invoke<string[]>("extract_palette", { imagesBase64: headRefs, k: SKIN_CONFIG.K_CLUSTERS_HEAD });
        setHeadPalette(hPal);
      }
      if (bodyRefs.length > 0) {
        const bPal = await invoke<string[]>("extract_palette", { imagesBase64: bodyRefs, k: SKIN_CONFIG.K_CLUSTERS_BODY });
        setBodyPalette(bPal);
      }
    } catch (e) {
      console.error("Extraction failed", e);
    }
    setPaletteLoading(false);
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
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {/* Eye Colors */}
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

                  {/* Extracted Head Swatches */}
                  {headPalette.map(c => (
                    <div key={c} className="swatch" style={{ backgroundColor: c }} title={c} />
                  ))}
                </div>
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
                <div className="swatches">
                  {bodyPalette.map(c => <div key={c} className="swatch" style={{ backgroundColor: c }} title={c} />)}
                </div>
              )}

              <button className="btn" onClick={handleExtractPalette} disabled={paletteLoading || (headRefs.length === 0 && bodyRefs.length === 0)}>
                {paletteLoading ? <RefreshCw className="animate-spin" /> : null}
                {paletteLoading ? "Extracting..." : "Extract Palettes"}
              </button>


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

              <div className="control-group">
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
                  onMouseDown={(e) => { setIsDrawing(true); paintPixel(e, true); }}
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
                    onMouseDown={(e) => { setIsDrawing(true); paintPixel(e); }}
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
