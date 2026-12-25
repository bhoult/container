//! The design file: everything about one home, in world metres (Y up, front towards +Z, ground at y = 0).
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub const W: f32 = 2.438; // container width, outside
pub const H: f32 = 2.896; // high-cube height
pub const L20: f32 = 6.058;
pub const L40: f32 = 12.192;
pub const INSET: f32 = 0.10; // outer face to finished inside face: corrugation, insulation, board
pub const FLOOR: f32 = 0.17; // container bottom to finished floor
pub const CEIL: f32 = 2.676; // container bottom to finished ceiling (2.506 m clear)
pub const PART_T: f32 = 0.09; // partition thickness

fn yes() -> bool { true }
fn one() -> f32 { 1.0 }

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq, Hash, PartialOrd, Ord)]
#[serde(rename_all = "lowercase")]
pub enum Side { North, South, East, West } // -Z, +Z, +X, -X

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Dir { X, Z }

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Container {
    pub id: String,
    #[serde(default)] pub size: u32, // 20 or 40
    pub x: f32, // least corner of the outside footprint
    pub z: f32,
    pub y: f32, // underside: 0.30 to 0.45 on piers, plus 2.896 per storey
    pub dir: Dir, // long axis
    #[serde(default)] pub color: Option<String>, // outside paint, else palette.shell
    #[serde(default)] pub doors: Option<Side>, // the end with the cargo doors
    #[serde(default)] pub doors_open: bool, // leaves swung open, showing whatever opening is cut in that end
    #[serde(default)] pub clad: Vec<Cladding>, // timber or other cladding over the steel on some sides
    #[serde(default)] pub open_air: bool, // no inside finish at all (a porch, a carport)
    #[serde(default)] pub skirt: Option<String>, // closes the space down to the ground: a texture set, or "slats"
    #[serde(skip)] pub link: Option<[f32; 2]>, // not a container but a glazed passage of this outside size (from `links`)
    #[serde(skip)] pub tall: bool, // a glazed room without a ceiling of its own, open up to the roof over it
}
impl Container {
    pub fn len(&self) -> f32 { if let Some(l) = self.link { return if self.dir == Dir::X { l[0] } else { l[1] }; } if self.size == 20 { L20 } else { L40 } }
    pub fn wid(&self) -> f32 { self.link.map_or(W, |l| if self.dir == Dir::X { l[1] } else { l[0] }) }
    pub fn is_empty(&self) -> bool { false }
    pub fn dx(&self) -> f32 { if self.dir == Dir::X { self.len() } else { self.wid() } }
    pub fn dz(&self) -> f32 { if self.dir == Dir::X { self.wid() } else { self.len() } }
    pub fn x1(&self) -> f32 { self.x + self.dx() }
    pub fn z1(&self) -> f32 { self.z + self.dz() }
    pub fn floor(&self) -> f32 { self.y + FLOOR }
    pub fn ceil(&self) -> f32 { self.y + CEIL }
    /// Outer face to finished inside face. Behind closed cargo doors the wall stands further in, clear of their frame.
    pub fn inset(&self, s: Side) -> f32 { if self.doors == Some(s) && !self.doors_open { 0.20 } else { INSET } }
    /// The finished inside in plan: x0, z0, x1, z1.
    pub fn inner(&self) -> [f32; 4] { [self.x + self.inset(Side::West), self.z + self.inset(Side::North), self.x1() - self.inset(Side::East), self.z1() - self.inset(Side::South)] }
    /// Outside plane coordinate of a side (z for north/south, x for east/west).
    pub fn plane(&self, s: Side) -> f32 { match s { Side::North => self.z, Side::South => self.z1(), Side::East => self.x1(), Side::West => self.x } }
    /// Outside extent along a side.
    pub fn range(&self, s: Side) -> (f32, f32) { match s { Side::North | Side::South => (self.x, self.x1()), _ => (self.z, self.z1()) } }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Cladding { pub side: Side, pub set: String, #[serde(default)] pub tint: Option<String>, #[serde(default)] pub span: Option<[f32; 2]>, #[serde(default)] pub boards: Option<String> } // boards: vertical (as a rule), horizontal, or flat for a smooth sheet

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum OpeningKind {
    Open,   // cut away to join a neighbouring container; the generator cuts both walls
    Window, // fixed or casement
    Glass,  // full-height fixed glazing
    Slider, // sliding glass door
    Door,   // hinged entrance door (solid, or glazed with style "glass")
    Garage, // glazed sectional door
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Opening {
    pub c: String,
    pub side: Side,
    #[serde(rename = "type")] pub kind: OpeningKind,
    pub span: [f32; 2], // world x (north/south sides) or z (east/west sides)
    #[serde(default)] pub sill: f32, // above the finished floor
    pub head: f32,
    #[serde(default)] pub panes: Option<u32>, // vertical divisions
    #[serde(default)] pub bars: Option<u32>, // horizontal divisions
    #[serde(default)] pub style: Option<String>, // see docs/DESIGNS.md; words in any order, such as "timber casement"
    #[serde(default)] pub open: f32, // 0..1 how far a door or slider stands open
    #[serde(default)] pub hinge: Option<String>, // of a door between two boxes, as in a partition: "a" (start of the span) or "b"
    #[serde(default)] pub swing: Option<i32>, // the same: 1 opens towards +z or +x, -1 the other way
    #[serde(default)] pub entry: bool, // the front door: the tour goes in here
    #[serde(default)] pub canopy: bool,
}
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum PartKind { Open, Door, Pocket, Barn, Glass, Window, Slider, Fixed } // window: a hole; glass: one glazed leaf; slider and fixed: outside-grade glazing, for a porch inside a container
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PartOpening {
    #[serde(rename = "type")] pub kind: PartKind,
    pub span: [f32; 2],
    #[serde(default)] pub sill: f32,
    #[serde(default = "door_head")] pub head: f32,
    #[serde(default)] pub hinge: Option<String>, // "a" (start of the span) or "b"
    #[serde(default)] pub swing: Option<i32>, // 1 or -1: side it opens to
    #[serde(default)] pub style: Option<String>, // of a door: panel (as a rule), flush, plank, glazed
    #[serde(default)] pub panes: Option<u32>, // slider and fixed: vertical divisions
    #[serde(default)] pub open: f32, // slider: how far it stands open
    #[serde(default)] pub entry: bool, // the front door is here
}
fn door_head() -> f32 { 2.05 }
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Partition {
    pub c: String, // a container on the same level
    pub from: [f32; 2], // centre line, [x, z]; must run along X or Z
    pub to: [f32; 2],
    #[serde(default)] pub h: Option<f32>, // height, if it stops short of the ceiling
    #[serde(default)] pub t: Option<f32>,
    #[serde(default)] pub openings: Vec<PartOpening>,
}
#[derive(Clone, Debug, Serialize, Deserialize, Default, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Finish { pub set: String, #[serde(default)] pub tint: Option<String> }

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Room {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")] pub kind: String, // living kitchen dining bedroom bath laundry office hall entry kids loft utility sauna closet deck porch roofdeck
    pub c: String, // a container on the same level (gives the floor height)
    pub rect: [f32; 4], // x0 z0 x1 z1: to the partition centre lines and the container outsides
    #[serde(default)] pub floor: Option<Finish>,
    #[serde(default)] pub wall: Option<Finish>,
    #[serde(default)] pub ceiling: Option<Finish>,
    #[serde(default)] pub accent: BTreeMap<Side, Finish>, // the wall on that side of the room
    #[serde(default)] pub outdoor: bool,
    #[serde(default)] pub ceiling_style: Option<String>, // battens, slats, beams; else flat
    #[serde(default)] pub panels: Vec<Panel>, // tiled upstands, panelling, a stone wall behind the stove
}
/// A finish on part of a wall: lies 1 cm proud of it, cut round windows and doors.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Panel { pub side: Side, #[serde(default)] pub span: Option<[f32; 2]>, pub y: [f32; 2], pub set: String, #[serde(default)] pub tint: Option<String> } // side of the room; span in world x or z (else the whole wall); y above the floor
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Item {
    pub m: String, // model name
    pub p: [f32; 3], // x, height above the finished floor of the room it stands in (or the ground / deck), z
    #[serde(default)] pub r: f32, // degrees about Y, anticlockwise from above; 0 faces +Z
    #[serde(default)] pub s: Option<[f32; 3]>, // scale, when a size must be stretched a little
    #[serde(default)] pub tint: BTreeMap<String, String>,
    #[serde(default)] pub on: Option<String>, // "ground" or a room id, when the position alone is ambiguous
    #[serde(default = "yes")] pub collide: bool,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Deck {
    pub rect: [f32; 4],
    pub y: f32, // top surface
    #[serde(default)] pub set: Option<String>,
    #[serde(default)] pub boards: Option<Dir>, // direction the boards run
    #[serde(default)] pub rail: Vec<Side>, // sides with a balustrade
    #[serde(default)] pub rail_gaps: Vec<[f32; 3]>, // x, z, width: gaps for stairs
    #[serde(default)] pub steps: Vec<Side>, // full-width timber steps down to the ground
    #[serde(default)] pub on_roof: bool,
    #[serde(default)] pub rail_style: Option<String>, // steel, glass, cable, timber
    #[serde(default)] pub support: Option<String>, // of a deck higher than 1.2 m that is not on a roof: posts (as a rule), brackets, none
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Roof {
    #[serde(rename = "type")] pub kind: String, // flat, shed, gable, butterfly, green, canopy
    pub rect: [f32; 4], // plan, including overhangs
    pub y: f32, // underside at the low eave
    #[serde(default)] pub rise: f32,
    #[serde(default)] pub high: Option<Side>, // which side is high (shed), or the ridge axis (gable)
    #[serde(default)] pub set: Option<String>,
    #[serde(default)] pub posts: Vec<[f32; 3]>, // x, z, base height
    #[serde(default)] pub soffit: Option<String>,
    #[serde(default)] pub tint: Option<String>,
    #[serde(default)] pub soffit_tint: Option<String>,
    #[serde(default)] pub walls: Option<bool>, // gable: walls between the boxes' tops and the roof; yes unless false, where the boxes under it stand side by side without a passage
    #[serde(default)] pub gutter: Option<bool>, // gutters and downpipes at the low eaves of shed, gable and butterfly roofs: yes unless false
}
/// A glazed passage between containers that do not touch. It counts as a container for `c` in rooms, openings and partitions, but not in the number of containers.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Link { pub id: String, pub x: f32, pub z: f32, pub y: f32, pub size: [f32; 2], #[serde(default)] pub tall: bool } // least corner, underside (as the containers it joins), outside size along x and z; tall: the room goes up to the roof over it, with glass from the wall heads to the slope
/// A visible steel member: column, beam or raking strut.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Steel { pub from: [f32; 3], pub to: [f32; 3], #[serde(default)] pub size: Option<f32>, #[serde(default)] pub shape: Option<String>, #[serde(default)] pub set: Option<String> } // world metres on its centre line; size 0.15; shape box or i; set steel_black (or oak_light and so on for timber posts)
/// A stop on the tour, inside or out. Everything not given is worked out from the rooms.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Stop {
    #[serde(default)] pub room: Option<String>,
    pub eye: [f32; 3], // x, height above that room's floor (or the ground), z
    pub look: [f32; 3],
    #[serde(default)] pub hold: f32, // seconds spent mostly looking
    #[serde(default)] pub label: Option<String>,
    #[serde(default)] pub fov: Option<f32>,
}
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(deny_unknown_fields, default)]
pub struct Tour { pub approach: Vec<Stop>, pub inside: Vec<Stop>, pub finale: Vec<Stop> }

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Palette {
    pub shell: String, // outside paint
    #[serde(default)] pub trim: Option<String>, // window and door frames
    #[serde(default)] pub wall: Finish,
    #[serde(default)] pub floor: Finish,
    #[serde(default)] pub ceiling: Finish,
    #[serde(default)] pub skirting: Option<String>, // board (as a rule), shadow, none
    #[serde(default)] pub tints: BTreeMap<String, String>, // default @a @b @c for items that give none, by model-name prefix: "k_": ...
    #[serde(default)] pub item_tints: BTreeMap<String, BTreeMap<String, String>>, // "k_" -> {a, b, c}
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Design {
    pub id: String,
    pub name: String,
    pub tagline: String,
    pub description: String,
    #[serde(default)] pub sleeps: u32,
    #[serde(default)] pub order: i32,
    #[serde(default)] pub cost: Option<[u32; 2]>, // rough build cost range in thousands of USD
    pub palette: Palette,
    pub containers: Vec<Container>,
    #[serde(default)] pub openings: Vec<Opening>,
    #[serde(default)] pub partitions: Vec<Partition>,
    pub rooms: Vec<Room>,
    #[serde(default)] pub items: Vec<Item>,
    #[serde(default)] pub decks: Vec<Deck>,
    #[serde(default)] pub roofs: Vec<Roof>,
    #[serde(default)] pub links: Vec<Link>,
    #[serde(default)] pub steel: Vec<Steel>,
    #[serde(default)] pub tour: Tour,
    #[serde(default)] pub hero: Option<Stop>, // the camera of the thumbnail; the tour starts from it
    #[serde(default = "one")] pub plinth: f32,
}
impl Design {
    pub fn parse(json: &str) -> Result<Design, String> {
        let mut d: Design = serde_json::from_str(json).map_err(|e| e.to_string())?;
        for l in &d.links { d.containers.push(Container { id: l.id.clone(), size: 0, x: l.x, z: l.z, y: l.y, dir: if l.size[0] >= l.size[1] { Dir::X } else { Dir::Z }, color: None, doors: None, doors_open: false, clad: vec![], open_air: false, skirt: None, link: Some(l.size), tall: false }); }
        for i in 0..d.containers.len() { let c = &d.containers[i]; if d.links.iter().any(|l| l.tall && l.id == c.id) { let q = [(c.x, c.z), (c.x1(), c.z), (c.x, c.z1()), (c.x1(), c.z1())]; let mid = d.roof_over(c, (c.x + c.x1()) / 2.0, (c.z + c.z1()) / 2.0); /* one roof over all of it */ d.containers[i].tall = mid.is_some_and(|m| q.iter().all(|&(x, z)| d.roof_over(c, x, z).is_some_and(|r| std::ptr::eq(r, m)))); } } Ok(d)
    }
    pub fn container(&self, id: &str) -> Option<&Container> { self.containers.iter().find(|c| c.id == id) }
    /// Floor height of a room: its container's finished floor, or for outdoor rooms the deck under it, else the ground.
    pub fn room_floor(&self, r: &Room) -> f32 {
        if r.outdoor { let (cx, cz) = ((r.rect[0] + r.rect[2]) / 2.0, (r.rect[1] + r.rect[3]) / 2.0); let base = self.container(&r.c).map_or(0.0, |c| c.y);
            return self.decks.iter().filter(|d| cx >= d.rect[0] && cx <= d.rect[2] && cz >= d.rect[1] && cz <= d.rect[3] && (d.y - base).abs() < 1.6 || (d.on_roof && cx >= d.rect[0] && cx <= d.rect[2] && cz >= d.rect[1] && cz <= d.rect[3] && r.kind == "roofdeck")).map(|d| d.y).fold(None, |a: Option<f32>, y| Some(a.map_or(y, |v| v.max(y)))).unwrap_or(0.0); }
        self.container(&r.c).map_or(0.0, |c| c.floor())
    }
    pub fn room_ceil(&self, r: &Room) -> f32 { self.container(&r.c).map_or(3.0, |c| if c.tall { let q = r.rect; [(q[0], q[1]), (q[2], q[1]), (q[0], q[3]), (q[2], q[3]), ((q[0] + q[2]) / 2.0, (q[1] + q[3]) / 2.0)].iter().map(|&(x, z)| self.ceil_at(c, x, z)).fold(f32::MAX, f32::min) } else { c.ceil() }) } // under a slope: its lowest point
    /// The roof straight over a point of a container, clear of its top.
    pub fn roof_over(&self, c: &Container, x: f32, z: f32) -> Option<&Roof> { let h = |r: &Roof| crate::outside::roof_h(r, x, z); let find = |e: f32| self.roofs.iter().filter(|r| x > r.rect[0] - e && x < r.rect[2] + e && z > r.rect[1] - e && z < r.rect[3] + e && h(r) > c.y + H - 0.1).min_by(|a, b| h(a).total_cmp(&h(b))); find(0.0).or_else(|| find(0.01)) /* a roof that ends exactly at the walls covers them too */ }
    /// Height of the ceiling over a point: the container's own flat one, or for a tall glazed room the underside of the roof.
    pub fn ceil_at(&self, c: &Container, x: f32, z: f32) -> f32 { if c.tall { self.roof_over(c, x, z).map_or(c.ceil(), |r| crate::outside::roof_h(r, x, z) - crate::outside::roof_sag(r) - 0.010) } else { c.ceil() } }
    /// Height of the ceiling over a point of a room that may run through several boxes and links of one storey.
    pub fn room_ceil_at(&self, r: &Room, x: f32, z: f32) -> Option<f32> { let own = self.container(&r.c)?; let over = self.containers.iter().filter(|c| (c.y - own.y).abs() < 0.1 && !c.open_air && x > c.x && x < c.x1() && z > c.z && z < c.z1()); Some(over.map(|c| self.ceil_at(c, x, z)).max_by(f32::total_cmp).unwrap_or_else(|| self.ceil_at(own, x, z))) }
    /// The room that holds a point (height in world metres), rooms indoors first.
    pub fn room_at(&self, x: f32, y: f32, z: f32) -> Option<usize> {
        let hit = |r: &Room| { let f = self.room_floor(r); x >= r.rect[0] && x <= r.rect[2] && z >= r.rect[1] && z <= r.rect[3] && y > f - 0.3 && y < self.container(&r.c).filter(|c| c.tall && !r.outdoor).map_or(f + 2.7, |c| self.ceil_at(c, x, z)) };
        self.rooms.iter().position(|r| !r.outdoor && hit(r)).or_else(|| self.rooms.iter().position(|r| r.outdoor && hit(r)))
    }
}
