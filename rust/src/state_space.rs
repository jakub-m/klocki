use crate::Placement;
use std::{collections::HashSet, rc::Rc};

/// Generate whole state space for specific board. The state space consists of
/// all the [Placement]s. Equivalent placements (the pieces with the same Kind
/// at the same positions) are listed only once.
pub struct StateSpace {
    edges: Vec<(Rc<Placement>, Rc<Placement>)>,
}

impl StateSpace {
    fn new(initial_placement: Rc<Placement>) -> StateSpace {
        let mut edges: Vec<(Rc<Placement>, Rc<Placement>)> = Vec::new();

        let mut visited_placements: HashSet<Rc<Placement>> = HashSet::new();
        let mut remaining_to_visit: Vec<Rc<Placement>> = vec![initial_placement];
        while let Some(ref current) = remaining_to_visit.pop() {
            // hashset because we care only about unique placements.
            let next_placements: HashSet<Rc<Placement>> = current
                .get_next_placements()
                .into_iter()
                .map(|p| Rc::new(p))
                .collect();

            for next in &next_placements {
                edges.push((Rc::clone(current), Rc::clone(next)));
                if visited_placements.insert(Rc::clone(next)) {
                    remaining_to_visit.push(Rc::clone(next))
                }
            }
        }

        StateSpace { edges }
    }
}
