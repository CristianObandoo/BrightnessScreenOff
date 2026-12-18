#!/usr/bin/env bash
# Interactive test with a bounded observation period and independent wake request.
set -euo pipefail
uuid=brightness-screen-off@cristianobandoo.github.io
LC_ALL=C gnome-extensions list --active | grep -Fxq "$uuid" || {
    echo 'La extensión debe estar activa.' >&2; exit 1;
}
service=org.gnome.Mutter.DisplayConfig
args=("$service" /org/gnome/Mutter/DisplayConfig "$service" PowerSaveMode)
mode() { busctl --user get-property "${args[@]}"; }
wake() { busctl --user set-property "${args[@]}" i 0; }
[[ $(mode) == 'i 0' ]] || { echo 'Se requiere un panel encendido con DPMS.'; exit 1; }
echo 'Solo con el panel interno activo: baja al mínimo, suelta y pulsa bajar otra vez.'
echo 'Espera tres segundos con el panel apagado y pulsa subir. Recuperación automática a los 45 s.'
trap wake EXIT
trap 'exit 130' INT TERM
end=$((SECONDS+45))
off=0
while (( SECONDS < end )); do
    value=$(mode)
    if [[ "$value" == 'i 3' ]] && (( off == 0 )); then
        off=1
        echo 'Mutter confirmó OFF. El proceso de prueba sigue ejecutándose.'
    elif [[ "$value" == 'i 0' ]] && (( off )); then
        echo 'Mutter confirmó ON. Comprueba visualmente el brillo, el audio y la sesión.'
        exit 0
    fi
    sleep 0.25
done
echo 'Secuencia incompleta. Enviando ON.' >&2
exit 1
