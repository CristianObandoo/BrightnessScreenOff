#!/usr/bin/env bash
set -euo pipefail
uuid=brightness-screen-off@cristianobandoo.github.io
dest=${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid
[[ -e "$dest" ]] || exit 0
# Require a responsive Shell before removing code which might own DPMS.
busctl --user get-property org.gnome.Shell /org/gnome/Shell org.gnome.Shell ShellVersion >/dev/null
if LC_ALL=C gnome-extensions info "$uuid" >/dev/null 2>&1; then
    gnome-extensions disable "$uuid"
    if LC_ALL=C gnome-extensions list --active | grep -Fxq "$uuid"; then
        echo 'GNOME todavía usa la extensión. Archivos conservados.' >&2
        exit 1
    fi
fi
rm -rf -- "$dest"
echo 'Brightness Screen Off desinstalada.'
