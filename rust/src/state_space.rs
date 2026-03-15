use crate::Placement;
use std::{
    collections::{HashMap, HashSet},
    rc::Rc,
};

/// Generate whole state space for specific board. The state space consists of
/// all the [Placement]s. Equivalent placements (the pieces with the same Kind
/// at the same positions) are listed only once.
pub struct StateSpace {
    nodes: Vec<RcPlacement>,
    edges: Vec<(NodeIndex, NodeIndex)>,
}

type RcPlacement = Rc<Placement>;
/// Index in the vector of nodes.
type NodeIndex = usize;

#[derive(Debug, Clone, Copy)]
pub struct EdgeLimit(pub usize);
#[derive(Debug, Clone, Copy)]
pub struct NodeLimit(pub usize);

impl StateSpace {
    /// This can be computationally heavy!
    pub fn generate_new(
        initial_placement: &Rc<Placement>,
        edge_limit: Option<EdgeLimit>,
        node_limit: Option<NodeLimit>,
    ) -> StateSpace {
        let mut node_map: HashMap<RcPlacement, NodeIndex> = HashMap::new();
        let mut nodes: Vec<RcPlacement> = Vec::new();
        let mut edges: Vec<(NodeIndex, NodeIndex)> = Vec::new();
        let mut remaining_to_visit: Vec<RcPlacement> = Vec::new();

        let handle_next_node = |next: &RcPlacement,
                                node_map: &mut HashMap<RcPlacement, NodeIndex>,
                                remaining_to_visit: &mut Vec<RcPlacement>,
                                nodes: &mut Vec<RcPlacement>|
         -> NodeIndex {
            if let Some(next_node_index) = node_map.get(next) {
                *next_node_index
            } else {
                let next_node_index: NodeIndex = nodes.len();
                node_map.insert(Rc::clone(next), next_node_index);
                nodes.push(Rc::clone(next));
                remaining_to_visit.push(Rc::clone(next));
                next_node_index
            }
        };

        handle_next_node(
            initial_placement,
            &mut node_map,
            &mut remaining_to_visit,
            &mut nodes,
        );
        while let Some(ref current) = remaining_to_visit.pop() {
            if let Some(EdgeLimit(edge_limit)) = edge_limit {
                if edges.len() >= edge_limit {
                    break;
                }
            }
            if let Some(NodeLimit(node_limit)) = node_limit {
                if nodes.len() >= node_limit {
                    break;
                }
            }
            // println!("=======================\ncurrent:\n{}", current);
            // hashset because we care only about unique placements.
            let next_placements: HashSet<RcPlacement> = current
                .get_next_placements()
                .into_iter()
                .map(|p| Rc::new(p))
                .collect();

            let current_node_index = *node_map
                .get(current)
                .expect("BUG did not find current node index");
            // println!("current node index: {current_node_index}");
            for next in &next_placements {
                // println!("next:\n{}", next);
                let next_node_index =
                    handle_next_node(next, &mut node_map, &mut remaining_to_visit, &mut nodes);
                // println!("next_node_index {next_node_index}");
                edges.push((current_node_index, next_node_index));
                // println!("edge {current_node_index} {next_node_index}");
            }
        }

        StateSpace { edges, nodes }
    }

    pub fn nodes(&self) -> &[RcPlacement] {
        &self.nodes
    }

    pub fn edges(&self) -> &[(NodeIndex, NodeIndex)] {
        &self.edges
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Board, Piece, Placement, XY, assign_kinds_to_pieces_by_shape};
    use std::rc::Rc;

    #[test]
    fn test_simple_state_2x1_dot() {
        let pieces = assign_kinds_to_pieces_by_shape(&[Piece::new_block(1, 1)]);
        let board = Rc::new(Board::new(XY { x: 2, y: 1 }, &pieces).unwrap());
        let placement = Rc::new(Placement::new(board, &[XY::new(0, 0)]).unwrap());
        let ss = StateSpace::generate_new(&placement, None, None);
        assert_eq!(ss.nodes.len(), 2, "wrong number of nodes");
        assert_eq!(ss.edges.len(), 2, "wrong number of edges");
    }

    #[test]
    fn test_simple_state_2x2_dot() {
        let pieces = assign_kinds_to_pieces_by_shape(&[Piece::new_block(1, 1)]);
        let board = Rc::new(Board::new(XY { x: 2, y: 2 }, &pieces).unwrap());
        let placement = Rc::new(Placement::new(board, &[XY::new(0, 0)]).unwrap());
        let ss = StateSpace::generate_new(&placement, None, None);
        assert_eq!(ss.nodes.len(), 4, "wrong number of nodes");
        assert_eq!(ss.edges.len(), 8, "wrong number of edges");
    }

    #[test]
    fn test_simple_state_3x3_dot() {
        let pieces = assign_kinds_to_pieces_by_shape(&[Piece::new_block(1, 1)]);
        let board = Rc::new(Board::new(XY { x: 3, y: 3 }, &pieces).unwrap());
        let placement = Rc::new(Placement::new(board, &[XY::new(0, 0)]).unwrap());
        let ss = StateSpace::generate_new(&placement, None, None);
        assert_eq!(ss.nodes.len(), 9, "wrong number of nodes");
        assert_eq!(ss.edges.len(), 24, "wrong number of edges");
    }

    #[test]
    fn test_simple_state_3x2_1d_2v() {
        let pieces =
            assign_kinds_to_pieces_by_shape(&[Piece::new_block(1, 1), Piece::new_block(1, 2)]);
        let board = Rc::new(Board::new(XY { x: 3, y: 2 }, &pieces).unwrap());
        let placement = Rc::new(Placement::new(board, &[XY::new(0, 0), XY::new(1, 0)]).unwrap());
        let ss = StateSpace::generate_new(&placement, None, None);
        assert_eq!(ss.nodes.len(), 6, "wrong number of nodes");

        //for (e1, e2) in &ss.edges {
        //    let n1 = &ss.nodes.get(*e1).unwrap();
        //    let n2 = &ss.nodes.get(*e2).unwrap();
        //    println!("EDGE {e1} -> {e2}");
        //    println!("{n1}\n");
        //    println!("{n2}");
        //    println!("");
        //}

        assert_eq!(ss.edges.len(), 14, "wrong number of edges");
    }

    #[test]
    // http://localhost:5173/?g=4x3&b=2x1%402%2C0%7C1x1%401%2C2%7C2x2%400%2C0%7C1x2%403%2C1
    fn test_state_space() {
        let view = r#"
            1.22
            1.3.
            44..
        "#;
        let placement = Rc::new(Placement::from_string_view(view));
        let ss = StateSpace::generate_new(&placement, None, None);
        assert!(ss.edges.len() > 0);
        assert!(ss.nodes.len() > 0);
    }
}
