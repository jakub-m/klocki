use serde::{Deserialize, Serialize};
use std::rc::Rc;
use wasm_bindgen::prelude::*;

mod klocki;
mod state_space;
pub use klocki::*;
pub use state_space::*;

#[wasm_bindgen]
pub fn greet(name: &str) -> String {
    format!("Hello from Rust/WASM, {}!", name)
}

#[wasm_bindgen]
pub fn add(a: i32, b: i32) -> i32 {
    a + b
}

#[derive(Deserialize, Serialize)]
pub struct JsBoard {
    pub width: u64,
    pub height: u64,
    pub pieces: Vec<JsPiece>,
}

#[derive(Deserialize, Serialize)]
pub struct JsPiece {
    pub dots: Vec<JsXY>,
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
    let pieces: Vec<Piece> = js_board
        .pieces
        .iter()
        .map(|p| Piece {
            dots: p.dots.iter().copied().map(js_xy_to_xy).collect(),
        })
        .collect();
    let positions: Vec<XY> = js_board.pieces.iter().map(|p| js_xy_to_xy(p.pos)).collect();

    let board = Rc::new(Board::new(dim, &pieces));
    let placement = Rc::new(Placement::new(board, &positions).map_err(|e| JsError::new(&e))?);
    let state_space = StateSpace::new(&placement);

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
