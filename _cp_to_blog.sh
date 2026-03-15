#!/bin/bash

set -eux

blog_assets=../jakub-m.github.io/assets/klocki

rm -rf $blog_assets
mkdir -p $blog_assets
cp -v rust/pkg/klocki_wasm_bg.wasm $blog_assets
mv -v dist/index.html ../jakub-m.github.io/_layouts/klocki.html
