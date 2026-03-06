use std::{collections::HashSet, rc::Rc};

use crate::{Board, Placement};

/// Generate whole state space for specific board. The state space consists of
/// all the [Placement]s. Equivalent placements (the pieces with the same Kind
/// at the same positions) are listed only once.
pub struct StateSpace {}

impl StateSpace {
    fn new(initial_placement: Rc<Placement>) -> StateSpace {
        let mut visited_placements: HashSet<Rc<Placement>> = HashSet::new();
        let mut remaining_placements: Vec<Rc<Placement>> = vec![initial_placement];
        while let Some(ref p) = remaining_placements.pop() {
            let next_placements = p.get_next_placements();
            for next_placement in next_placements {
                let next_placement = Rc::new(next_placement);
                if visited_placements.contains(&next_placement) {
                    continue;
                }
                if visited_placements.insert(Rc::clone(&next_placement)) {
                    remaining_placements.push(next_placement);
                }
            }
        }

        todo!()
    }
}
