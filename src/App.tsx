import { useState, useRef, useEffect, ChangeEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import ReactCrop, { type Crop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { Upload, Crop as CropIcon, Download, RefreshCw } from "lucide-react";
import "./App.css";
import { SkinViewer, IdleAnimation } from "skinview3d";

const PARTS = [
  { id: "head_front", label: "Head - Front", w: 8, h: 8, tx: 8, ty: 8 },
  { id: "head_top", label: "Head - Top", w: 8, h: 8, tx: 8, ty: 0 },
  { id: "torso_front", label: "Torso - Front", w: 8, h: 12, tx: 20, ty: 20 },
  { id: "torso_back", label: "Torso - Back", w: 8, h: 12, tx: 32, ty: 20 },
  { id: "arm_right_front", label: "Right Arm - Front", w: 4, h: 12, tx: 44, ty: 20 },
  { id: "leg_right_front", label: "Right Leg - Front", w: 4, h: 12, tx: 4, ty: 20 },
];

function App() {
  const [imgSrc, setImgSrc] = useState("");
  const [crop, setCrop] = useState<Crop>();
  const [selectedPartId, setSelectedPartId] = useState(PARTS[0].id);
  const [k, setK] = useState(4);
  const [loading, setLoading] = useState(false);
  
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

  const handleProcessPart = async () => {
    const part = PARTS.find(p => p.id === selectedPartId);
    if (!part || !crop) return;

    const base64 = getCroppedImgBase64();
    if (!base64) return;

    setLoading(true);
    try {
      const resultBase64 = await invoke<string>("process_crop", {
        imageBase64: base64,
        targetW: part.w,
        targetH: part.h,
        k: Number(k)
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
        setGeneratedParts(prev => ({...prev, [part.id]: resultBase64}));
        setLoading(false);
      };
      img.src = resultBase64;
    } catch (e) {
      console.error("Failed to process:", e);
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (skinCanvasRef.current) {
      const a = document.createElement('a');
      a.href = skinCanvasRef.current.toDataURL("image/png");
      a.download = "skin.png";
      a.click();
    }
  };

  return (
    <div className="app-container">
      <div className="sidebar">
        <div className="header">
          <h1>Minecraft Skin Gen</h1>
          <p>K-Means Pixelization & Assembly</p>
        </div>

        <label className={`upload-box ${imgSrc ? 'has-image' : ''}`}>
          <input type="file" accept="image/*" onChange={onSelectFile} style={{ display: 'none' }} />
          {!imgSrc ? (
            <>
              <Upload className="icon" size={32} />
              <p>Click or Drag to Upload Texture Image</p>
            </>
          ) : (
            <ReactCrop crop={crop} onChange={c => setCrop(c)}>
              <img ref={imgRef} src={imgSrc} className="preview-img" alt="Source" />
            </ReactCrop>
          )}
        </label>

        {imgSrc && (
          <div className="controls-section">
            <div className="control-group">
              <label>Mapping Part</label>
              <select value={selectedPartId} onChange={e => setSelectedPartId(e.target.value)}>
                {PARTS.map(p => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </div>
            
            <div className="control-group">
              <label>K-Means Colors ({k})</label>
              <input type="range" min="2" max="16" value={k} onChange={e => setK(parseInt(e.target.value))} />
            </div>

            <button className="btn" onClick={handleProcessPart} disabled={!crop || loading}>
              {loading ? <RefreshCw className="animate-spin" /> : <CropIcon size={18} />}
              {loading ? "Processing..." : "Pixelize & Map Part"}
            </button>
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
                <span>{PARTS.find(p=>p.id===id)?.label.split(' - ')[0]}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
