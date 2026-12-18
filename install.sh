#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
uuid=brightness-screen-off@cristianobandoo.github.io
base=${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions
dest="$base/$uuid"
version=$(gnome-shell --version)
[[ $version =~ (^|[[:space:]])50([.]|$) ]] || { echo 'Se requiere GNOME Shell 50.' >&2; exit 1; }
mkdir -p -- "$base"
stage=$(mktemp -d "$base/.brightness-screen-off.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
cp -R extension/. "$stage/"
glib-compile-schemas --strict "$stage/schemas"
if [[ -e "$dest" ]]; then
    [[ -d "$dest" && ! -L "$dest" && -f "$dest/metadata.json" ]] || exit 1
    # Replace the whole extension atomically on Linux, even during updates.
    python3 - "$stage" "$dest" <<'PY'
import ctypes, os, sys
libc = ctypes.CDLL(None, use_errno=True)
if libc.renameat2(-100, os.fsencode(sys.argv[1]), -100, os.fsencode(sys.argv[2]), 2):
    raise OSError(ctypes.get_errno(), 'renameat2')
PY
else
    mv -T -- "$stage" "$dest"
fi
echo "Archivos instalados en $dest"
if ! LC_ALL=C gnome-extensions info "$uuid" >/dev/null 2>&1; then
    echo "Desde GNOME, cierra sesión cuando te convenga, vuelve a entrar y ejecuta:"
    echo "gnome-extensions enable $uuid"
    exit 2
fi
gnome-extensions enable "$uuid"
LC_ALL=C gnome-extensions info "$uuid"
echo 'Tras actualizar, vuelve a iniciar sesión para cargar la nueva versión.'
