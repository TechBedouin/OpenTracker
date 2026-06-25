export interface AnnotationNode {
  id: string;
  className: string;
  attrs: Record<string, unknown>;
  children?: AnnotationNode[];
}

export interface AnnotationStage {
  attrs: Record<string, unknown>;
  className: string;
  children: AnnotationNode[];
}

export interface AnnotationShapeBase {
  id: string;
  type: "rect" | "arrow" | "text" | "pen" | "fib" | "ellipse" | "line";
  stroke: string;
  strokeWidth: number;
  fill?: string;
  opacity?: number;
  points?: number[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  text?: string;
  fontSize?: number;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  levelA?: number;
  levelB?: number;
}

export interface AnnotationDocument {
  version: number;
  shapes: AnnotationShapeBase[];
  updatedAt: string;
}

const CURRENT_VERSION = 1;

export function emptyAnnotationDocument(): AnnotationDocument {
  return { version: CURRENT_VERSION, shapes: [], updatedAt: new Date().toISOString() };
}

export function parseAnnotationPayload(
  payload: unknown
): AnnotationDocument {
  if (!payload || typeof payload !== "object") {
    return emptyAnnotationDocument();
  }
  const obj = payload as Record<string, unknown>;
  if (Array.isArray(obj.shapes)) {
    return {
      version: typeof obj.version === "number" ? obj.version : CURRENT_VERSION,
      shapes: obj.shapes.filter(isShape),
      updatedAt:
        typeof obj.updatedAt === "string" ? obj.updatedAt : new Date().toISOString(),
    };
  }
  const stage = obj as unknown as AnnotationStage;
  if (stage.className === "Stage" && Array.isArray(stage.children)) {
    return stageToDocument(stage);
  }
  return emptyAnnotationDocument();
}

function isShape(value: unknown): value is AnnotationShapeBase {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.type === "string" &&
    ["rect", "arrow", "text", "pen", "fib", "ellipse", "line"].includes(
      v.type as string
    )
  );
}

function stageToDocument(stage: AnnotationStage): AnnotationDocument {
  const shapes: AnnotationShapeBase[] = [];
  for (const layer of stage.children) {
    if (layer.className !== "Layer") continue;
    for (const child of layer.children ?? []) {
      const shape = nodeToShape(child);
      if (shape) shapes.push(shape);
    }
  }
  return {
    version: CURRENT_VERSION,
    shapes,
    updatedAt: new Date().toISOString(),
  };
}

function nodeToShape(node: AnnotationNode): AnnotationShapeBase | null {
  const attrs = node.attrs ?? {};
  const stroke = typeof attrs.stroke === "string" ? (attrs.stroke as string) : "#22c55e";
  const strokeWidth =
    typeof attrs.strokeWidth === "number" ? (attrs.strokeWidth as number) : 2;
  const fill = typeof attrs.fill === "string" ? (attrs.fill as string) : undefined;
  const opacity = typeof attrs.opacity === "number" ? (attrs.opacity as number) : 1;
  const x = typeof attrs.x === "number" ? (attrs.x as number) : undefined;
  const y = typeof attrs.y === "number" ? (attrs.y as number) : undefined;
  const width =
    typeof attrs.width === "number" ? (attrs.width as number) : undefined;
  const height =
    typeof attrs.height === "number" ? (attrs.height as number) : undefined;
  const rotation =
    typeof attrs.rotation === "number" ? (attrs.rotation as number) : undefined;
  const scaleX = typeof attrs.scaleX === "number" ? (attrs.scaleX as number) : 1;
  const scaleY = typeof attrs.scaleY === "number" ? (attrs.scaleY as number) : 1;
  const text = typeof attrs.text === "string" ? (attrs.text as string) : undefined;
  const fontSize =
    typeof attrs.fontSize === "number" ? (attrs.fontSize as number) : undefined;
  const points = Array.isArray(attrs.points) ? (attrs.points as number[]) : undefined;

  switch (node.className) {
    case "Rect":
      return {
        id: node.id,
        type: "rect",
        stroke,
        strokeWidth,
        fill,
        opacity,
        x,
        y,
        width,
        height,
        rotation,
        scaleX,
        scaleY,
      };
    case "Ellipse":
      return {
        id: node.id,
        type: "ellipse",
        stroke,
        strokeWidth,
        fill,
        opacity,
        x,
        y,
        width,
        height,
        rotation,
        scaleX,
        scaleY,
      };
    case "Text":
      return {
        id: node.id,
        type: "text",
        stroke,
        strokeWidth,
        fill: fill ?? stroke,
        opacity,
        x,
        y,
        text,
        fontSize,
        rotation,
        scaleX,
        scaleY,
      };
    case "Arrow":
    case "Line":
      return {
        id: node.id,
        type: node.className === "Arrow" ? "arrow" : "line",
        stroke,
        strokeWidth,
        opacity,
        points,
        rotation,
        x,
        y,
      };
    case "Path":
    case "Line2":
    case "Spline":
      return {
        id: node.id,
        type: "pen",
        stroke,
        strokeWidth,
        opacity,
        points,
        rotation,
        x,
        y,
      };
    default:
      return null;
  }
}

export function documentToKonvaJson(doc: AnnotationDocument): AnnotationStage {
  return {
    className: "Stage",
    attrs: { width: 1000, height: 600 },
    children: [
      {
        id: "layer-1",
        className: "Layer",
        attrs: {},
        children: doc.shapes.map((shape) => shapeToNode(shape)),
      },
    ],
  };
}

function shapeToNode(shape: AnnotationShapeBase): AnnotationNode {
  const baseAttrs: Record<string, unknown> = {
    id: shape.id,
    stroke: shape.stroke,
    strokeWidth: shape.strokeWidth,
    opacity: shape.opacity ?? 1,
    rotation: shape.rotation ?? 0,
  };
  if (shape.fill !== undefined) baseAttrs.fill = shape.fill;
  if (shape.scaleX !== undefined) baseAttrs.scaleX = shape.scaleX;
  if (shape.scaleY !== undefined) baseAttrs.scaleY = shape.scaleY;
  switch (shape.type) {
    case "rect":
      return {
        id: shape.id,
        className: "Rect",
        attrs: {
          ...baseAttrs,
          x: shape.x ?? 0,
          y: shape.y ?? 0,
          width: shape.width ?? 100,
          height: shape.height ?? 60,
        },
      };
    case "ellipse":
      return {
        id: shape.id,
        className: "Ellipse",
        attrs: {
          ...baseAttrs,
          x: shape.x ?? 0,
          y: shape.y ?? 0,
          width: shape.width ?? 100,
          height: shape.height ?? 60,
        },
      };
    case "text":
      return {
        id: shape.id,
        className: "Text",
        attrs: {
          ...baseAttrs,
          x: shape.x ?? 0,
          y: shape.y ?? 0,
          text: shape.text ?? "",
          fontSize: shape.fontSize ?? 16,
          fill: shape.fill ?? shape.stroke,
        },
      };
    case "arrow":
      return {
        id: shape.id,
        className: "Arrow",
        attrs: {
          ...baseAttrs,
          points: shape.points ?? [0, 0, 100, 0],
          pointerLength: 10,
          pointerWidth: 10,
        },
      };
    case "line":
      return {
        id: shape.id,
        className: "Line",
        attrs: {
          ...baseAttrs,
          points: shape.points ?? [0, 0, 100, 0],
          lineCap: "round",
        },
      };
    case "pen":
      return {
        id: shape.id,
        className: "Line",
        attrs: {
          ...baseAttrs,
          points: shape.points ?? [],
          lineCap: "round",
          lineJoin: "round",
          tension: 0.4,
        },
      };
    case "fib":
      return {
        id: shape.id,
        className: "Line",
        attrs: {
          ...baseAttrs,
          points: shape.points ?? [0, 0, 0, 100],
          dash: [6, 6],
        },
      };
    default:
      return {
        id: shape.id,
        className: "Rect",
        attrs: { ...baseAttrs, x: 0, y: 0, width: 0, height: 0 },
      };
  }
}

export function generateShapeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}
