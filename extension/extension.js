import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {getLoginManager} from 'resource:///org/gnome/shell/misc/loginManager.js';
import {Controller, internalOnly} from './controller.js';

const iface = 'org.gnome.Mutter.DisplayConfig';
const path = '/org/gnome/Mutter/DisplayConfig';
const properties = 'org.freedesktop.DBus.Properties';
const recovery = 'brightness-screen-off-recover';

function request(method, args) {
    return new Promise((resolve, reject) => {
        Gio.DBus.session.call(iface, path, properties, method, args, null,
            Gio.DBusCallFlags.NO_AUTO_START, 3000, null, (bus, result) => {
                try {
                    resolve(bus.call_finish(result));
                } catch (error) {
                    reject(error);
                }
            });
    });
}

function report(error) {
    console.error('Brightness Screen Off', error);
}

export default class BrightnessScreenOff extends Extension {
    enable() {
        const brightness = Main.brightnessManager;
        if (!global.context.get_wayland_compositor() ||
            typeof brightness?._screenBrightnessDown !== 'function' ||
            typeof brightness?._screenBrightnessUp !== 'function')
            throw new Error('Se requiere el gestor de brillo de GNOME Shell 50 en Wayland.');

        const monitors = global.backend.get_monitor_manager();
        const login = getLoginManager();
        const down = brightness._screenBrightnessDown.bind(brightness);
        const up = brightness._screenBrightnessUp.bind(brightness);
        const controller = new Controller({
            eligible: () => Main.actionMode === Shell.ActionMode.NORMAL &&
                !login.preparingForSleep && internalOnly(monitors.get_monitors()),
            minimum: () => brightness.globalScale?.value <= 0.000001,
            stepDown: down,
            stepUp: up,
            getMode: async () => (await request('Get',
                new GLib.Variant('(ss)', [iface, 'PowerSaveMode']))).deepUnpack()[0].unpack(),
            setMode: mode => request('Set', new GLib.Variant('(ssv)',
                [iface, 'PowerSaveMode', new GLib.Variant('i', mode)])),
        });
        this._cleanup = [];
        this._controller = controller;
        try {
            const binding = Main.wm.addKeybinding(recovery, this.getSettings(),
                Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, Shell.ActionMode.NORMAL,
                () => {
                    controller.restore(true).catch(report);
                    if (brightness.globalScale?.value < 0.1)
                        brightness.globalScale.value = 0.1;
                });
            if (binding === Meta.KeyBindingAction.NONE)
                throw new Error('No se pudo registrar la tecla de recuperación.');
            this._cleanup.push(() => Main.wm.removeKeybinding(recovery));

            for (const [key, handler, original] of [
                ['screen-brightness-down', (_display, _window, event) =>
                    controller.down(event.get_flags() & Clutter.EventFlags.FLAG_REPEATED).catch(report), down],
                ['screen-brightness-up', () => controller.up().catch(report), up],
            ]) {
                if (!Meta.keybindings_set_custom_handler(key, handler))
                    throw new Error(`No se encontró el atajo nativo ${key}.`);
                this._cleanup.push(() => Meta.keybindings_set_custom_handler(key, original));
            }
            for (const [object, signal] of [[monitors, 'monitors-changed'], [login, 'prepare-for-sleep']]) {
                const id = object.connect(signal, () => controller.restore().catch(report));
                this._cleanup.push(() => object.disconnect(id));
            }

            const bus = Gio.DBus.session;
            const id = bus.signal_subscribe(iface, properties, 'PropertiesChanged',
                path, iface, Gio.DBusSignalFlags.NONE, (_bus, _name, _path, _iface, _signal, args) => {
                    const [, changes] = args.deepUnpack();
                    if (changes.PowerSaveMode)
                        controller.modeChanged(changes.PowerSaveMode.unpack());
                });
            this._cleanup.push(() => bus.signal_unsubscribe(id));
        } catch (error) {
            this.disable();
            throw error;
        }
    }

    disable() {
        this._controller?.restore().catch(report);
        for (const release of (this._cleanup ?? []).reverse())
            release();
        this._controller = null;
        this._cleanup = null;
    }
}
