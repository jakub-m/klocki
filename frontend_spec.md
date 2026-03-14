# Frontend Spec

## Grid View

A 2D grid rendered on an HTML Canvas.

### Controls
- **Width / Height** inputs (1-20): set grid dimensions. Blocks that no longer fit are removed.
- **Add block** buttons: 1x1, 2x1, 1x2, 2x2. Places the block at the first free position (top-left scan). Alerts if no space.
- **Compute States** button: sends the current board to the WASM `get_all_states_for_board` function and logs the resulting state space to the console.

### Grid
- Cell size: 60px.
- Light gray background with grid lines.
- Blocks are colored rectangles with a 2px border and padding. Blocks of the same shape (same width x height) share the same color.
- Blocks snap to integer grid positions.

### Selection & Movement
- Click a block to select it. A white highlight border indicates the selected block.
- Click the same block again or click empty space to deselect.
- Tab cycles through blocks forward, Shift+Tab cycles backward.
- Arrow keys move the selected block by one cell in that direction.
- Shift+Arrow selects the nearest block in that direction.
- Movement is blocked if the target position is out of bounds or collides with another block.
- Delete/Backspace removes the selected block.
