use klocki_wasm::{Board, Piece, XY};

fn main() {
    let board = Board {
        dim: XY { x: 5, y: 4 },
        pieces: vec![
            Piece::new_block(2, 2),
            Piece::new_block(1, 2),
            Piece::new_block(2, 1),
        ],
        placement: vec![XY::new(0, 0), XY::new(2, 0), XY::new(2, 2)],
    };
    println!("{}", board);
}
