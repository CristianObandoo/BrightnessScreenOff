// DisplayConfig controls every active output, including mirrored outputs.
export function internalOnly(monitors) {
    const active = monitors.filter(m => m.is_active());
    return active.length === 1 && active[0].is_builtin() && !!active[0].get_backlight();
}

export class Controller {
    constructor(io) {
        this.io = io;
        this.serial = 0;
        this.checking = false;
        this.ownsOff = false;
    }

    async down(repeated) {
        if (this.ownsOff || this.checking)
            return;
        if (!this.io.eligible() || !this.io.minimum() || repeated) {
            this.io.stepDown();
            return;
        }

        const serial = ++this.serial;
        this.checking = true;
        try {
            const mode = await this.io.getMode();
            if (serial !== this.serial || mode !== 0 ||
                !this.io.eligible() || !this.io.minimum())
                return;
            this.ownsOff = true;
            await this.io.setMode(3);
        } catch (error) {
            if (serial === this.serial && this.ownsOff)
                await this.restore();
            throw error;
        } finally {
            if (serial === this.serial)
                this.checking = false;
        }
    }

    async restore(force = false) {
        const serial = ++this.serial;
        this.checking = false;
        if (!force && !this.ownsOff)
            return;
        // Set is sent on the same connection as the off request, in order.
        await this.io.setMode(0);
        if (serial === this.serial)
            this.ownsOff = false;
    }

    up() {
        this.io.stepUp();
        return this.restore();
    }

    modeChanged(mode) {
        if (mode !== 3)
            this.ownsOff = false;
    }
}
