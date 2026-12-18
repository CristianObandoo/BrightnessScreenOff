import {Controller, internalOnly} from '../extension/controller.js';

function equal(actual, expected) {
    if (JSON.stringify(actual) !== JSON.stringify(expected))
        throw new Error(`Expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
}
function monitor(active, builtin, backlight = true) {
    return {is_active: () => active, is_builtin: () => builtin, get_backlight: () => backlight};
}
const panel = monitor(true, true);
const external = monitor(true, false);
equal(internalOnly([]), false);
equal(internalOnly([panel]), true);
equal(internalOnly([monitor(true, true, false)]), false);
equal(internalOnly([external]), false);
equal(internalOnly([panel, external]), false);
equal(internalOnly([panel, monitor(false, false)]), true);

let level = 1;
let mode = 0;
let writes = [];
let eligible = true;
const io = {
    eligible: () => eligible,
    minimum: () => level === 0,
    stepDown: () => { level = Math.max(0, level - 1); },
    stepUp: () => { level++; },
    getMode: async () => mode,
    setMode: async value => { mode = value; writes.push(value); },
};
const c = new Controller(io);
await c.down(false);
equal(level, 0);
await c.down(true);
equal(writes, []);
await c.down(false);
await c.down(false);
equal(writes, [3]);
await c.up();
equal(writes, [3, 0]);
equal(level, 1);
await c.restore();
equal(writes, [3, 0]);

level = 0;
writes = [];
mode = -1;
await c.down(false);
equal(writes, []);
mode = 0;
eligible = false;
await c.down(false);
equal(writes, []);
eligible = true;
let release;
io.getMode = () => new Promise(r => { release = r; });
const pending = c.down(false);
await c.restore(); // Disable during the read.
release(0);
await pending;
equal(writes, []);

io.getMode = async () => mode;
await c.down(false);
await c.restore(); // Disable, sleep transition or hotplug after OFF.
equal(writes, [3, 0]);
await c.down(false);
mode = 0;
c.modeChanged(0); // Mutter woke the display independently.
await c.restore();
equal(writes, [3, 0, 3]);
await c.restore(true);
equal(writes, [3, 0, 3, 0]);

io.setMode = async value => {
    writes.push(value);
    if (value === 3)
        throw new Error('OFF failed');
};
let failed = false;
try {
    await c.down(false);
} catch {
    failed = true;
}
equal(failed, true);
equal(writes.slice(-2), [3, 0]);
print('OK: límites, repetición, topología, recuperación, cancelación y errores.');
