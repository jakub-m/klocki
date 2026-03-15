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
  const nodeLimitInput = document.getElementById("node-limit") as HTMLInputElement;
  const edgeLimitInput = document.getElementById("edge-limit") as HTMLInputElement;

  const saved = stateFromUrl();
  const initW = saved?.gridW ?? parseInt(widthInput.value);
  const initH = saved?.gridH ?? parseInt(heightInput.value);

  const grid = new Grid(canvas, initW, initH);

  if (saved) {
    widthInput.value = String(saved.gridW);
    heightInput.value = String(saved.gridH);
    if (saved.blocks.length > 0) grid.loadBlocks(saved.blocks);
  }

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

  document.getElementById("clear-blocks")!.addEventListener("click", () => {
    grid.loadBlocks([]);
    grid.onChange?.();
  });

  const graphContainer = document.getElementById("graph-container") as HTMLDivElement;
  let graph: ReturnType<typeof ForceGraph3D> | null = null;

  let stateNodes: { positions: [number, number][] }[] = [];
  let adjacency: Map<number, Set<number>> = new Map();
  let currentNodeId = -1;
  let visitedNodes: Set<number> = new Set();
  let visitedEdges: Set<string> = new Set();

  function edgeKey(a: number, b: number): string {
    return a < b ? `${a}-${b}` : `${b}-${a}`;
  }

  function positionsMatch(a: [number, number][], b: [number, number][]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i][0] !== b[i][0] || a[i][1] !== b[i][1]) return false;
    }
    return true;
  }

  function findMatchingNeighbor(positions: [number, number][]): number {
    if (currentNodeId < 0) return -1;
    const neighbors = adjacency.get(currentNodeId);
    if (!neighbors) return -1;
    for (const n of neighbors) {
      if (positionsMatch(stateNodes[n].positions, positions)) return n;
    }
    return -1;
  }

  function setCurrentNode(id: number) {
    const prev = currentNodeId;
    currentNodeId = id;
    visitedNodes.add(id);
    if (prev >= 0 && prev !== id) {
      visitedEdges.add(edgeKey(prev, id));
    }
    updateGraphColors();
  }

  function updateGraphColors() {
    if (!graph) return;
    graph.nodeColor((node: any) => {
      if (node.id === currentNodeId) return "#ff6600";
      if (visitedNodes.has(node.id)) return "#ffcc00";
      return "#6699ff";
    });
    graph.linkWidth((link: any) => {
      const src = typeof link.source === "object" ? link.source.id : link.source;
      const tgt = typeof link.target === "object" ? link.target.id : link.target;
      return visitedEdges.has(edgeKey(src, tgt)) ? 5 : 2;
    });
    graph.linkColor((link: any) => {
      const src = typeof link.source === "object" ? link.source.id : link.source;
      const tgt = typeof link.target === "object" ? link.target.id : link.target;
      return visitedEdges.has(edgeKey(src, tgt)) ? "#ffffff" : "#334466";
    });
  }

  grid.onChange = () => {
    const url = stateToUrl(grid.getState());
    window.history.replaceState(null, "", url);

    if (stateNodes.length > 0) {
      const pos = grid.getPositions();
      const neighbor = findMatchingNeighbor(pos);
      if (neighbor >= 0) setCurrentNode(neighbor);
    }
  };

  computeBtn.addEventListener("click", () => {
    const board = grid.toJsBoard();
    board.node_limit = parseInt(nodeLimitInput.value) || 1000;
    board.edge_limit = parseInt(edgeLimitInput.value) || 10000;
    try {
      const stateSpace = get_all_states_for_board(board);
      console.log(stateSpace);

      stateNodes = stateSpace.nodes;
      visitedNodes = new Set();
      visitedEdges = new Set();

      adjacency = new Map();
      for (const [a, b] of stateSpace.edges as [number, number][]) {
        if (!adjacency.has(a)) adjacency.set(a, new Set());
        if (!adjacency.has(b)) adjacency.set(b, new Set());
        adjacency.get(a)!.add(b);
        adjacency.get(b)!.add(a);
      }

      const graphData = {
        nodes: stateSpace.nodes.map((_: unknown, i: number) => ({ id: i })),
        links: stateSpace.edges.map(([source, target]: [number, number]) => ({ source, target })),
      };

      const onNodeClick = (node: { id: number }) => {
        setCurrentNode(node.id);
        grid.applyPositions(stateNodes[node.id].positions);
      };

      const onNodeHover = (node: { id: number } | null) => {
        if (node) {
          grid.showPreview(stateNodes[node.id].positions);
        } else {
          grid.clearPreview();
        }
      };

      if (graph) {
        graph.graphData(graphData);
      } else {
        graph = ForceGraph3D({ controlType: "trackball" })(graphContainer)
          .graphData(graphData)
          .nodeLabel(() => "")
          .onNodeClick(onNodeClick as any)
          .onNodeHover(onNodeHover as any)
          .enableNodeDrag(false)
          .linkColor(() => "#334466")
          .width(800)
          .height(600);
      }

      setCurrentNode(0);
    } catch (e) {
      console.error("Failed to compute state space:", e);
    }
  });
}

main();
