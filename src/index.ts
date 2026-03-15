import { Grid } from "./grid";
import init, { get_all_states_for_board } from "../rust/pkg/klocki_wasm.js";
import ForceGraph3D from "3d-force-graph";

// URL format: ?g=WxH&b=WxH@X,Y|WxH@X,Y|...
function stateToUrl(state: { gridW: number; gridH: number; blocks: { w: number; h: number; x: number; y: number }[] }): string {
  const params = new URLSearchParams();
  params.set("g", `${state.gridW}x${state.gridH}`);
  if (state.blocks.length > 0) {
    params.set("b", state.blocks.map(b => `${b.w}x${b.h}@${b.x},${b.y}`).join("|"));
  }
  return `${window.location.pathname}?${params}`;
}

function stateFromUrl(): { gridW: number; gridH: number; blocks: { w: number; h: number; x: number; y: number }[] } | null {
  const params = new URLSearchParams(window.location.search);
  const g = params.get("g");
  if (!g) return null;
  const [gw, gh] = g.split("x").map(Number);
  if (!gw || !gh) return null;
  const blocks: { w: number; h: number; x: number; y: number }[] = [];
  const b = params.get("b");
  if (b) {
    for (const part of b.split("|")) {
      const [shape, pos] = part.split("@");
      const [w, h] = shape.split("x").map(Number);
      const [x, y] = pos.split(",").map(Number);
      if (w && h && x >= 0 && y >= 0) blocks.push({ w, h, x, y });
    }
  }
  return { gridW: gw, gridH: gh, blocks };
}

async function main() {
  await init();

  const widthInput = document.getElementById("grid-width") as HTMLInputElement;
  const heightInput = document.getElementById("grid-height") as HTMLInputElement;
  const canvas = document.getElementById("grid-canvas") as HTMLCanvasElement;
  const computeBtn = document.getElementById("compute-states") as HTMLButtonElement;

  const saved = stateFromUrl();
  const initW = saved?.gridW ?? parseInt(widthInput.value);
  const initH = saved?.gridH ?? parseInt(heightInput.value);

  const grid = new Grid(canvas, initW, initH);

  if (saved) {
    widthInput.value = String(saved.gridW);
    heightInput.value = String(saved.gridH);
    if (saved.blocks.length > 0) grid.loadBlocks(saved.blocks);
  }

  grid.onChange = () => {
    const url = stateToUrl(grid.getState());
    window.history.replaceState(null, "", url);
  };

  const applySize = () => {
    const w = parseInt(widthInput.value) || 1;
    const h = parseInt(heightInput.value) || 1;
    grid.setGridSize(w, h);
  };
  widthInput.addEventListener("change", applySize);
  heightInput.addEventListener("change", applySize);

  document.querySelectorAll<HTMLButtonElement>("[data-add-block]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [w, h] = btn.dataset.addBlock!.split("x").map(Number);
      grid.addBlock(w, h);
    });
  });

  const graphContainer = document.getElementById("graph-container") as HTMLDivElement;
  let graph: ReturnType<typeof ForceGraph3D> | null = null;

  let stateNodes: { positions: [number, number][] }[] = [];

  computeBtn.addEventListener("click", () => {
    const board = grid.toJsBoard();
    try {
      const stateSpace = get_all_states_for_board(board);
      console.log(stateSpace);

      stateNodes = stateSpace.nodes;

      const graphData = {
        nodes: stateSpace.nodes.map((_: unknown, i: number) => ({ id: i })),
        links: stateSpace.edges.map(([source, target]: [number, number]) => ({ source, target })),
      };

      const onNodeClick = (node: { id: number }) => {
        grid.applyPositions(stateNodes[node.id].positions);
      };

      if (graph) {
        graph.graphData(graphData);
      } else {
        graph = ForceGraph3D({ controlType: "trackball" })(graphContainer)
          .graphData(graphData)
          .nodeLabel((node: { id: number }) => `State ${node.id}`)
          .onNodeClick(onNodeClick as any)
          .enableNodeDrag(false)
          .width(800)
          .height(600);
      }
    } catch (e) {
      console.error("Failed to compute state space:", e);
    }
  });
}

main();
