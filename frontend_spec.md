# Frontend Spec

## Grid View

A 2D grid rendered on an HTML Canvas.

### Controls
- **Width / Height** inputs (1-20): set grid dimensions. Blocks that no longer fit are removed.
- **Add block** buttons: 1x1, 2x1, 1x2, 2x2. Places the block at the first free position (top-left scan). Alerts if no space.

### Grid
- Cell size: 60px.
- Light gray background with grid lines.
- Blocks are colored rectangles with a 2px border and padding.
- Blocks snap to integer grid positions.

### Drag & Drop
- Click a block to start dragging. The block renders on top during the drag.
- Block follows the mouse smoothly while dragging.
- On release, the block snaps to the nearest grid cell.
- If the snapped position is out of bounds or collides with another block, the block reverts to its original position.
