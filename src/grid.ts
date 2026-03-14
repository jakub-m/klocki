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

  constructor(canvas: HTMLCanvasElement, gridW: number, gridH: number) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.gridW = gridW;
    this.gridH = gridH;
    this.resize();

    this.canvas.addEventListener("click", this.onClick);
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

    this.blocks.push({
      id: this.nextId++,
      x: pos.x,
      y: pos.y,
      w,
      h,
      color: shapeColor(w, h),
    });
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

    for (const b of this.blocks) {
      this.drawBlock(b, b.x * cs, b.y * cs);
    }

    if (this.selected) {
      const s = this.selected;
      const pad = 2;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 3;
      ctx.strokeRect(s.x * cs + pad, s.y * cs + pad, s.w * cs - pad * 2, s.h * cs - pad * 2);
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

  private onClick = (e: MouseEvent) => {
    const { x, y } = this.canvasCoords(e);
    const block = this.blockAt(x, y);
    // toggle selection: click same block deselects, click empty deselects
    this.selected = block === this.selected ? null : block;
    this.draw();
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
  }

  destroy() {
    this.canvas.removeEventListener("click", this.onClick);
    window.removeEventListener("keydown", this.onKeyDown);
  }
}
