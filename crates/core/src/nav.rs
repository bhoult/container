//! Moving through a home: what is solid (`solid`), where one can walk (`map`), smooth camera moves (`path`) and the tour itself (`tour`).
//! In the browser a worker holds `Nav` and plans; the main thread holds `Walker`, which only answers "may I go there" every frame.
pub mod map;
pub mod path;
pub mod solid;
pub mod tour;
#[cfg(test)]
mod tests;
#[cfg(target_arch = "wasm32")]
mod web;
