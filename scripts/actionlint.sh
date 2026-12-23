#!/usr/bin/env bash
set -euo pipefail

version="${ACTIONLINT_VERSION:-1.7.7}"
bin="${ACTIONLINT_BIN:-}"

if [[ -z "${bin}" ]]; then
  if command -v actionlint >/dev/null 2>&1; then
    bin="$(command -v actionlint)"
  else
    mkdir -p /tmp/opencode/bin
    bin="/tmp/opencode/bin/actionlint"
    if [[ ! -x "${bin}" ]]; then
      archive="/tmp/opencode/actionlint.tar.gz"
      curl -fsSL "https://github.com/rhysd/actionlint/releases/download/v${version}/actionlint_${version}_linux_amd64.tar.gz" -o "${archive}"
      tar -xzf "${archive}" -C /tmp/opencode/bin actionlint
      chmod +x "${bin}"
    fi
  fi
fi

files=()
if [[ -d ci ]]; then
  while IFS= read -r file; do files+=("${file}"); done < <(find ci -name '*.yml' -o -name '*.yaml' | sort)
fi
if [[ -d .github/workflows ]]; then
  while IFS= read -r file; do files+=("${file}"); done < <(find .github/workflows -name '*.yml' -o -name '*.yaml' | sort)
fi

if [[ ${#files[@]} -eq 0 ]]; then
  echo "No workflow files found."
  exit 0
fi

"${bin}" "${files[@]}"
