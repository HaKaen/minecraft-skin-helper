import { useState, useRef, useEffect, ChangeEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import ReactCrop, { type Crop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { Upload, Crop as CropIcon, Download, RefreshCw, Palette, Edit3 } from "lucide-react";
import "./App.css";
import { SkinViewer, IdleAnimation } from "skinview3d";

const PARTS = [
  // Head
  { id: "head_top", label: "Head - Top", w: 8, h: 8, tx: 8, ty: 0 },
  { id: "head_bottom", label: "Head - Bottom", w: 8, h: 8, tx: 16, ty: 0 },
  { id: "head_right", label: "Head - Right", w: 8, h: 8, tx: 0, ty: 8 },
  { id: "head_front", label: "Head - Front", w: 8, h: 8, tx: 8, ty: 8 },
  { id: "head_left", label: "Head - Left", w: 8, h: 8, tx: 16, ty: 8 },
  { id: "head_back", label: "Head - Back", w: 8, h: 8, tx: 24, ty: 8 },
  // Torso
  { id: "torso_top", label: "Torso - Top", w: 8, h: 4, tx: 20, ty: 16 },
  { id: "torso_bottom", label: "Torso - Bottom", w: 8, h: 4, tx: 28, ty: 16 },
  { id: "torso_right", label: "Torso - Right", w: 4, h: 12, tx: 16, ty: 20 },
  { id: "torso_front", label: "Torso - Front", w: 8, h: 12, tx: 20, ty: 20 },
  { id: "torso_left", label: "Torso - Left", w: 4, h: 12, tx: 28, ty: 20 },
  { id: "torso_back", label: "Torso - Back", w: 8, h: 12, tx: 32, ty: 20 },
  // Right Arm
  { id: "arm_right_top", label: "Right Arm - Top", w: 4, h: 4, tx: 44, ty: 16 },
  { id: "arm_right_bottom", label: "Right Arm - Bottom", w: 4, h: 4, tx: 48, ty: 16 },
  { id: "arm_right_right", label: "Right Arm - Right", w: 4, h: 12, tx: 40, ty: 20 },
  { id: "arm_right_front", label: "Right Arm - Front", w: 4, h: 12, tx: 44, ty: 20 },
  { id: "arm_right_left", label: "Right Arm - Left", w: 4, h: 12, tx: 48, ty: 20 },
  { id: "arm_right_back", label: "Right Arm - Back", w: 4, h: 12, tx: 52, ty: 20 },
  // Right Leg
  { id: "leg_right_top", label: "Right Leg - Top", w: 4, h: 4, tx: 4, ty: 16 },
  { id: "leg_right_bottom", label: "Right Leg - Bottom", w: 4, h: 4, tx: 8, ty: 16 },
  { id: "leg_right_right", label: "Right Leg - Right", w: 4, h: 12, tx: 0, ty: 20 },
  { id: "leg_right_front", label: "Right Leg - Front", w: 4, h: 12, tx: 4, ty: 20 },
  { id: "leg_right_left", label: "Right Leg - Left", w: 4, h: 12, tx: 8, ty: 20 },
  { id: "leg_right_back", label: "Right Leg - Back", w: 4, h: 12, tx: 12, ty: 20 },
  // Left Arm
  { id: "arm_left_top", label: "Left Arm - Top", w: 4, h: 4, tx: 36, ty: 48 },
  { id: "arm_left_bottom", label: "Left Arm - Bottom", w: 4, h: 4, tx: 40, ty: 48 },
  { id: "arm_left_right", label: "Left Arm - Right", w: 4, h: 12, tx: 32, ty: 52 },
  { id: "arm_left_front", label: "Left Arm - Front", w: 4, h: 12, tx: 36, ty: 52 },
  { id: "arm_left_left", label: "Left Arm - Left", w: 4, h: 12, tx: 40, ty: 52 },
  { id: "arm_left_back", label: "Left Arm - Back", w: 4, h: 12, tx: 44, ty: 52 },
  // Left Leg
  { id: "leg_left_top", label: "Left Leg - Top", w: 4, h: 4, tx: 20, ty: 48 },
  { id: "leg_left_bottom", label: "Left Leg - Bottom", w: 4, h: 4, tx: 24, ty: 48 },
  { id: "leg_left_right", label: "Left Leg - Right", w: 4, h: 12, tx: 16, ty: 52 },
  { id: "leg_left_front", label: "Left Leg - Front", w: 4, h: 12, tx: 20, ty: 52 },
  { id: "leg_left_left", label: "Left Leg - Left", w: 4, h: 12, tx: 24, ty: 52 },
  { id: "leg_left_back", label: "Left Leg - Back", w: 4, h: 12, tx: 28, ty: 52 },
];

function App() {
  const [imgSrc, setImgSrc] = useState("");
  const [crop, setCrop] = useState<Crop>();
  const [selectedPartId, setSelectedPartId] = useState(PARTS[0].id);
  const [paletteTarget, setPaletteTarget] = useState<"head" | "body" | "both">("both");
  const [loading, setLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<"palette" | "mapping" | "editor">("palette");
  const [headRefs, setHeadRefs] = useState<string[]>([]);
  const [bodyRefs, setBodyRefs] = useState<string[]>([]);
  const [headPalette, setHeadPalette] = useState<string[]>([]);
  const [bodyPalette, setBodyPalette] = useState<string[]>([]);
  const [paletteLoading, setPaletteLoading] = useState(false);

  const [editorColor, setEditorColor] = useState<string>("transparent");
  const [isDrawing, setIsDrawing] = useState(false);
  const editorCanvasRef = useRef<HTMLCanvasElement>(null);

  const imgRef = useRef<HTMLImageElement>(null);
  const skinCanvasRef = useRef<HTMLCanvasElement>(null);
  const viewerContainerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<SkinViewer | null>(null);

  const [generatedParts, setGeneratedParts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (skinCanvasRef.current) {
      const ctx = skinCanvasRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 64, 64);
      }
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'editor' && editorCanvasRef.current && skinCanvasRef.current) {
      const eCtx = editorCanvasRef.current.getContext('2d');
      if (eCtx) {
        eCtx.clearRect(0, 0, 64, 64);
        eCtx.drawImage(skinCanvasRef.current, 0, 0);
      }
    }
  }, [activeTab, generatedParts]);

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

  const updateViewerSkin = () => {
    if (skinCanvasRef.current && viewerRef.current) {
      const dataUrl = skinCanvasRef.current.toDataURL("image/png");
      viewerRef.current.loadSkin(dataUrl);
    }
  };

  const onSelectFile = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setCrop(undefined);
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        setImgSrc(reader.result?.toString() || "");
      });
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const getCroppedImgBase64 = (): string | null => {
    const image = imgRef.current;
    if (!image || !crop) return null;

    const canvas = document.createElement('canvas');
    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;
    canvas.width = crop.width * scaleX;
    canvas.height = crop.height * scaleY;
    const ctx = canvas.getContext('2d');

    if (!ctx) return null;

    ctx.drawImage(
      image,
      crop.x * scaleX,
      crop.y * scaleY,
      crop.width * scaleX,
      crop.height * scaleY,
      0,
      0,
      crop.width * scaleX,
      crop.height * scaleY
    );

    return canvas.toDataURL('image/png');
  };

  const paintPixel = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!editorCanvasRef.current || !skinCanvasRef.current) return;

    const rect = editorCanvasRef.current.getBoundingClientRect();
    const scaleX = 64 / rect.width;
    const scaleY = 64 / rect.height;

    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    const sCtx = skinCanvasRef.current.getContext('2d');
    const eCtx = editorCanvasRef.current.getContext('2d');

    if (sCtx && eCtx) {
      if (editorColor === 'transparent') {
        sCtx.clearRect(x, y, 1, 1);
        eCtx.clearRect(x, y, 1, 1);
      } else {
        sCtx.fillStyle = editorColor;
        sCtx.fillRect(x, y, 1, 1);
        eCtx.fillStyle = editorColor;
        eCtx.fillRect(x, y, 1, 1);
      }
      updateViewerSkin();
    }
  };

  const handleEditorMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawing(true);
    paintPixel(e);
  };

  const handleEditorMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    paintPixel(e);
  };

  const handleExtractPalette = async () => {
    setPaletteLoading(true);
    try {
      if (headRefs.length > 0) {
        const hPal = await invoke<string[]>("extract_palette", { imagesBase64: headRefs, k: 5 });
        setHeadPalette(hPal);
      }
      if (bodyRefs.length > 0) {
        const bPal = await invoke<string[]>("extract_palette", { imagesBase64: bodyRefs, k: 10 });
        setBodyPalette(bPal);
      }
    } catch (e) {
      console.error("Extraction failed", e);
    }
    setPaletteLoading(false);
  };

  const handleProcessPart = async () => {
    const part = PARTS.find(p => p.id === selectedPartId);
    if (!part || !crop) return;

    const base64 = getCroppedImgBase64();
    if (!base64) return;

    let activePalette: string[] = [];
    if (paletteTarget === "head") activePalette = headPalette;
    if (paletteTarget === "body") activePalette = bodyPalette;
    if (paletteTarget === "both") activePalette = [...headPalette, ...bodyPalette];

    if (activePalette.length === 0) {
      alert("Selected palette is empty! Please extract colors in the Palette tab first.");
      return;
    }

    setLoading(true);
    try {
      const resultBase64 = await invoke<string>("process_crop", {
        imageBase64: base64,
        targetW: part.w,
        targetH: part.h,
        palette: activePalette
      });

      const img = new Image();
      img.onload = () => {
        if (skinCanvasRef.current) {
          const ctx = skinCanvasRef.current.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, part.tx, part.ty);
            updateViewerSkin();
          }
        }
        setGeneratedParts(prev => ({ ...prev, [part.id]: resultBase64 }));
        setLoading(false);
      };
      img.src = resultBase64;
    } catch (e) {
      console.error("Failed to process:", e);
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (skinCanvasRef.current) {
      try {
        const dataUrl = skinCanvasRef.current.toDataURL("image/png");
        const filePath = await save({
          filters: [{
            name: 'PNG Image',
            extensions: ['png']
          }],
          defaultPath: 'skin.png'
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
      <div className="sidebar">
        <div className="header">
          <h1>Minecraft Skin Gen</h1>
          <p>K-Means Pixelization & Assembly</p>
        </div>

        <div className="tabs">
          <button className={`tab-btn ${activeTab === 'palette' ? 'active' : ''}`} onClick={() => setActiveTab('palette')}>
            <Palette size={16} className={activeTab === 'palette' ? '' : 'icon-muted'} /> Palette
          </button>
          <button className={`tab-btn ${activeTab === 'mapping' ? 'active' : ''}`} onClick={() => setActiveTab('mapping')}>
            <CropIcon size={16} className={activeTab === 'mapping' ? '' : 'icon-muted'} /> Mapping
          </button>
          <button className={`tab-btn ${activeTab === 'editor' ? 'active' : ''}`} onClick={() => setActiveTab('editor')}>
            <Edit3 size={16} className={activeTab === 'editor' ? '' : 'icon-muted'} /> Editor
          </button>
        </div>

        {activeTab === 'palette' && (
          <div className="palette-section" style={{ position: 'relative' }}>
            {paletteLoading && (
              <div className="loading-overlay">
                <RefreshCw className="animate-spin" size={32} />
                <p>Analyzing colors...</p>
              </div>
            )}
            <h3>Head References</h3>
            <label className="upload-box" style={{ padding: '16px' }}>
              <input type="file" multiple accept="image/*" onChange={(e) => {
                Array.from(e.target.files || []).forEach(f => {
                  const r = new FileReader();
                  r.onload = () => setHeadRefs(p => [...p, r.result as string]);
                  r.readAsDataURL(f);
                });
              }} style={{ display: 'none' }} />
              <Upload className="icon" size={24} style={{ margin: '0 auto 8px' }} />
              <p>Drop head images ({headRefs.length})</p>
            </label>
            {headPalette.length > 0 && (
              <div className="swatches">
                {headPalette.map(c => <div key={c} className="swatch" style={{ backgroundColor: c }} title={c} />)}
              </div>
            )}

            <h3>Body References</h3>
            <label className="upload-box" style={{ padding: '16px' }}>
              <input type="file" multiple accept="image/*" onChange={(e) => {
                Array.from(e.target.files || []).forEach(f => {
                  const r = new FileReader();
                  r.onload = () => setBodyRefs(p => [...p, r.result as string]);
                  r.readAsDataURL(f);
                });
              }} style={{ display: 'none' }} />
              <Upload className="icon" size={24} style={{ margin: '0 auto 8px' }} />
              <p>Drop body images ({bodyRefs.length})</p>
            </label>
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

        {activeTab === 'mapping' && (
          <>
            {!imgSrc ? (
              <label className="upload-box">
                <input type="file" accept="image/*" onChange={onSelectFile} style={{ display: 'none' }} />
                <Upload className="icon" size={32} />
                <p>Click or Drag to Upload Texture Image</p>
              </label>
            ) : (
              <div className="upload-box has-image">
                <ReactCrop crop={crop} onChange={c => setCrop(c)}>
                  <img ref={imgRef} src={imgSrc} className="preview-img" alt="Source" />
                </ReactCrop>
                <label className="btn btn-secondary" style={{ marginTop: '16px', display: 'flex', cursor: 'pointer' }}>
                  <input type="file" accept="image/*" onChange={onSelectFile} style={{ display: 'none' }} />
                  <Upload size={18} /> Upload Different Image
                </label>
              </div>
            )}

            {imgSrc && (
              <div className="controls-section">
                <div className="control-group">
                  <label>Selected Part</label>
                  <div className="visual-picker">
                    <div className="body-layout">
                      <div className={`limb-head ${selectedPartId.startsWith('head') ? 'active' : ''}`} onClick={() => { setSelectedPartId("head_front"); setPaletteTarget("head"); }} title="Head"></div>
                      <div className={`limb-torso ${selectedPartId.startsWith('torso') ? 'active' : ''}`} onClick={() => { setSelectedPartId("torso_front"); setPaletteTarget("body"); }} title="Torso"></div>
                      <div className={`limb-arm-l ${selectedPartId.startsWith('arm_left') ? 'active' : ''}`} onClick={() => { setSelectedPartId("arm_left_front"); setPaletteTarget("body"); }} title="Left Arm"></div>
                      <div className={`limb-arm-r ${selectedPartId.startsWith('arm_right') ? 'active' : ''}`} onClick={() => { setSelectedPartId("arm_right_front"); setPaletteTarget("body"); }} title="Right Arm"></div>
                      <div className={`limb-leg-l ${selectedPartId.startsWith('leg_left') ? 'active' : ''}`} onClick={() => { setSelectedPartId("leg_left_front"); setPaletteTarget("body"); }} title="Left Leg"></div>
                      <div className={`limb-leg-r ${selectedPartId.startsWith('leg_right') ? 'active' : ''}`} onClick={() => { setSelectedPartId("leg_right_front"); setPaletteTarget("body"); }} title="Right Leg"></div>
                    </div>
                    <div className="face-selector">
                      {PARTS.filter(p => {
                        const prefix = selectedPartId.split('_').slice(0, -1).join('_');
                        return p.id.startsWith(prefix);
                      }).map(p => (
                        <button
                          key={p.id}
                          className={`face-btn ${selectedPartId === p.id ? 'active' : ''}`}
                          onClick={() => setSelectedPartId(p.id)}
                        >
                          {p.label.split(' - ')[1]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>


                <button className="btn" onClick={handleProcessPart} disabled={!crop || loading}>
                  {loading ? <RefreshCw className="animate-spin" /> : <CropIcon size={18} />}
                  {loading ? "Processing..." : "Pixelize & Map Part"}
                </button>
              </div>
            )}
          </>
        )}

        {activeTab === 'editor' && (
          <div className="palette-section">
            <h3>Manual Pixel Editor</h3>

            <div className="control-group">
              <label>Select Color</label>
              <div className="swatches" style={{ marginBottom: '8px' }}>
                <div
                  className={`swatch ${editorColor === 'transparent' ? 'selected' : ''}`}
                  style={{ background: 'repeating-conic-gradient(#808080 0% 25%, transparent 0% 50%) 50% / 10px 10px' }}
                  onClick={() => setEditorColor('transparent')}
                  title="Eraser"
                />
                {[...headPalette, ...bodyPalette].map(c => (
                  <div
                    key={c}
                    className={`swatch ${editorColor === c ? 'selected' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setEditorColor(c)}
                    title={c}
                  />
                ))}
              </div>
              <input type="color" value={editorColor === 'transparent' ? '#000000' : editorColor} onChange={e => setEditorColor(e.target.value)} />
            </div>

            <div style={{ position: 'relative', width: '100%', aspectRatio: '1/1', background: 'repeating-conic-gradient(rgba(255,255,255,0.03) 0% 25%, transparent 0% 50%) 50% / 20px 20px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-glass)' }}>
              <canvas
                ref={editorCanvasRef}
                width={64}
                height={64}
                style={{ width: '100%', height: '100%', imageRendering: 'pixelated', cursor: 'crosshair' }}
                onMouseDown={handleEditorMouseDown}
                onMouseMove={handleEditorMouseMove}
                onMouseUp={() => setIsDrawing(false)}
                onMouseLeave={() => setIsDrawing(false)}
              />
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px' }}>Click and drag on the 64x64 canvas above to modify pixels manually.</p>
          </div>
        )}

        {Object.keys(generatedParts).length > 0 && (
          <button className="btn btn-secondary" onClick={handleDownload}>
            <Download size={18} /> Download Skin (64x64)
          </button>
        )}
      </div>

      <div className="main-content">
        <div className="canvas-container" ref={viewerContainerRef}>
        </div>

        <canvas ref={skinCanvasRef} width={64} height={64} style={{ display: 'none' }} />

        {Object.keys(generatedParts).length > 0 && (
          <div className="generated-parts">
            {Object.entries(generatedParts).map(([id, src]) => (
              <div key={id} className="part-thumb-wrapper">
                <img src={src} className="part-thumb" alt={id} />
                <span>{PARTS.find(p => p.id === id)?.label.split(' - ')[0]}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
