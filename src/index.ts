import { Grid } from "./grid";

function main() {
  const widthInput = document.getElementById("grid-width") as HTMLInputElement;
  const heightInput = document.getElementById("grid-height") as HTMLInputElement;
  const canvas = document.getElementById("grid-canvas") as HTMLCanvasElement;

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
}

main();
