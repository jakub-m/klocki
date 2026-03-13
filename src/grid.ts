export interface Block {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

const BLOCK_COLORS = ["#4a90d9", "#d94a4a", "#4ad94a", "#d9d94a", "#d94ad9", "#4ad9d9"];

export class Grid {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cellSize = 60;
  private gridW: number;
  private gridH: number;
  private blocks: Block[] = [];
  private nextId = 0;

  private dragging: Block | null = null;
  // offset from block's top-left corner to mouse position in grid units
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  // pixel position during drag for smooth rendering before snap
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
  }

  resize() {
    this.canvas.width = this.gridW * this.cellSize;
    this.canvas.height = this.gridH * this.cellSize;
    this.draw();
  }

  setGridSize(w: number, h: number) {
    this.gridW = w;
    this.gridH = h;
    // remove blocks that no longer fit
    this.blocks = this.blocks.filter(
      (b) => b.x + b.w <= this.gridW && b.y + b.h <= this.gridH
    );
    this.resize();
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
      color: BLOCK_COLORS[this.blocks.length % BLOCK_COLORS.length],
    });
    this.draw();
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

    // blocks (draw non-dragging first, then dragging on top)
    for (const b of this.blocks) {
      if (b === this.dragging) continue;
      this.drawBlock(b, b.x * cs, b.y * cs);
    }

    if (this.dragging) {
      this.drawBlock(this.dragging, this.dragPixelX, this.dragPixelY);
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

  private onMouseDown = (e: MouseEvent) => {
    const { x, y } = this.canvasCoords(e);
    const block = this.blockAt(x, y);
    if (!block) return;

    this.dragging = block;
    this.dragOffsetX = x - block.x * this.cellSize;
    this.dragOffsetY = y - block.y * this.cellSize;
    this.dragPixelX = block.x * this.cellSize;
    this.dragPixelY = block.y * this.cellSize;

    // move to end of array so it renders on top
    const idx = this.blocks.indexOf(block);
    this.blocks.splice(idx, 1);
    this.blocks.push(block);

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
    // snap to nearest grid cell
    let snapX = Math.round(this.dragPixelX / this.cellSize);
    let snapY = Math.round(this.dragPixelY / this.cellSize);

    // clamp to grid bounds
    snapX = Math.max(0, Math.min(this.gridW - b.w, snapX));
    snapY = Math.max(0, Math.min(this.gridH - b.h, snapY));

    // if snapped position collides, revert to original
    if (this.collides(snapX, snapY, b.w, b.h, b)) {
      // keep original position (already stored in b.x, b.y)
    } else {
      b.x = snapX;
      b.y = snapY;
    }

    this.dragging = null;
    this.draw();
  };

  destroy() {
    this.canvas.removeEventListener("mousedown", this.onMouseDown);
    this.canvas.removeEventListener("mousemove", this.onMouseMove);
    this.canvas.removeEventListener("mouseup", this.onMouseUp);
    this.canvas.removeEventListener("mouseleave", this.onMouseUp);
  }
}
