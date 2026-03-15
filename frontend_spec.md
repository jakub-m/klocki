# Frontend Spec

## Grid View

A 2D grid rendered on an HTML Canvas.

### Controls
- **Width / Height** inputs (1-20): set grid dimensions. Blocks that no longer fit are removed.
- **Add block** buttons: 1x1, 2x1, 1x2, 3x1, 1x3, 2x2. Places the block at the first free position (top-left scan) and selects it. Silently does nothing if no space.
- **Node limit** (default 1000) and **Edge limit** (default 10000) inputs control the maximum state space size.
- **Compute States** button: sends the current board to the WASM `get_all_states_for_board` function, logs the resulting state space to the console, and renders it as a 3D force-directed graph (using 3d-force-graph). Nodes are states, edges are transitions. Node dragging is disabled. The current state is highlighted in orange, visited nodes in yellow, unvisited in blue. Visited edges are highlighted in yellow. Clicking a graph node updates the board and highlights that node. Moving a piece on the board highlights the matching adjacent node. Hovering over a node temporarily shows that state on the main board (reverts on hover out).

### Grid
- Cell size: 60px.
- Light gray background with grid lines.
- Blocks are colored rectangles with a 2px border and padding. Blocks of the same shape (same width x height) share the same color.
- Blocks snap to integer grid positions.

### Selection & Movement
- Click a block to select it. A white highlight border indicates the selected block.
- Click empty space to deselect.
- Drag & drop blocks with the mouse. On release, snaps to nearest grid cell; reverts if collision.
- Tab cycles through blocks forward, Shift+Tab cycles backward.
- Arrow keys move the selected block by one cell in that direction.
- Shift+Arrow selects the nearest block in that direction.
- Movement is blocked if the target position is out of bounds or collides with another block.
- Delete/Backspace removes the selected block.

### URL State
- Board configuration is persisted in the URL query string: `?g=WxH&b=WxH@X,Y|WxH@X,Y|...`
- URL is updated on every board change (add/move/delete/resize).
- On page load, the board is restored from the URL if present.
