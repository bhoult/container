// The two places, in numbers both bakers share. Metres, x east, z south, y up, the house at the origin on y = 0. The app may mirror x.
use crate::common::*;
/** The creek from the cirque to beyond the edge of the map: x, z, water level, half width. */
pub fn creek_path() -> Path {
    let mut p = Path::new(&[[-2350., -2150., 700., 0.8], [-1900., -1720., 470., 1.], [-1450., -1330., 330., 1.2], [-1080., -960., 232., 1.5], [-820., -700., 165., 1.7], [-600., -540., 112., 1.8], [-420., -400., 72., 1.9], [-290., -262., 45., 2.], [-185., -186., 27.5, 2.], [-112., -128., 16.5, 2.], [-78., -86., 10.4, 2.], [-55., -62., 6.9, 2.], [-41., -46., 4.7, 2.05], [-31.5, -34., 3.05, 2.1], [-25., -23.5, 1.6, 2.1], [-21.8, -13., 0.45, 2.15],
        [-20.6, -3., -0.35, 2.2], [-18.2, 7., -0.95, 2.4], [-11.5, 14.8, -1.2, 2.6], [-1.5, 17.8, -1.32, 2.7], [9., 17.3, -1.5, 2.5], [20.5, 19.4, -1.95, 2.4], [34., 25., -2.6, 2.4], [55., 31., -3.7, 2.5], [90., 43., -5.4, 2.6], [150., 60., -8.4, 2.7], [260., 100., -14., 3.], [500., 180., -27., 3.5], [1000., 340., -50., 4.], [2500., 900., -105., 5.], [5200., 1900., -190., 6.]], 0.25);
    // small bends, so that it does not look ruled
    let q = p.p.clone(); for i in 0..q.len() { let s = p.s[i]; let o = 1.5 * gnoise(s / 17., 3.3, 81) + 0.7 * gnoise(s / 6.5, 8.1, 82); p.p[i] = [q[i][0] - p.t[i][1] * o, q[i][1] + p.t[i][0] * o]; } p.reindex(); p
}
/** The lake: distance to its shore, negative in the water. The house stands on a rounded point; water in front (south), on the west side and round to the north-west. */
pub fn lake_shore(x: f32, z: f32) -> f32 {
    // land = east part + the point the house stands on; everything west and south within the basin is water
    let rr = (x * x + z * z).sqrt(); let n = 150. * fbm(x / 520., z / 520., 4, 77) * smooth(220., 900., rr) + 26. * fbm(x / 170., z / 170., 4, 71) + 5. * fbm(x / 34., z / 34., 3, 75) * smooth(20., 60., (x * x + z * z).sqrt()); let e = ((x + 1050.) / 1500., (z - 520.) / 980.); let basin = ((e.0 * e.0 + e.1 * e.1).sqrt() - 1.) * 900.; // the lake's basin: an ellipse west and south
    let e2 = ((x + 2300.) / 1100., (z + 250.) / 420.); let arm = ((e2.0 * e2.0 + e2.1 * e2.1).sqrt() - 1.) * 420.; let mut w = basin.min(arm); // and an arm towards the peaks
    let r = 24.; let q = ((x - 6.).abs() - 26. + r, (z + 16.).abs() - 46. + r); let point = q.0.max(q.1).min(0.) + (q.0.max(0.).powi(2) + q.1.max(0.).powi(2)).sqrt() - r; let land = -point; // positive inside the point
    let q2 = ((x - 260.).abs() - 236., (z + 110.).abs() - 120.); let back = -(q2.0.max(q2.1).min(0.) + (q2.0.max(0.).powi(2) + q2.1.max(0.).powi(2)).sqrt() - 14.); w = w.max(land.max(back)); w + n * smooth(0., 70., (x * x + z * z).sqrt()) * smooth(-230., -60., w) + 1.6 * fbm(x / 13., z / 13., 3, 79)
}
