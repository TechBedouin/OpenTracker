"use client";

import * as React from "react";
import {
  Arrow as KonvaArrow,
  Ellipse as KonvaEllipse,
  Image as KonvaImage,
  Layer as KonvaLayer,
  Line as KonvaLine,
  Rect as KonvaRect,
  Stage as KonvaStage,
  Text as KonvaText,
  Transformer as KonvaTransformer,
} from "react-konva";
import type Konva from "konva";
import {
  ArrowDownRight,
  Circle as CircleIcon,
  MousePointer2,
  PenLine,
  Redo2,
  Square as SquareIcon,
  Trash2,
  TrendingDown,
  Type as TypeIcon,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  documentToKonvaJson,
  emptyAnnotationDocument,
  generateShapeId,
  parseAnnotationPayload,
  type AnnotationDocument,
  type AnnotationShapeBase,
} from "@/lib/charts/annotations";

type Tool =
  | "select"
  | "rect"
  | "ellipse"
  | "arrow"
  | "line"
  | "text"
  | "pen"
  | "fib";

const TOOL_LIST: Array<{ value: Tool; label: string; icon: React.ReactNode }> = [
  { value: "select", label: "Select", icon: <MousePointer2 className="h-3.5 w-3.5" /> },
  { value: "rect", label: "Rect", icon: <SquareIcon className="h-3.5 w-3.5" /> },
  { value: "ellipse", label: "Ellipse", icon: <CircleIcon className="h-3.5 w-3.5" /> },
  { value: "arrow", label: "Arrow", icon: <ArrowDownRight className="h-3.5 w-3.5" /> },
  { value: "line", label: "Line", icon: <TrendingDown className="h-3.5 w-3.5" /> },
  { value: "pen", label: "Pen", icon: <PenLine className="h-3.5 w-3.5" /> },
  { value: "text", label: "Text", icon: <TypeIcon className="h-3.5 w-3.5" /> },
];

const COLORS = [
  "#22c55e",
  "#f97316",
  "#3b82f6",
  "#a855f7",
  "#eab308",
  "#ec4899",
  "#06b6d4",
  "#ef4444",
];

const FILL_OPACITIES = [0.05, 0.15, 0.3];

interface AnnotationCanvasProps {
  imageUrl: string;
  width: number;
  height: number;
  initialDocument: AnnotationDocument;
  readOnly?: boolean;
  onSave?: (doc: AnnotationDocument) => Promise<void> | void;
  className?: string;
}

interface DrawingState {
  shape: AnnotationShapeBase;
  startX: number;
  startY: number;
}

export function AnnotationCanvas({
  imageUrl,
  width,
  height,
  initialDocument,
  readOnly = false,
  onSave,
  className,
}: AnnotationCanvasProps) {
  const stageRef = React.useRef<Konva.Stage | null>(null);
  const transformerRef = React.useRef<Konva.Transformer | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [doc, setDoc] = React.useState<AnnotationDocument>(initialDocument);
  const [tool, setTool] = React.useState<Tool>("select");
  const [color, setColor] = React.useState<string>(COLORS[0] ?? "#22c55e");
  const [strokeWidth, setStrokeWidth] = React.useState(3);
  const [fillOpacity, setFillOpacity] = React.useState(0.15);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [drawing, setDrawing] = React.useState<DrawingState | null>(null);
  const [history, setHistory] = React.useState<AnnotationDocument[]>([]);
  const [future, setFuture] = React.useState<AnnotationDocument[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [image, setImage] = React.useState<HTMLImageElement | null>(null);
  const [containerSize, setContainerSize] = React.useState({ width: 800, height: 600 });

  React.useEffect(() => {
    if (!imageUrl) return;
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setImage(img);
    img.onerror = () => setImage(null);
    img.src = imageUrl;
  }, [imageUrl]);

  React.useEffect(() => {
    setDoc(initialDocument);
  }, [initialDocument]);

  React.useEffect(() => {
    function update() {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      setContainerSize({
        width: Math.max(320, rect.width),
        height: Math.max(240, rect.height),
      });
    }
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const aspect = width && height ? width / height : 16 / 9;
  const stageWidth = containerSize.width;
  const stageHeight = Math.min(containerSize.height, stageWidth / aspect);
  const stageScale = stageWidth / Math.max(width, 1);
  const scaledHeight = stageHeight;

  function pushHistory(next: AnnotationDocument) {
    setHistory((prev) => [...prev.slice(-49), doc]);
    setFuture([]);
    setDoc(next);
  }

  function addShape(shape: AnnotationShapeBase) {
    pushHistory({ ...doc, shapes: [...doc.shapes, shape], updatedAt: new Date().toISOString() });
  }

  function removeShape(id: string) {
    pushHistory({
      ...doc,
      shapes: doc.shapes.filter((s) => s.id !== id),
      updatedAt: new Date().toISOString(),
    });
    setSelectedId(null);
  }

  function undo() {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1]!;
      setFuture((f) => [doc, ...f]);
      setDoc(last);
      return prev.slice(0, -1);
    });
  }

  function redo() {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0]!;
      setHistory((h) => [...h, doc]);
      setDoc(next);
      return prev.slice(1);
    });
  }

  function clearAll() {
    if (doc.shapes.length === 0) return;
    if (!window.confirm("Clear all annotations on this chart?")) return;
    pushHistory({ ...emptyAnnotationDocument(), updatedAt: new Date().toISOString() });
  }

  async function save() {
    if (!onSave) return;
    setSaving(true);
    try {
      await onSave(doc);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  function getRelativePointer(): { x: number; y: number } | null {
    const stage = stageRef.current;
    if (!stage) return null;
    const pos = stage.getPointerPosition();
    if (!pos) return null;
    return {
      x: pos.x / stageScale,
      y: pos.y / stageScale,
    };
  }

  function handleMouseDown() {
    if (readOnly || tool === "select") return;
    const pos = getRelativePointer();
    if (!pos) return;
    const id = generateShapeId(tool);
    if (tool === "rect" || tool === "ellipse") {
      setDrawing({
        shape: {
          id,
          type: tool,
          stroke: color,
          strokeWidth,
          fill: tool === "rect" && fillOpacity > 0
            ? hexToRgba(color, fillOpacity)
            : undefined,
          opacity: 1,
          x: pos.x,
          y: pos.y,
          width: 0,
          height: 0,
          scaleX: 1,
          scaleY: 1,
        },
        startX: pos.x,
        startY: pos.y,
      });
    } else if (tool === "arrow" || tool === "line") {
      setDrawing({
        shape: {
          id,
          type: tool,
          stroke: color,
          strokeWidth,
          opacity: 1,
          points: [pos.x, pos.y, pos.x, pos.y],
        },
        startX: pos.x,
        startY: pos.y,
      });
    } else if (tool === "pen") {
      setDrawing({
        shape: {
          id,
          type: "pen",
          stroke: color,
          strokeWidth,
          opacity: 1,
          points: [pos.x, pos.y],
        },
        startX: pos.x,
        startY: pos.y,
      });
    } else if (tool === "text") {
      const text = window.prompt("Text:");
      if (text) {
        addShape({
          id,
          type: "text",
          stroke: color,
          strokeWidth: 1,
          fill: color,
          text,
          fontSize: 18,
          opacity: 1,
          x: pos.x,
          y: pos.y,
          scaleX: 1,
          scaleY: 1,
        });
      }
      setTool("select");
    }
  }

  function handleMouseMove() {
    if (!drawing) return;
    const pos = getRelativePointer();
    if (!pos) return;
    if (
      drawing.shape.type === "rect" ||
      drawing.shape.type === "ellipse"
    ) {
      const x = Math.min(drawing.startX, pos.x);
      const y = Math.min(drawing.startY, pos.y);
      const w = Math.abs(pos.x - drawing.startX);
      const h = Math.abs(pos.y - drawing.startY);
      setDrawing({
        ...drawing,
        shape: { ...drawing.shape, x, y, width: w, height: h },
      });
    } else if (
      drawing.shape.type === "arrow" ||
      drawing.shape.type === "line"
    ) {
      const points = drawing.shape.points ?? [];
      const next = [points[0] ?? 0, points[1] ?? 0, pos.x, pos.y];
      setDrawing({
        ...drawing,
        shape: { ...drawing.shape, points: next },
      });
    } else if (drawing.shape.type === "pen") {
      const next = [...(drawing.shape.points ?? []), pos.x, pos.y];
      setDrawing({
        ...drawing,
        shape: { ...drawing.shape, points: next },
      });
    }
  }

  function handleMouseUp() {
    if (!drawing) return;
    const tooSmall =
      (drawing.shape.type === "rect" || drawing.shape.type === "ellipse") &&
      ((drawing.shape.width ?? 0) < 4 || (drawing.shape.height ?? 0) < 4);
    if (!tooSmall) {
      addShape(drawing.shape);
    }
    setDrawing(null);
  }

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (readOnly) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        removeShape(selectedId);
      } else if (e.key === "Escape") {
        setTool("select");
        setSelectedId(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, readOnly, history.length, future.length]);

  React.useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;
    if (tool !== "select" || !selectedId) {
      transformer.nodes([]);
      transformer.getLayer()?.batchDraw();
      return;
    }
    const node = stage.findOne(`#${selectedId}`);
    if (node) {
      transformer.nodes([node]);
      transformer.getLayer()?.batchDraw();
    }
  }, [selectedId, tool, doc]);

  return (
    <div className={cn("space-y-2", className)}>
      {!readOnly ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.06] bg-zinc-950/40 p-2">
          <div className="flex flex-wrap items-center gap-1">
            {TOOL_LIST.map((t) => (
              <Button
                key={t.value}
                type="button"
                variant={tool === t.value ? "default" : "ghost"}
                size="icon-sm"
                onClick={() => setTool(t.value)}
                aria-label={t.label}
                title={t.label}
              >
                {t.icon}
              </Button>
            ))}
          </div>
          <div className="mx-1 h-6 w-px bg-white/10" />
          <div className="flex items-center gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                className={cn(
                  "h-5 w-5 rounded-full border-2 transition-transform",
                  color === c
                    ? "scale-110 border-foreground"
                    : "border-transparent hover:scale-110"
                )}
                style={{ background: c }}
              />
            ))}
          </div>
          <div className="mx-1 h-6 w-px bg-white/10" />
          <select
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
            className="h-8 rounded-md border border-white/10 bg-zinc-950/40 px-2 text-xs"
            aria-label="Stroke width"
          >
            <option value={1}>Thin</option>
            <option value={2}>Light</option>
            <option value={3}>Medium</option>
            <option value={5}>Bold</option>
            <option value={8}>Heavy</option>
          </select>
          <select
            value={fillOpacity}
            onChange={(e) => setFillOpacity(Number(e.target.value))}
            className="h-8 rounded-md border border-white/10 bg-zinc-950/40 px-2 text-xs"
            aria-label="Fill opacity"
          >
            {FILL_OPACITIES.map((o) => (
              <option key={o} value={o}>
                Fill {Math.round(o * 100)}%
              </option>
            ))}
          </select>
          <div className="mx-1 h-6 w-px bg-white/10" />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={undo}
            disabled={history.length === 0}
            aria-label="Undo"
            title="Undo (Ctrl/⌘+Z)"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={redo}
            disabled={future.length === 0}
            aria-label="Redo"
            title="Redo (Ctrl/⌘+Shift+Z)"
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => removeShape(selectedId ?? "")}
            disabled={!selectedId}
            aria-label="Delete selected"
            title="Delete (Del)"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearAll}
            disabled={doc.shapes.length === 0}
            aria-label="Clear all"
          >
            <X className="h-3.5 w-3.5" aria-hidden /> Clear
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground">
              {doc.shapes.length} shape{doc.shapes.length === 1 ? "" : "s"}
            </span>
            {onSave ? (
              <Button
                type="button"
                size="sm"
                onClick={save}
                disabled={saving}
              >
                {saving ? "Saving…" : "Save"}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-2xl border border-white/[0.06] bg-zinc-950/60"
        style={{ height: scaledHeight || "auto" }}
      >
        <KonvaStage
          ref={(node) => {
            stageRef.current = node;
          }}
          width={stageWidth}
          height={scaledHeight}
          scaleX={stageScale}
          scaleY={stageScale}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onTouchStart={handleMouseDown}
          onTouchMove={handleMouseMove}
          onTouchEnd={handleMouseUp}
          onClick={(e) => {
            if (tool !== "select") return;
            const target = e.target;
            if (target === stageRef.current) {
              setSelectedId(null);
            } else {
              const id = target.id();
              if (id) setSelectedId(id);
            }
          }}
          style={{ cursor: tool === "select" ? "default" : "crosshair" }}
        >
          <KonvaLayer listening={false}>
            {image ? (
              <KonvaImage
                image={image}
                x={0}
                y={0}
                width={width}
                height={height}
                listening={false}
              />
            ) : null}
          </KonvaLayer>
          <KonvaLayer>
            {doc.shapes.map((shape) => renderShape(shape, tool === "select" ? setSelectedId : undefined, readOnly))}
            {drawing ? renderShape(drawing.shape, undefined, true) : null}
            {!readOnly ? (
              <KonvaTransformer
                ref={(node) => {
                  transformerRef.current = node;
                }}
                rotateEnabled
                anchorSize={8}
                borderStroke="#22c55e"
                anchorStroke="#22c55e"
                anchorFill="#0f172a"
              />
            ) : null}
          </KonvaLayer>
        </KonvaStage>
      </div>
    </div>
  );
}

function renderShape(
  shape: AnnotationShapeBase,
  onSelect?: (id: string) => void,
  locked = false
) {
  const common = {
    id: shape.id,
    draggable: !locked,
    onClick: () => onSelect?.(shape.id),
    onTap: () => onSelect?.(shape.id),
    opacity: shape.opacity ?? 1,
    rotation: shape.rotation ?? 0,
  };
  switch (shape.type) {
    case "rect":
      return (
        <KonvaRect
          {...common}
          x={shape.x ?? 0}
          y={shape.y ?? 0}
          width={Math.max(1, shape.width ?? 1)}
          height={Math.max(1, shape.height ?? 1)}
          scaleX={shape.scaleX ?? 1}
          scaleY={shape.scaleY ?? 1}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          fill={shape.fill}
        />
      );
    case "ellipse":
      return (
        <KonvaEllipse
          {...common}
          x={(shape.x ?? 0) + (shape.width ?? 0) / 2}
          y={(shape.y ?? 0) + (shape.height ?? 0) / 2}
          radiusX={Math.max(1, (shape.width ?? 1) / 2)}
          radiusY={Math.max(1, (shape.height ?? 1) / 2)}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          fill={shape.fill}
        />
      );
    case "text":
      return (
        <KonvaText
          {...common}
          x={shape.x ?? 0}
          y={shape.y ?? 0}
          text={shape.text ?? ""}
          fontSize={shape.fontSize ?? 16}
          fill={shape.fill ?? shape.stroke}
        />
      );
    case "arrow":
      return (
        <KonvaArrow
          {...common}
          points={shape.points ?? []}
          stroke={shape.stroke}
          fill={shape.stroke}
          strokeWidth={shape.strokeWidth}
          pointerLength={10}
          pointerWidth={10}
        />
      );
    case "line":
      return (
        <KonvaLine
          {...common}
          points={shape.points ?? []}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          lineCap="round"
          lineJoin="round"
        />
      );
    case "pen":
      return (
        <KonvaLine
          {...common}
          points={shape.points ?? []}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          lineCap="round"
          lineJoin="round"
          tension={0.4}
        />
      );
    case "fib":
      return (
        <KonvaLine
          {...common}
          points={shape.points ?? []}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          dash={[6, 6]}
        />
      );
    default:
      return null;
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace("#", "");
  if (value.length !== 6) return hex;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function annotationFromPayload(payload: unknown): AnnotationDocument {
  return parseAnnotationPayload(payload);
}

export function annotationToJson(doc: AnnotationDocument): unknown {
  return documentToKonvaJson(doc);
}
