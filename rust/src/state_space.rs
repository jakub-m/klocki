use std::collections::HashSet;

use crate::{Board, Placement};

/// Generate whole state space for specific board. The state space consists of
/// all the [Placement]s. Equivalent placements (the pieces with the same Kind
/// at the same positions) are listed only once.
pub struct StateSpace<'b> {
    board: &'b Board,
}

impl<'b> StateSpace<'b> {
    fn new(initial_placement: Placement<'b>) -> StateSpace<'b> {
        //let mut visited_placements: HashSet<Placement<'b>> = HashSet::new();
        //let mut remaining_placements: Vec<Placement<'b>> = vec![initial_placement];
        //while let Some(ref p) = remaining_placements.pop() {
        //    let next_placements = p.get_next_placements();
        //    for next_placement in next_placements {
        //        if visited_placements.contains(&next_placement) {
        //            continue;
        //        }
        //        if visited_placements.insert(next_placement) {
        //            remaining_placements.push(next_placement);
        //        }
        //    }
        //}

        todo!()
    }
}
