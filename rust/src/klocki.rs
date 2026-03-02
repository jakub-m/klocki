use std::{fmt, ops::Add};

#[derive(Debug)]
pub struct Board {
    /// Dimensions of the board. Must be positive.
    pub dim: XY,

    /// The [Piece]s that are placed on this board.
    pub pieces: Vec<Piece>,

    /// Placement of the pieces. The len. of [placement] is the same as [pieces].
    pub placement: Vec<XY>,
}

impl Board {}

const CHARS: &[char] = &[
    '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i',
    'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'y', 'z',
];
const EMPTY_CHAR: char = '_';

impl fmt::Display for Board {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let grid = if let Some(g) = LookupGrid::new(self, LookupGridCreate::Any) {
            g
        } else {
            return write!(f, "<illegal board?>");
        };
        let mut i = 0_usize;
        for _ in 0..self.dim.y {
            for _ in 0..self.dim.x {
                let c = match grid.fields[i] {
                    c if c == EMPTY_FIELD => EMPTY_CHAR,
                    c if c < CHARS.len() => CHARS[c],
                    _ => '?',
                };
                write!(f, "{}", c)?;
                i += 1;
            }
            write!(f, "\n")?;
        }

        Ok(())
    }
}

/// A grid that denotes which pieces are placed where on the board.
pub struct LookupGrid<'a> {
    board: &'a Board,
    fields: Vec<usize>,
}

const EMPTY_FIELD: usize = usize::MAX;

enum LookupGridCreate {
    OnlyLegal,
    Any,
}

impl<'a> LookupGrid<'a> {
    /// Return the [LookupGrid] only if it is legal, that is, no piece goes outside the board.
    fn new_legal(board: &'a Board, mode: LookupGridCreate) -> Option<Self> {
        Self::new(board, LookupGridCreate::OnlyLegal)
    }

    fn new(board: &'a Board, mode: LookupGridCreate) -> Option<Self> {
        let dim_x = board.dim.x;
        let dim_y = board.dim.y;
        if dim_x <= 0 || dim_y <= 0 {
            panic!("illegal board dim {:?}, this should not happen", board.dim);
        }
        let mut fields: Vec<usize> = vec![EMPTY_FIELD; (dim_x * dim_y) as usize];
        for (i, (piece, placement)) in board.pieces.iter().zip(board.placement.iter()).enumerate() {
            for dot in &piece.dots {
                let dot_shifted = *dot + *placement;
                if board.dim.contains(dot_shifted) {
                    fields[(dim_x * dot_shifted.y + dot_shifted.x) as usize] = i;
                } else {
                    match mode {
                        LookupGridCreate::OnlyLegal => return None,
                        LookupGridCreate::Any => continue,
                    }
                }
            }
        }
        Some(Self { board, fields })
    }
}

/// A single piece , like 2x1.
#[derive(Debug)]
pub struct Piece {
    /// Tells which parts of the board are taken by this [Piece], relative to (0,0).
    pub dots: Vec<XY>,
}
impl Piece {
    pub fn new_block(x: usize, y: usize) -> Self {
        let mut dots = Vec::with_capacity(x * y);
        for iy in 0..y {
            for ix in 0..x {
                dots.push(XY {
                    x: ix as i8,
                    y: iy as i8,
                })
            }
        }
        Self { dots }
    }
}

#[derive(Copy, Clone, Debug)]
pub struct XY {
    pub x: i8,
    pub y: i8,
}

impl XY {
    pub fn new(x: i8, y: i8) -> Self {
        Self { x, y }
    }

    // Assume that [self] is a box of dimensions of [XY], starting at 0,0. Checks of other is within this box.
    fn contains(self, other: XY) -> bool {
        other.x >= 0 && other.y >= 0 && other.x < self.x && other.y < self.y
    }
}

impl Add for XY {
    type Output = XY;

    fn add(self, rhs: Self) -> Self::Output {
        XY {
            x: self.x + rhs.x,
            y: self.y + rhs.y,
        }
    }
}
