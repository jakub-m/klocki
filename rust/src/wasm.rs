use crate::klocki::*;
use crate::state_space::*;
use serde::{Deserialize, Serialize};
use std::rc::Rc;
use wasm_bindgen::prelude::*;

#[derive(Deserialize, Serialize)]
pub struct JsBoard {
    pub width: u64,
    pub height: u64,
    pub pieces: Vec<JsPiece>,
    #[serde(default)]
    pub node_limit: Option<usize>,
    #[serde(default)]
    pub edge_limit: Option<usize>,
}

#[derive(Deserialize, Serialize)]
pub struct JsPiece {
    pub shape: Vec<JsXY>,
    pub pos: JsXY,
}

pub type JsXY = (u64, u64);

fn js_xy_to_xy((x, y): JsXY) -> XY {
    XY::new(x as i8, y as i8)
}

fn xy_to_js_xy(xy: &XY) -> JsXY {
    (xy.x as u64, xy.y as u64)
}

#[derive(Serialize)]
pub struct JsStateSpace {
    pub nodes: Vec<JsPlacement>,
    pub edges: Vec<(usize, usize)>,
}

#[derive(Serialize)]
pub struct JsPlacement {
    pub positions: Vec<JsXY>,
}

#[wasm_bindgen]
pub fn get_all_states_for_board(config: JsValue) -> Result<JsValue, JsError> {
    let js_board: JsBoard = serde_wasm_bindgen::from_value(config)?;

    let dim = XY::new(js_board.width as i8, js_board.height as i8);
    let raw_pieces: Vec<Piece> = js_board
        .pieces
        .iter()
        .map(|p| Piece {
            shape: p.shape.iter().copied().map(js_xy_to_xy).collect(),
        })
        .collect();
    let positions: Vec<XY> = js_board.pieces.iter().map(|p| js_xy_to_xy(p.pos)).collect();
    let pieces = assign_kinds_to_pieces_by_shape(&raw_pieces);

    let board = Rc::new(Board::new(dim, &pieces).map_err(|e| JsError::new(&e))?);
    let placement = Rc::new(Placement::new(board, &positions).map_err(|e| JsError::new(&e))?);
    let node_limit = js_board.node_limit.map(NodeLimit);
    let edge_limit = js_board.edge_limit.map(EdgeLimit);
    let state_space = StateSpace::generate_new(&placement, edge_limit, node_limit);

    let js_state_space = JsStateSpace {
        nodes: state_space
            .nodes()
            .iter()
            .map(|p| JsPlacement {
                positions: p.positions().iter().map(xy_to_js_xy).collect(),
            })
            .collect(),
        edges: state_space.edges().to_vec(),
    };

    Ok(serde_wasm_bindgen::to_value(&js_state_space)?)
}
