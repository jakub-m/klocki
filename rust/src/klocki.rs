use std::{
    collections::HashMap,
    fmt::{self},
    hash::Hash,
    ops::{Add, Sub},
    rc::Rc,
};

/// Represents the board with pieces but not yet places on the board. The
/// placement changes, the Board (with is size and possible pieces) does not
/// change.
#[derive(Debug, Clone)]
pub struct Board {
    /// Dimensions of the board. Must be positive.
    dim: XY,

    /// The [Piece]s that are placed on this board. [Piece]s ar separate from
    /// [placement] because placement can change, and pieces don't really change.
    pieces: Vec<PieceOfKind>,
}

/// A [Kind] is associated with a unique kind. If two pieces have the same kind,
/// they are equivalent (like, two 1x1 shapes of the same color).
/// Pieces with different shape must have different [Kind].
#[derive(Debug, Clone, Copy, Hash, PartialEq)]
struct Kind(usize);
impl Eq for Kind {}

#[derive(Debug, Clone)]
pub struct PieceOfKind((Piece, Kind));

/// Assign kinds to pieces based on shape
pub fn assign_kinds_to_pieces_by_shape(pieces: &[Piece]) -> Vec<PieceOfKind> {
    let mut known_kinds: HashMap<Shape, Kind> = HashMap::new();
    let mut pieces_of_kind: Vec<PieceOfKind> = Vec::new();

    for piece in pieces {
        let mut shape = piece.shape.to_owned();
        shape.sort(); // this is for equivalence of different order of dots that build the shapes.
        if let Some(kind) = known_kinds.get(&shape) {
            pieces_of_kind.push(PieceOfKind((piece.clone(), *kind)));
        } else {
            let kind = Kind(known_kinds.len());
            known_kinds.insert(shape, kind);
            pieces_of_kind.push(PieceOfKind((piece.clone(), kind)));
        }
    }
    pieces_of_kind
}

impl Board {
    pub fn new(dim: XY, pieces: &[PieceOfKind]) -> Result<Board, String> {
        let mut kinds: HashMap<Kind, &Shape> = HashMap::new();
        for PieceOfKind((piece, kind)) in pieces {
            if let Some(known_shape_for_kind) = kinds.get(kind) {
                if *known_shape_for_kind != &piece.shape {
                    return Err(
                        "Illegal. Two pieces of distinct shape have the same Kind.".to_string()
                    );
                }
            } else {
                kinds.insert(kind.clone(), &piece.shape);
            }
        }

        Ok(Board {
            dim,
            pieces: pieces.iter().map(|p| p.clone()).collect(),
        })
    }
}

#[derive(Debug)]
pub struct Placement {
    board: Rc<Board>,
    /// Placement of the pieces. Size of positions must be the same as the size of [Board::pieces].
    positions: Vec<XY>,
    lookup: LookupGrid,
}

impl Placement {
    /// For tests, take a string that shows the board, and return the [Placement].
    /// Same characters in the string contribute to the same [Piece].
    pub fn from_string_view(view: &str) -> Self {
        let mut char_to_shape: HashMap<char, Shape> = HashMap::new();
        for (i_row, row) in view.trim().split("\n").enumerate() {
            let row = row.trim();
            for (i_col, field) in row.chars().enumerate() {
                if [' ', '.', '_'].contains(&field) {
                    continue;
                }
                let xy = XY::new(i_col as i8, i_row as i8);
                if let Some(shape) = char_to_shape.get_mut(&field) {
                    shape.push(xy);
                } else {
                    char_to_shape.insert(field, vec![xy]);
                }
            }
        }

        let board_dim_x = char_to_shape
            .values()
            .flat_map(|s| s.iter().map(|xy| xy.x))
            .max()
            .unwrap()
            + 1;
        let board_dim_y = char_to_shape
            .values()
            .flat_map(|s| s.iter().map(|xy| xy.y))
            .max()
            .unwrap()
            + 1;
        let dim = XY::new(board_dim_x, board_dim_y);

        let mut pieces: Vec<Piece> = Vec::new();
        let mut positions: Vec<XY> = Vec::new();

        for (_, shape) in char_to_shape {
            let min_x = shape.iter().map(|xy| xy.x).min().unwrap();
            let min_y = shape.iter().map(|xy| xy.y).min().unwrap();
            let pos = XY::new(min_x, min_y);
            let shape: Shape = shape.iter().map(|p| *p - pos).collect();
            pieces.push(Piece { shape });
            positions.push(pos);
        }

        let pieces = assign_kinds_to_pieces_by_shape(&pieces);
        let board = Rc::new(Board::new(dim, &pieces).unwrap());
        Placement::new(board, &positions).unwrap()
    }

    pub fn new(board: Rc<Board>, positions: &[XY]) -> Result<Placement, String> {
        let positions: Vec<XY> = positions.iter().cloned().collect();
        if positions.len() != board.pieces.len() {
            return Err("number of pieces and positions should match".to_string());
        }

        let lookup = if let Some(g) =
            LookupGrid::new(Rc::clone(&board), &positions, LookupGridCreate::OnlyLegal)
        {
            g
        } else {
            if let Some(g) = LookupGrid::new(board, &positions, LookupGridCreate::Any) {
                return Err(format!("the resulting grid seems illegal:\n{g}"));
            } else {
                return Err("the resulting grid seems illegal".to_string());
            }
        };

        Ok(Placement {
            board,
            positions,
            lookup,
        })
    }

    pub fn positions(&self) -> &[XY] {
        &self.positions
    }

    /// Take each piece and move each piece's positoin by 1 (4 directions). Return legal placements.
    pub fn get_next_placements(&self) -> Vec<Placement> {
        let mut new_placements: Vec<Placement> = Vec::new();
        for i in 0..self.positions.len() {
            for delta in &[XY::new(1, 0), XY::new(-1, 0), XY::new(0, 1), XY::new(0, -1)] {
                if let Ok(new_placement) = self.change_nth_position(i, |pos| pos + *delta) {
                    new_placements.push(new_placement);
                }
            }
        }
        new_placements
    }

    /// Change the nth position in the [Placement]. If the resulting placement is legal, then return Ok, otherwise Err.
    fn change_nth_position<F>(&self, i: usize, update_func: F) -> Result<Placement, String>
    where
        F: Fn(XY) -> XY,
    {
        let positions = {
            let mut positions = self.positions.clone();
            let pos = positions.get_mut(i).ok_or("no such position")?;
            *pos = update_func(*pos); // update the position
            positions
        };
        // Possible optimization: use self.lookup to easily determine if updated position is legal. Do it so by checking if the piece at
        // the potential new position overlaps with any other pieces.
        Placement::new(Rc::clone(&self.board), &positions)
    }
}

impl Hash for Placement {
    fn hash<H: std::hash::Hasher>(&self, state: &mut H) {
        self.lookup.hash(state)
    }
}

/// Equality check is done by comparision of [LookupGrid]s by [Kind] of the pieces.
impl PartialEq for Placement {
    fn eq(&self, other: &Self) -> bool {
        for (self_row, other_row) in self.lookup.fields.iter().zip(other.lookup.fields.iter()) {
            for (self_field, other_field) in self_row.iter().zip(other_row.iter()) {
                match (self_field, other_field) {
                    (None, None) => continue,
                    (None, Some(_)) => return false,
                    (Some(_), None) => return false,
                    (Some(self_i), Some(other_i)) => {
                        let PieceOfKind((_, self_kind)) = self.board.pieces[*self_i];
                        let PieceOfKind((_, other_kind)) = other.board.pieces[*other_i];
                        if self_kind != other_kind {
                            return false;
                        }
                    }
                }
            }
        }
        true
    }
}

impl Eq for Placement {}

const CHARS: &[char] = &[
    '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i',
    'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'y', 'z',
];
const EMPTY_CHAR: char = '_';

impl fmt::Display for Placement {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.lookup)
    }
}

impl fmt::Display for LookupGrid {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        for row in &self.fields {
            for field in row {
                let c = if let Some(field) = field {
                    let field = *field;
                    if field < CHARS.len() {
                        CHARS[field]
                    } else {
                        '?'
                    }
                } else {
                    EMPTY_CHAR
                };
                write!(f, "{}", c)?;
            }
            write!(f, "\n")?;
        }
        Ok(())
    }
}

/// A grid that denotes which pieces are placed where on the board.
#[derive(Debug)]
pub struct LookupGrid {
    board: Rc<Board>,
    /// The values of the vector are the indexes of the pieces in the [Board::pieces].
    /// Indexing is: row, then column.
    fields: Vec<Vec<PieceIndex>>,
}

/// Index of particular [Piece] in [Board].
type PieceIndex = Option<usize>;

enum LookupGridCreate {
    OnlyLegal,
    Any,
}

impl LookupGrid {
    fn new(board: Rc<Board>, positions: &[XY], mode: LookupGridCreate) -> Option<Self> {
        let dim_x = board.dim.x;
        let dim_y = board.dim.y;
        if dim_x <= 0 || dim_y <= 0 {
            panic!("illegal board dim {:?}, this should not happen", board.dim);
        }
        let empty_row: Vec<PieceIndex> = (0..dim_x).map(|_| None).collect();
        let mut fields: Vec<Vec<PieceIndex>> = (0..dim_y).map(|_| empty_row.clone()).collect();
        drop(empty_row);

        for (i_piece, (PieceOfKind((piece, _kind)), placement)) in
            board.pieces.iter().zip(positions.iter()).enumerate()
        {
            // Got concrete piece, now iterate over all the "dots" that a piece
            // is composed of and put the index of the piece in the
            // corresponding fields of the lookup grid.
            for dot in &piece.shape {
                let dot_shifted = *dot + *placement;
                let is_legal = if dot_shifted.y >= 0
                    && let Some(row_mut) = fields.get_mut(dot_shifted.y as usize)
                {
                    if dot_shifted.x >= 0
                        && let Some(field) = row_mut.get_mut(dot_shifted.x as usize)
                    {
                        if field.is_some() {
                            // illegal. tie field is already taken by other piece.
                            false
                        } else {
                            *field = Some(i_piece);
                            true
                        }
                    } else {
                        // illegal, col outside.
                        false
                    }
                } else {
                    // illegal, row outside.
                    false
                };

                if !is_legal && let LookupGridCreate::OnlyLegal = mode {
                    return None;
                }
            }
        }
        Some(Self { board, fields })
    }
}

/// LookupGrid is hashed by [Kind]. That is, two [Piece]s of the same kind are equivalent!
impl Hash for LookupGrid {
    fn hash<H: std::hash::Hasher>(&self, state: &mut H) {
        for (i_row, row) in self.fields.iter().enumerate() {
            for (i_field, field) in row.iter().enumerate() {
                let kind: Option<Kind> = if let Some(field) = field {
                    let PieceOfKind((_, kind)) = self.board.pieces[*field];
                    Some(kind)
                } else {
                    None
                };
                (i_row, i_field, kind).hash(state)
            }
        }
    }
}

/// A single piece , like 2x1.
#[derive(Clone, Debug)]
pub struct Piece {
    /// Tells which parts of the board are taken by this [Piece], relative to (0,0).
    pub shape: Shape,
}

type Shape = Vec<XY>;

impl Piece {
    pub fn new_block(x: usize, y: usize) -> Self {
        let mut shape = Vec::with_capacity(x * y);
        for iy in 0..y {
            for ix in 0..x {
                shape.push(XY {
                    x: ix as i8,
                    y: iy as i8,
                })
            }
        }
        Self { shape }
    }
}

#[derive(Copy, Clone, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct XY {
    pub x: i8,
    pub y: i8,
}

impl XY {
    pub fn new(x: i8, y: i8) -> Self {
        Self { x, y }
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

impl Sub for XY {
    type Output = XY;

    fn sub(self, rhs: Self) -> Self::Output {
        XY {
            x: self.x - rhs.x,
            y: self.y - rhs.y,
        }
    }
}

#[cfg(test)]
mod tests {
    use std::hash::{DefaultHasher, Hasher};

    use super::*;

    #[test]
    fn test_simple_board() {
        let board = Rc::new(get_simple_board());
        let placement = Placement::new(board, &get_simple_positions()).unwrap();
        let expected = r#"
                00_1_
                00_1_
                22_1_
                _____
            "#;
        assert_placement(&placement, expected);
    }

    #[test]
    fn test_move_piece() {
        let board = Rc::new(get_simple_board());
        let placement = Placement::new(board, &get_simple_positions()).unwrap();
        let placement = placement
            .change_nth_position(0, |pos| pos + XY::new(1, 0))
            .unwrap();
        let expected = r#"
                _001_
                _001_
                22_1_
                _____
            "#;
        assert_placement(&placement, expected);
    }

    #[test]
    fn test_move_piece_illegal() {
        let board = Rc::new(get_simple_board());
        let placement = Placement::new(board, &get_simple_positions()).unwrap();
        let placement = placement.change_nth_position(0, |pos| pos + XY::new(0, 1));
        assert!(placement.is_err());
    }

    #[test]
    fn test_next_placements_trivial_1x1() {
        let pieces = assign_kinds_to_pieces_by_shape(&[Piece::new_block(1, 1)]);
        let board = Rc::new(Board::new(XY { x: 3, y: 3 }, &pieces).unwrap());
        let placement = Placement::new(board, &[XY::new(1, 1)]).unwrap();
        let mut placement_strings: Vec<String> = placement
            .get_next_placements()
            .iter()
            .map(|p| trim(&format!("{}", p)))
            .collect();
        placement_strings.sort();
        let actual = placement_strings.join("\n\n");
        let expected = trim(
            r#"
            _0_
            ___
            ___

            ___
            0__
            ___

            ___
            __0
            ___

            ___
            ___
            _0_
        "#,
        );

        assert_eq!(
            actual, expected,
            "actual:\n{actual}\n\nexpected:\n{expected}"
        );
    }

    #[test]
    fn test_next_placements_trivial_2x2() {
        let pieces = assign_kinds_to_pieces_by_shape(&[Piece::new_block(2, 2)]);
        let board = Rc::new(Board::new(XY { x: 3, y: 3 }, &pieces).unwrap());
        let placement = Placement::new(board, &[XY::new(0, 0)]).unwrap();
        let mut placement_strings: Vec<String> = placement
            .get_next_placements()
            .iter()
            .map(|p| trim(&format!("{}", p)))
            .collect();
        placement_strings.sort();
        let actual = placement_strings.join("\n\n");
        let expected = trim(
            r#"
            _00
            _00
            ___

            ___
            00_
            00_
        "#,
        );

        assert_eq!(
            actual, expected,
            "actual:\n{actual}\n\nexpected:\n{expected}"
        );
    }

    #[test]
    fn test_next_placements_two_2x1_1x2() {
        let pieces =
            assign_kinds_to_pieces_by_shape(&[Piece::new_block(1, 2), Piece::new_block(2, 1)]);
        let board = Rc::new(Board::new(XY { x: 3, y: 3 }, &pieces).unwrap());

        let placement = match Placement::new(board, &[XY::new(0, 0), XY::new(1, 2)]) {
            Ok(p) => p,
            Err(e) => {
                panic!("{}", e);
            }
        };
        assert_placement(
            // initial placement
            &placement,
            r#"
            0__
            0__
            _11
        "#,
        );

        let mut placement_strings: Vec<String> = placement
            .get_next_placements()
            .iter()
            .map(|p| trim(&format!("{}", p)))
            .collect();
        placement_strings.sort();
        let actual = placement_strings.join("\n\n");
        let expected = trim(
            r#"
            0__
            011
            ___

            0__
            0__
            11_

            _0_
            _0_
            _11

            ___
            0__
            011
        "#,
        );

        assert_eq!(
            actual, expected,
            "actual:\n{actual}\n\nexpected:\n{expected}"
        );
    }

    #[test]
    fn test_eq_hash_two_dots() {
        let pieces =
            assign_kinds_to_pieces_by_shape(&[Piece::new_block(1, 1), Piece::new_block(1, 1)]);
        let board = Rc::new(Board::new(XY::new(2, 2), &pieces).unwrap());

        assert_equivalent(cross_placements(&board, XY::new(0, 0), XY::new(0, 1)));
        assert_equivalent(cross_placements(&board, XY::new(1, 0), XY::new(1, 1)));
        assert_equivalent(cross_placements(&board, XY::new(0, 0), XY::new(1, 1)));
    }

    #[test]
    fn test_eq_hash_different_blocks() {
        let pieces =
            assign_kinds_to_pieces_by_shape(&[Piece::new_block(1, 1), Piece::new_block(1, 2)]);
        let board = Rc::new(Board::new(XY::new(2, 2), &pieces).unwrap());

        assert_not_equivalent(cross_placements(&board, XY::new(0, 0), XY::new(1, 0)));
    }

    fn get_simple_board() -> Board {
        let pieces = assign_kinds_to_pieces_by_shape(&[
            Piece::new_block(2, 2), // 0
            Piece::new_block(1, 3), // 1
            Piece::new_block(2, 1), // 2
        ]);
        Board::new(XY { x: 5, y: 4 }, &pieces).unwrap()
    }

    fn get_simple_positions() -> Shape {
        vec![XY::new(0, 0), XY::new(3, 0), XY::new(0, 2)]
    }

    #[track_caller]
    fn assert_placement(actual: &Placement, expected: &str) {
        let actual = format!("{}", actual);
        let actual = trim(&actual);
        let expected = trim(expected);
        println!("actual:\n{actual}\nexpected:\n{expected}");
        assert_eq!(&actual, &expected)
    }

    #[track_caller]
    fn assert_equivalent(placements: [Placement; 2]) {
        let [a, b] = placements;
        let hash_a = get_hash(&a);
        let hash_b = get_hash(&b);
        assert_eq!(hash_a, hash_b, "hashes expected to be equal");
        assert_eq!(a, b, "placements expected to be equal");
    }

    #[track_caller]
    fn assert_not_equivalent(placements: [Placement; 2]) {
        let [a, b] = placements;
        let hash_a = get_hash(&a);
        let hash_b = get_hash(&b);
        assert_ne!(hash_a, hash_b, "hashes expected to be different");
        assert_ne!(a, b, "placements expected to be different");
    }

    fn get_hash(placement: &Placement) -> u64 {
        let mut hasher = DefaultHasher::new();
        placement.hash(&mut hasher);
        hasher.finish()
    }

    fn cross_placements(board: &Rc<Board>, a: XY, b: XY) -> [Placement; 2] {
        [
            Placement::new(Rc::clone(&board), &[a, b]).unwrap(),
            Placement::new(Rc::clone(&board), &[b, a]).unwrap(),
        ]
    }

    fn trim(s: &str) -> String {
        s.trim().replace(" ", "")
    }
}
