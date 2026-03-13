default:
    @just --list

# Build Rust to WASM
build-rust:
    cd rust && wasm-pack build --target web --out-dir pkg

# Start vite dev server (builds rust first)
dev: build-rust
    npx vite

# Start frontend only (no rust build)
frontend:
    npx vite

t: test
# Run Rust tests
test:
    cd rust && cargo test

# Production build
build: build-rust
    npx vite build
