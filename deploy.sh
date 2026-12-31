#!/usr/bin/env sh
set -eu

pnpm docs:build

deploy_dir=$(mktemp -d)
trap 'rm -rf "$deploy_dir"' EXIT

git clone --single-branch --branch gh-pages2 https://github.com/JunilHwang/TIL.git "$deploy_dir"
rsync -a --delete --exclude='/.git/' dist/ "$deploy_dir/"

git -C "$deploy_dir" add -A
if git -C "$deploy_dir" diff --cached --quiet; then
  exit 0
fi
git -C "$deploy_dir" commit -m "${*:-deploy}"

if [ -n "${GITHUB_TOKEN:-}" ]; then
  git -C "$deploy_dir" push "https://x-access-token:${GITHUB_TOKEN}@github.com/JunilHwang/TIL.git" gh-pages2
else
  git -C "$deploy_dir" push origin gh-pages2
fi
