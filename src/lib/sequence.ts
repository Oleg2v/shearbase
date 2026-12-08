// The eight stages of the sequence: copy shared by every design direction.
export interface Step {
  t: string;
  p: string;
  alt: string;
  inspect?: { when: string; what: string };
}
export const STEPS: Step[] = [
  {
    t: 'Layout & excavation',
    p: 'Building lines come off the approved plans onto batter boards, and string lines carry them across the lot. Footing trenches are dug to the width and depth on the structural drawings.',
    alt: 'Lot with footing trenches dug and string lines on batter boards at each corner',
  },
  {
    t: 'Forms & rebar',
    p: 'Edge forms set to grade and staked. Vapor retarder under the slab. Footing steel and slab reinforcing tied and set on chairs, with the sizes, spacing and laps the S-sheets call for.',
    alt: 'Edge forms around the slab, footing steel in the trench and slab reinforcing on chairs',
  },
  {
    t: 'Embeds & anchor bolts',
    p: 'Anchor bolts, hold-down anchors and strap hold-downs are set before the pour. Prefabricated shear panels such as Simpson Strong-Wall or Hardy Frame get their anchors set by the manufacturer’s template, so the panel lands where the plans put it.',
    alt: 'Anchor bolts, hold-down anchor rods, strap hold-downs and a shear panel anchor template set in the forms',
    inspect: { when: 'Before the pour', what: 'Foundation inspection: forms, steel and embeds signed off by LADBS or LA County Building & Safety before concrete is ordered.' },
  },
  {
    t: 'Pour',
    p: 'Slab and thickened edge placed, consolidated and finished around inspected steel and embeds, then cured before the framing loads it.',
    alt: 'Concrete slab with thickened edge poured, anchor bolts and hold-down rods standing out of the concrete',
  },
  {
    t: 'Sill plates & hold-downs',
    p: 'Forms stripped. Pressure-treated sill plates go down over the anchor bolts with plate washers. Hold-down hardware goes onto its anchor rods at the end posts the shear wall schedule calls out.',
    alt: 'Pressure-treated sill plates on the slab with plate washers and hold-down hardware on anchor rods',
  },
  {
    t: 'Walls & shear walls',
    p: 'First-floor walls framed at 16 inches on center, openings headed per plan. Shear walls sheathed and edge-nailed to the nailing schedule; prefabricated panels set and tied in.',
    alt: 'First-floor wall framing at 16 inches on center with shear wall sheathing and a prefabricated shear panel',
    inspect: { when: 'Before cover', what: 'Shear wall nailing inspected while every nail is still visible.' },
  },
  {
    t: 'Floor framing & upper walls',
    p: 'Rim board, I-joists and subfloor sheathing, then the second-floor walls stack on the same lines, with hold-downs continuing through the floor where the plans call for them.',
    alt: 'Second-floor I-joists and subfloor sheathing with second-floor walls framed above',
  },
  {
    t: 'Rafters & roof sheathing',
    p: 'Ridge, rafters and gable-end framing, then roof sheathing nailed off as the roof diaphragm. The frame is ready for its inspection and for the next trades.',
    alt: 'Roof framed with ridge, rafters and gable-end studs and covered with roof sheathing',
    inspect: { when: 'Frame complete', what: 'Roof sheathing nailing, then frame inspection.' },
  },
];
