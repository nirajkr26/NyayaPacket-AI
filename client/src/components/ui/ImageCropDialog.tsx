import { useState, useRef, useEffect, useCallback } from "react";
import { ZoomIn, ZoomOut, RotateCw, RotateCcw, Upload, Move } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "./Dialog";
import { Button } from "./Button";

export interface ImageCropDialogProps {
  open: boolean;
  imageSrc: string | null;
  fileName?: string;
  isUploading?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (croppedFile: File) => void;
}

const VIEWPORT_SIZE = 280;
const OUTPUT_SIZE = 512;

export function ImageCropDialog({
  open,
  imageSrc,
  fileName = "avatar.jpg",
  isUploading = false,
  onOpenChange,
  onConfirm,
}: ImageCropDialogProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [imgLoaded, setImgLoaded] = useState(false);
  const [naturalSize, setNaturalSize] = useState({ width: 1, height: 1 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });

  useEffect(() => {
    if (!open || !imageSrc) return;
    setImgLoaded(false);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });

    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setNaturalSize({ width: img.naturalWidth || 1, height: img.naturalHeight || 1 });
      setImgLoaded(true);
    };
    img.src = imageSrc;
  }, [open, imageSrc]);

  const drawToCanvas = useCallback(
    (canvas: HTMLCanvasElement, size: number) => {
      const img = imgRef.current;
      if (!img || !imgLoaded) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      canvas.width = size;
      canvas.height = size;
      ctx.clearRect(0, 0, size, size);

      const scaleFactor = size / VIEWPORT_SIZE;
      const isRotated90 = rotation % 180 !== 0;
      const effW = isRotated90 ? naturalSize.height : naturalSize.width;
      const effH = isRotated90 ? naturalSize.width : naturalSize.height;

      // Base scale so the shortest side covers the square viewport at zoom=1
      const baseScale = Math.max(VIEWPORT_SIZE / effW, VIEWPORT_SIZE / effH);
      const totalScale = baseScale * zoom * scaleFactor;

      ctx.save();
      ctx.translate(size / 2 + offset.x * scaleFactor, size / 2 + offset.y * scaleFactor);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(totalScale, totalScale);
      ctx.drawImage(img, -naturalSize.width / 2, -naturalSize.height / 2);
      ctx.restore();
    },
    [imgLoaded, naturalSize, zoom, rotation, offset]
  );

  // Keep live circular preview canvas in sync
  useEffect(() => {
    if (previewCanvasRef.current && imgLoaded) {
      drawToCanvas(previewCanvasRef.current, 112);
    }
  }, [drawToCanvas, imgLoaded]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset({
      x: dragStartRef.current.origX + dx,
      y: dragStartRef.current.origY + dy,
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const handleConfirmCrop = () => {
    if (!imgLoaded) return;
    const outCanvas = document.createElement("canvas");
    drawToCanvas(outCanvas, OUTPUT_SIZE);

    outCanvas.toBlob(
      (blob) => {
        if (!blob) return;
        const baseName = fileName.replace(/\.[^.]+$/, "") || "avatar";
        const croppedFile = new File([blob], `${baseName}-cropped.jpg`, {
          type: "image/jpeg",
        });
        onConfirm(croppedFile);
      },
      "image/jpeg",
      0.92
    );
  };

  const isRotated90 = rotation % 180 !== 0;
  const effW = isRotated90 ? naturalSize.height : naturalSize.width;
  const effH = isRotated90 ? naturalSize.width : naturalSize.height;
  const baseScale = Math.max(VIEWPORT_SIZE / effW, VIEWPORT_SIZE / effH);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" onClose={() => onOpenChange(false)}>
        <DialogHeader>
          <DialogTitle>Preview &amp; Crop Profile Photo</DialogTitle>
          <DialogDescription>
            Drag to reposition, zoom in, or rotate to frame your portrait before uploading.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center py-2">
          {/* Interactive Crop Viewport */}
          <div className="sm:col-span-7 flex flex-col items-center gap-3">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
              className="relative overflow-hidden rounded-2xl border-2 border-border bg-slate-950 select-none touch-none cursor-grab active:cursor-grabbing shadow-inner"
            >
              {imageSrc && imgLoaded && (
                <img
                  src={imageSrc}
                  alt="Crop preview"
                  draggable={false}
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    maxWidth: "none",
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) rotate(${rotation}deg) scale(${baseScale * zoom})`,
                    transformOrigin: "center center",
                  }}
                />
              )}

              {/* Circular Safe-Zone Overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/80 shadow-[0_0_0_9999px_rgba(2,6,23,0.55)]"
              />
            </div>

            <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <Move className="w-3.5 h-3.5" /> Drag image to adjust framing
            </p>
          </div>

          {/* Controls & Live Avatar Preview */}
          <div className="sm:col-span-5 space-y-5">
            <div className="p-4 rounded-xl border border-border bg-muted/30 flex flex-col items-center gap-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Final Avatar Preview
              </span>
              <canvas
                ref={previewCanvasRef}
                width={112}
                height={112}
                className="w-24 h-24 rounded-2xl border border-border shadow-sm bg-card"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Zoom</span>
                <span className="font-mono tabular-nums text-muted-foreground">{zoom.toFixed(2)}×</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
                  aria-label="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </Button>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  aria-label="Zoom level"
                  className="flex-1 accent-accent cursor-pointer"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
                  aria-label="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="flex-1"
                leftIcon={<RotateCw className="w-3.5 h-3.5" />}
                onClick={() => setRotation((r) => (r + 90) % 360)}
              >
                Rotate 90°
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => {
                  setZoom(1);
                  setRotation(0);
                  setOffset({ x: 0, y: 0 });
                }}
              >
                Reset
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isUploading}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="default"
            leftIcon={<Upload className="w-3.5 h-3.5" />}
            disabled={!imgLoaded}
            isLoading={isUploading}
            loadingText="Uploading…"
            onClick={handleConfirmCrop}
          >
            Crop &amp; Upload Photo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
