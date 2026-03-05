use wasm_bindgen::prelude::*;

mod klocki;
mod state_space;
pub use klocki::*;
pub use state_space::*;

#[wasm_bindgen]
pub fn greet(name: &str) -> String {
    format!("Hello from Rust/WASM, {}!", name)
}

#[wasm_bindgen]
pub fn add(a: i32, b: i32) -> i32 {
    a + b
}
