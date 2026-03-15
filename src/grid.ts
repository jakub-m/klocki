export interface Block {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

// Matches rust JsBoard/JsPiece/JsXY from wasm.rs
export interface JsBoard {
  width: number;
  height: number;
  pieces: JsPiece[];
  node_limit?: number;
  edge_limit?: number;
}

export interface JsPiece {
  shape: [number, number][];
  pos: [number, number];
}

const BLOCK_COLORS = ["#4a90d9", "#d94a4a", "#4ad94a", "#d9d94a", "#d94ad9", "#4ad9d9"];

const SHAPE_COLOR_MAP: Record<string, string> = {};
let nextColorIdx = 0;

function shapeColor(w: number, h: number): string {
  const key = `${w}x${h}`;
  if (!(key in SHAPE_COLOR_MAP)) {
    SHAPE_COLOR_MAP[key] = BLOCK_COLORS[nextColorIdx % BLOCK_COLORS.length];
    nextColorIdx++;
  }
  return SHAPE_COLOR_MAP[key];
}

export class Grid {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cellSize = 60;
  private gridW: number;
  private gridH: number;
  private blocks: Block[] = [];
  private nextId = 0;

  private selected: Block | null = null;

  onChange: (() => void) | null = null;

  private dragging: Block | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private dragPixelX = 0;
  private dragPixelY = 0;

  constructor(canvas: HTMLCanvasElement, gridW: number, gridH: number) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.gridW = gridW;
    this.gridH = gridH;
    this.resize();

    this.canvas.addEventListener("mousedown", this.onMouseDown);
    this.canvas.addEventListener("mousemove", this.onMouseMove);
    this.canvas.addEventListener("mouseup", this.onMouseUp);
    this.canvas.addEventListener("mouseleave", this.onMouseUp);
    window.addEventListener("keydown", this.onKeyDown);
  }

  resize() {
    this.canvas.width = this.gridW * this.cellSize;
    this.canvas.height = this.gridH * this.cellSize;
    this.draw();
  }

  setGridSize(w: number, h: number) {
    this.gridW = w;
    this.gridH = h;
    this.blocks = this.blocks.filter(
      (b) => b.x + b.w <= this.gridW && b.y + b.h <= this.gridH
    );
    if (this.selected && !this.blocks.includes(this.selected)) {
      this.selected = null;
    }
    this.resize();
    this.logBoard();
  }

  addBlock(w: number, h: number): boolean {
    const pos = this.findFreePosition(w, h);
    if (!pos) return false;

    const block: Block = {
      id: this.nextId++,
      x: pos.x,
      y: pos.y,
      w,
      h,
      color: shapeColor(w, h),
    };
    this.blocks.push(block);
    this.selected = block;
    this.draw();
    this.logBoard();
    return true;
  }

  private findFreePosition(w: number, h: number): { x: number; y: number } | null {
    for (let y = 0; y <= this.gridH - h; y++) {
      for (let x = 0; x <= this.gridW - w; x++) {
        if (!this.collides(x, y, w, h, null)) {
          return { x, y };
        }
      }
    }
    return null;
  }

  private collides(x: number, y: number, w: number, h: number, exclude: Block | null): boolean {
    for (const b of this.blocks) {
      if (b === exclude) continue;
      if (x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y) {
        return true;
      }
    }
    return false;
  }

  private draw = () => {
    const ctx = this.ctx;
    const cs = this.cellSize;

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // grid background
    ctx.fillStyle = "#f0f0f0";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // grid lines
    ctx.strokeStyle = "#ccc";
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.gridW; x++) {
      ctx.beginPath();
      ctx.moveTo(x * cs, 0);
      ctx.lineTo(x * cs, this.gridH * cs);
      ctx.stroke();
    }
    for (let y = 0; y <= this.gridH; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * cs);
      ctx.lineTo(this.gridW * cs, y * cs);
      ctx.stroke();
    }

    const pp = this.previewPositions;

    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      if (b === this.dragging) continue;
      const px = pp ? (pp[i]?.[0] ?? b.x) * cs : b.x * cs;
      const py = pp ? (pp[i]?.[1] ?? b.y) * cs : b.y * cs;
      this.drawBlock(b, px, py);
    }

    if (this.dragging && !pp) {
      this.drawBlock(this.dragging, this.dragPixelX, this.dragPixelY);
    }

    if (!pp) {
      const highlight = this.dragging ?? this.selected;
      if (highlight) {
        const hx = highlight === this.dragging ? this.dragPixelX : highlight.x * cs;
        const hy = highlight === this.dragging ? this.dragPixelY : highlight.y * cs;
        const pad = 2;
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 3;
        ctx.strokeRect(hx + pad, hy + pad, highlight.w * cs - pad * 2, highlight.h * cs - pad * 2);
      }
    }
  };

  private drawBlock(b: Block, px: number, py: number) {
    const ctx = this.ctx;
    const cs = this.cellSize;
    const pad = 2;

    ctx.fillStyle = b.color;
    ctx.fillRect(px + pad, py + pad, b.w * cs - pad * 2, b.h * cs - pad * 2);

    ctx.strokeStyle = "#333";
    ctx.lineWidth = 2;
    ctx.strokeRect(px + pad, py + pad, b.w * cs - pad * 2, b.h * cs - pad * 2);
  }

  private blockAt(px: number, py: number): Block | null {
    const gx = px / this.cellSize;
    const gy = py / this.cellSize;
    // check in reverse so topmost (last drawn) is picked first
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const b = this.blocks[i];
      if (gx >= b.x && gx < b.x + b.w && gy >= b.y && gy < b.y + b.h) {
        return b;
      }
    }
    return null;
  }

  private canvasCoords(e: MouseEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private nearestBlockInDirection(from: Block, dx: number, dy: number): Block | null {
    const fx = from.x + from.w / 2;
    const fy = from.y + from.h / 2;
    let best: Block | null = null;
    let bestDist = Infinity;

    for (const b of this.blocks) {
      if (b === from) continue;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      const rx = bx - fx;
      const ry = by - fy;

      // block must be in the requested direction
      if (dx !== 0 && Math.sign(rx) !== dx) continue;
      if (dy !== 0 && Math.sign(ry) !== dy) continue;

      const dist = rx * rx + ry * ry;
      if (dist < bestDist) {
        bestDist = dist;
        best = b;
      }
    }
    return best;
  }

  private dragStartX = 0;
  private dragStartY = 0;

  private onMouseDown = (e: MouseEvent) => {
    const { x, y } = this.canvasCoords(e);
    const block = this.blockAt(x, y);
    if (!block) {
      this.selected = null;
      this.draw();
      return;
    }

    this.selected = block;
    this.dragging = block;
    this.dragOffsetX = x - block.x * this.cellSize;
    this.dragOffsetY = y - block.y * this.cellSize;
    this.dragPixelX = block.x * this.cellSize;
    this.dragPixelY = block.y * this.cellSize;
    this.dragStartX = x;
    this.dragStartY = y;

    this.draw();
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.dragging) return;
    const { x, y } = this.canvasCoords(e);
    this.dragPixelX = x - this.dragOffsetX;
    this.dragPixelY = y - this.dragOffsetY;
    this.draw();
  };

  private onMouseUp = () => {
    if (!this.dragging) return;

    const b = this.dragging;
    let snapX = Math.round(this.dragPixelX / this.cellSize);
    let snapY = Math.round(this.dragPixelY / this.cellSize);

    snapX = Math.max(0, Math.min(this.gridW - b.w, snapX));
    snapY = Math.max(0, Math.min(this.gridH - b.h, snapY));

    const moved = snapX !== b.x || snapY !== b.y;
    if (!this.collides(snapX, snapY, b.w, b.h, b)) {
      b.x = snapX;
      b.y = snapY;
    }

    this.dragging = null;
    this.draw();
    if (moved) this.logBoard();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Tab" && this.blocks.length > 0) {
      e.preventDefault();
      const idx = this.selected ? this.blocks.indexOf(this.selected) : -1;
      const len = this.blocks.length;
      const next = e.shiftKey ? (idx - 1 + len) % len : (idx + 1) % len;
      this.selected = this.blocks[next];
      this.draw();
      return;
    }

    if (this.selected && (e.key === "Delete" || e.key === "Backspace")) {
      e.preventDefault();
      this.blocks.splice(this.blocks.indexOf(this.selected), 1);
      this.selected = null;
      this.draw();
      this.logBoard();
      return;
    }

    if (!this.selected) return;

    let dx = 0, dy = 0;
    switch (e.key) {
      case "ArrowLeft":  dx = -1; break;
      case "ArrowRight": dx = 1;  break;
      case "ArrowUp":    dy = -1; break;
      case "ArrowDown":  dy = 1;  break;
      default: return;
    }

    e.preventDefault();

    const b = this.selected;

    if (e.shiftKey) {
      const neighbor = this.nearestBlockInDirection(b, dx, dy);
      if (neighbor) this.selected = neighbor;
      this.draw();
      return;
    }

    const nx = b.x + dx;
    const ny = b.y + dy;

    if (nx < 0 || ny < 0 || nx + b.w > this.gridW || ny + b.h > this.gridH) return;
    if (this.collides(nx, ny, b.w, b.h, b)) return;

    b.x = nx;
    b.y = ny;
    this.draw();
    this.logBoard();
  };

  applyPositions(positions: [number, number][]) {
    for (let i = 0; i < this.blocks.length && i < positions.length; i++) {
      this.blocks[i].x = positions[i][0];
      this.blocks[i].y = positions[i][1];
    }
    this.selected = null;
    this.draw();
  }

  getPositions(): [number, number][] {
    return this.blocks.map(b => [b.x, b.y]);
  }

  toJsBoard(): JsBoard {
    return {
      width: this.gridW,
      height: this.gridH,
      pieces: this.blocks.map((b) => {
        const shape: [number, number][] = [];
        for (let dy = 0; dy < b.h; dy++) {
          for (let dx = 0; dx < b.w; dx++) {
            shape.push([dx, dy]);
          }
        }
        return { shape, pos: [b.x, b.y] };
      }),
    };
  }

  private logBoard() {
    console.log(this.toJsBoard());
    this.onChange?.();
  }

  getState(): { gridW: number; gridH: number; blocks: { w: number; h: number; x: number; y: number }[] } {
    return {
      gridW: this.gridW,
      gridH: this.gridH,
      blocks: this.blocks.map(b => ({ w: b.w, h: b.h, x: b.x, y: b.y })),
    };
  }

  loadBlocks(blockDefs: { w: number; h: number; x: number; y: number }[]) {
    this.blocks = blockDefs.map(b => ({
      id: this.nextId++,
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      color: shapeColor(b.w, b.h),
    }));
    this.selected = null;
    this.draw();
  }

  private previewPositions: [number, number][] | null = null;

  showPreview(positions: [number, number][]) {
    this.previewPositions = positions;
    this.draw();
  }

  clearPreview() {
    this.previewPositions = null;
    this.draw();
  }

  destroy() {
    this.canvas.removeEventListener("mousedown", this.onMouseDown);
    this.canvas.removeEventListener("mousemove", this.onMouseMove);
    this.canvas.removeEventListener("mouseup", this.onMouseUp);
    this.canvas.removeEventListener("mouseleave", this.onMouseUp);
    window.removeEventListener("keydown", this.onKeyDown);
  }
}
