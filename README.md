# Brightness Screen Off

Extensión para portátiles con Ubuntu, GNOME Shell 50 y Wayland. Baja el brillo con la tecla habitual. Al llegar al mínimo, suelta la tecla y pulsa bajar una vez más. La extensión pide a Mutter que apague físicamente la salida. Pulsa subir para recuperar el primer paso de brillo. **Super + Mayús + F12** solicita encendido y un brillo visible incluso si la extensión ha perdido el estado anterior.

## Instalación

Desde una terminal de la sesión gráfica, con Git, Python 3, las herramientas de extensiones de GNOME y glib-compile-schemas instalados:

```sh
git clone https://github.com/CristianObandoo/BrightnessScreenOff.git
cd BrightnessScreenOff
./install.sh
```

El instalador copia los archivos a la carpeta de extensiones del usuario y compila el esquema del atajo. Si devuelve código 2, la copia se completó y queda pendiente la activación. Si GNOME aún desconoce la extensión, guarda tu trabajo y vuelve a iniciar sesión. Ejecuta:

```sh
gnome-extensions enable brightness-screen-off@cristianobandoo.github.io
gnome-extensions info brightness-screen-off@cristianobandoo.github.io
```

Comprueba que el estado sea ACTIVE (o su traducción). Las extensiones de usuario deben estar habilitadas en la aplicación Extensiones.

## Compatibilidad

Usa los manejadores de las dos teclas globales de brillo que GNOME ya tiene registradas. GNOME conserva el cálculo del brillo, el paso, los ajustes del usuario y el indicador. La extensión consulta los monitores físicos activos de Mutter al pulsar la tecla. Solo solicita apagado con un único monitor activo, integrado y con control de retroiluminación. Un monitor externo activo, incluso duplicado, deja las teclas en su función normal. Un monitor externo conectado pero inactivo permite apagar el panel.

La propiedad global PowerSaveMode de Mutter admite encendido (0), apagado (3) y estado no compatible (−1). El efecto físico depende del controlador. Se desconoce el ahorro en vatios en cada equipo. Otras versiones mayores de GNOME requieren revisar la API de Shell. Algunas teclas gestionadas enteramente por el firmware nunca llegan a GNOME. [Interfaz de Mutter](https://gitlab.gnome.org/GNOME/mutter/-/blob/50.1/data/dbus-interfaces/org.gnome.Mutter.DisplayConfig.xml)

La extensión se ejecuta dentro de Shell, por eventos. No abre dispositivos de vídeo ni cambia PRIME. La política de energía existente sigue vigente, incluidos los plazos de bloqueo, suspensión y apagado por inactividad configurados en el equipo. GNOME o el hardware también pueden reactivar la salida. Al cambiar monitores, preparar la suspensión o desactivar la extensión se cancela el apagado pendiente y se solicita encendido si la extensión había solicitado OFF.

## Actualización y desinstalación

```sh
git pull --ff-only
./install.sh
```

Guarda el trabajo y vuelve a iniciar sesión para cargar los módulos actualizados. Para desinstalar, ejecuta `./uninstall.sh` desde la sesión gráfica. Este script desactiva la extensión antes de retirar sus archivos.

## Comprobaciones

Ejecuta `gjs -m tests/controller.js` para probar las decisiones de apagado y recuperación con monitores y respuestas simulados. Para comprobar el panel real, reproduce música, deja activo solo el panel interno y ejecuta `./tests/panel.sh`. Baja hasta el mínimo, suelta la tecla, pulsa bajar de nuevo, espera tres segundos y pulsa subir. El script observa OFF y ON durante un máximo de 45 segundos y solicita encendido al salir. Comprueba que desaparezca la iluminación física, que continúe el audio y que vuelvas a la misma aplicación sin desbloquear.

Repite la prueba usando el atajo de recuperación. Para probar la desactivación, programa desde otra terminal `(sleep 15; gnome-extensions disable brightness-screen-off@cristianobandoo.github.io) &` antes de apagar el panel. Comprueba que se encienda y que ambas teclas vuelvan a controlar el brillo. Reactiva la extensión. Si usas un monitor externo, repite con ambas salidas activas y comprueba que ambas sigan encendidas. Para comprobar la suspensión guarda primero el trabajo, suspende desde el menú de GNOME y verifica la reanudación y ambas teclas. Repite partiendo del panel apagado con el mecanismo de suspensión habitual del portátil.

## Solución de problemas

- **El panel sigue encendido.** Comprueba el estado de la extensión, la ausencia de monitores externos activos y la entrega de las teclas a GNOME. El valor del control en sysfs puede ser mayor que cero aun con el brillo del escritorio al mínimo. La prueba interactiva muestra el estado que comunica Mutter.
- **La pantalla no vuelve.** Pulsa Super + Mayús + F12. Si Shell todavía responde, puedes usar Alt + F2, escribir el comando de abajo y pulsar Intro. También puedes ejecutarlo desde otra consola de tu usuario que tenga acceso al bus de la sesión. Después pulsa subir brillo.
- **La extensión muestra ERROR.** Consulta `gnome-extensions info brightness-screen-off@cristianobandoo.github.io` y, localmente, `journalctl --user -b -g 'Brightness Screen Off|brightness-screen-off'`. Comprueba posibles conflictos con otras extensiones que sustituyan los mismos manejadores. Evita publicar registros completos.

```sh
busctl --user set-property org.gnome.Mutter.DisplayConfig /org/gnome/Mutter/DisplayConfig org.gnome.Mutter.DisplayConfig PowerSaveMode i 0
```

Licencia MIT. El código de la extensión está en `extension/` y las pruebas en `tests/`.
