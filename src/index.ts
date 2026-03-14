import { Grid } from "./grid";
import init, { get_all_states_for_board } from "../rust/pkg/klocki_wasm.js";
import ForceGraph3D from "3d-force-graph";

async function main() {
  await init();

  const widthInput = document.getElementById("grid-width") as HTMLInputElement;
  const heightInput = document.getElementById("grid-height") as HTMLInputElement;
  const canvas = document.getElementById("grid-canvas") as HTMLCanvasElement;
  const computeBtn = document.getElementById("compute-states") as HTMLButtonElement;

  const grid = new Grid(canvas, parseInt(widthInput.value), parseInt(heightInput.value));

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
      if (!grid.addBlock(w, h)) {
        alert("No space on the grid for this block.");
      }
    });
  });

  const graphContainer = document.getElementById("graph-container") as HTMLDivElement;
  let graph: ReturnType<typeof ForceGraph3D> | null = null;

  computeBtn.addEventListener("click", () => {
    const board = grid.toJsBoard();
    try {
      const stateSpace = get_all_states_for_board(board);
      console.log(stateSpace);

      const graphData = {
        nodes: stateSpace.nodes.map((_: unknown, i: number) => ({ id: i })),
        links: stateSpace.edges.map(([source, target]: [number, number]) => ({ source, target })),
      };

      if (graph) {
        graph.graphData(graphData);
      } else {
        graph = ForceGraph3D()(graphContainer)
          .graphData(graphData)
          .nodeLabel((node: { id: number }) => `State ${node.id}`)
          .width(800)
          .height(600);
      }
    } catch (e) {
      console.error("Failed to compute state space:", e);
    }
  });
}

main();
