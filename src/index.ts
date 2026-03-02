import init, { greet, add } from "../rust/pkg/klocki_wasm.js";

async function main() {
  await init();

  const output = document.getElementById("output")!;
  output.textContent = [greet("klocki"), `2 + 3 = ${add(2, 3)}`].join("\n");
}

main();
