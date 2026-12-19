/*
* Dhruva GNOME Extension
* Copyright (C) 2026 NarkAgni
*
* This program is free software: you can redistribute it and/or modify
* it under the terms of the GNU General Public License as published by
* the Free Software Foundation, either version 3 of the License, or
* any later version.
*
* This program is distributed in the hope that it will be useful,
* but WITHOUT ANY WARRANTY; without even the implied warranty of
* MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
* GNU General Public License for more details.
*
* You should have received a copy of the GNU General Public License
* along with this program. If not, see <https://www.gnu.org/licenses/>.
*/


import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gio from 'gi://Gio';
import Gdk from 'gi://Gdk';
import GLib from 'gi://GLib';
import cairo from 'gi://cairo';
import Pango from 'gi://Pango';
import GdkPixbuf from 'gi://GdkPixbuf';
import PangoCairo from 'gi://PangoCairo';
import { gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { onSettingChanged } from './SettingsSignals.js';
import {
    fmt, toggleGroup, addGroup, addGroupReset, addComboRow, showWhen, addSliderRow, addColorRow,
    parseColor, roundedRect, paintBackdrop, MOCK_ICON_COLORS,
} from './PrefsWidgets.js';


const PREVIEW_HEIGHT = 180;
const PREVIEW_RADIUS = 14;
const SOURCE_MAX_WIDTH = 1200;

const LOOKS = () => [
    { name: _('Crystal'), values: { 'blur-intensity': 10, 'blur-vibrancy': 1.05, 'blur-brightness': 0.6, 'blur-tint-opacity': 0.05 } },
    { name: _('Frosted'), values: { 'blur-intensity': 30, 'blur-vibrancy': 1.2, 'blur-brightness': 0.55, 'blur-tint-opacity': 0.15 } },
    { name: _('Vivid'), values: { 'blur-intensity': 22, 'blur-vibrancy': 1.8, 'blur-brightness': 0.5, 'blur-tint-opacity': 0.2 } },
    { name: _('Midnight'), values: { 'blur-intensity': 36, 'blur-vibrancy': 0.9, 'blur-brightness': 0.15, 'blur-tint-opacity': 0.35 } },
];

const MATERIAL_KEYS = ['blur-tint-color', 'blur-intensity', 'blur-vibrancy', 'blur-brightness', 'blur-tint-opacity'];
const LIGHT_KEYS = ['blur-border-glow', 'blur-highlight-angle'];

function coverPixbuf(source, w, h) {
    const scale = Math.max(w / source.get_width(), h / source.get_height());
    const scaledW = Math.max(w, Math.ceil(source.get_width() * scale));
    const scaledH = Math.max(h, Math.ceil(source.get_height() * scale));
    const scaled = source.scale_simple(scaledW, scaledH, GdkPixbuf.InterpType.BILINEAR);
    return scaled.new_subpixbuf(Math.floor((scaledW - w) / 2), Math.floor((scaledH - h) / 2), w, h);
}

function loadPixbuf(path) {
    if (!path || !GLib.file_test(path, GLib.FileTest.EXISTS)) return null;
    return GdkPixbuf.Pixbuf.new_from_file_at_scale(path, SOURCE_MAX_WIDTH, -1, true);
}

class BlurPreview {
    constructor(settings, bgSettings, ifaceSettings) {
        this._settings = settings;
        this._bgSettings = bgSettings;
        this._ifaceSettings = ifaceSettings;
        this._source = null;
        this._sourceDirty = true;
        this._cacheKey = '';
        this._sharp = null;
        this._blurred = null;

        this.widget = new Gtk.DrawingArea({
            content_height: PREVIEW_HEIGHT,
            hexpand: true,
        });
        this.widget.set_draw_func((_area, cr, w, h) => this._draw(cr, w, h));
    }

    sourceChanged() {
        this._sourceDirty = true;
        this.widget.queue_draw();
    }

    redraw() {
        this.widget.queue_draw();
    }

    _wallpaperPath() {
        const isDark = this._ifaceSettings.get_string('color-scheme') === 'prefer-dark';
        const uri = this._bgSettings.get_string(isDark ? 'picture-uri-dark' : 'picture-uri') ||
            this._bgSettings.get_string('picture-uri');
        return uri ? Gio.File.new_for_uri(uri).get_path() : null;
    }

    _ensureImages(w, h) {
        if (this._sourceDirty) {
            this._source = loadPixbuf(this._wallpaperPath());
            this._sourceDirty = false;
            this._cacheKey = '';
        }
        if (!this._source) {
            this._sharp = null;
            this._blurred = null;
            return;
        }

        const intensity = this._settings.get_double('blur-intensity');
        const vibrancy = this._settings.get_double('blur-vibrancy');
        const key = `${w}x${h}|${Math.round(intensity)}|${vibrancy.toFixed(2)}`;
        if (key === this._cacheKey) return;

        this._sharp = coverPixbuf(this._source, w, h);

        const factor = 1 + intensity / 3;
        const midW = Math.max(1, Math.round(w / Math.sqrt(factor)));
        const midH = Math.max(1, Math.round(h / Math.sqrt(factor)));
        const smallW = Math.max(1, Math.round(w / factor));
        const smallH = Math.max(1, Math.round(h / factor));
        const blurred = this._sharp
            .scale_simple(midW, midH, GdkPixbuf.InterpType.BILINEAR)
            .scale_simple(smallW, smallH, GdkPixbuf.InterpType.BILINEAR)
            .scale_simple(w, h, GdkPixbuf.InterpType.BILINEAR);

        this._blurred = blurred.copy();
        blurred.saturate_and_pixelate(this._blurred, vibrancy, false);
        this._cacheKey = key;
    }

    _draw(cr, w, h) {
        const s = this._settings;
        const isEnabled = s.get_boolean('blur-enabled');
        this._ensureImages(w, h);

        roundedRect(cr, 0, 0, w, h, PREVIEW_RADIUS);
        cr.clip();

        if (this._sharp) {
            Gdk.cairo_set_source_pixbuf(cr, this._sharp, 0, 0);
            cr.paint();
        } else {
            paintBackdrop(cr, w, h);
        }

        const dockH = 58;
        const dockW = Math.min(w - 48, 460);
        const dockX = (w - dockW) / 2;
        const dockY = h - dockH - 22;
        const dockR = 18;

        cr.save();
        roundedRect(cr, dockX, dockY, dockW, dockH, dockR);
        cr.clip();
        if (isEnabled && this._blurred) {
            Gdk.cairo_set_source_pixbuf(cr, this._blurred, 0, 0);
            cr.paint();

            const brightness = s.get_double('blur-brightness');
            if (brightness < 0.5) cr.setSourceRGBA(0, 0, 0, (0.5 - brightness) * 1.1);
            else cr.setSourceRGBA(1, 1, 1, (brightness - 0.5) * 0.5);
            cr.paint();

            const tint = parseColor(s.get_string('blur-tint-color'));
            cr.setSourceRGBA(tint.red, tint.green, tint.blue, s.get_double('blur-tint-opacity') * 0.7);
            cr.paint();
        } else {
            cr.setSourceRGBA(0.12, 0.12, 0.15, 0.88);
            cr.paint();
        }
        cr.restore();

        this._drawIcons(cr, dockX, dockY, dockW, dockH);
        this._drawEdge(cr, dockX, dockY, dockW, dockH, dockR, isEnabled);
        this._drawBadge(cr, isEnabled);
    }

    _drawIcons(cr, x, y, w, h) {
        const size = 34;
        const gap = 12;
        const count = MOCK_ICON_COLORS.length;
        const total = count * size + (count - 1) * gap;
        let iconX = x + (w - total) / 2;
        const iconY = y + (h - size) / 2;

        for (const [r, g, b] of MOCK_ICON_COLORS) {
            roundedRect(cr, iconX, iconY, size, size, 9);
            cr.setSourceRGBA(r, g, b, 0.95);
            cr.fill();
            iconX += size + gap;
        }
    }

    _drawEdge(cr, x, y, w, h, r, isEnabled) {
        roundedRect(cr, x + 0.5, y + 0.5, w - 1, h - 1, r);
        cr.setLineWidth(1);
        cr.setSourceRGBA(1, 1, 1, 0.14);
        cr.strokePreserve();

        const glow = isEnabled ? this._settings.get_double('blur-border-glow') : 0;
        if (glow <= 0) {
            cr.newPath();
            return;
        }

        const angle = this._settings.get_double('blur-highlight-angle') * Math.PI / 180;
        const cx = x + w / 2;
        const cy = y + h / 2;
        const reach = w / 2;
        const gradient = new cairo.LinearGradient(
            cx - Math.cos(angle) * reach, cy + Math.sin(angle) * reach,
            cx + Math.cos(angle) * reach, cy - Math.sin(angle) * reach);
        gradient.addColorStopRGBA(0, 1, 1, 1, 0);
        gradient.addColorStopRGBA(1, 1, 1, 1, Math.min(1, glow));
        cr.setSource(gradient);
        cr.setLineWidth(1.6);
        cr.stroke();
    }

    _drawBadge(cr, isEnabled) {
        let text = _('Blur off');
        if (isEnabled) text = this._settings.get_string('blur-mode') === 'static' ? _('Static blur') : _('Dynamic blur');

        const layout = PangoCairo.create_layout(cr);
        layout.set_text(text, -1);
        layout.set_font_description(Pango.FontDescription.from_string('Sans Bold 9'));
        const [textW, textH] = layout.get_pixel_size();

        roundedRect(cr, 12, 12, textW + 20, textH + 10, (textH + 10) / 2);
        cr.setSourceRGBA(0, 0, 0, 0.45);
        cr.fill();
        cr.setSourceRGBA(1, 1, 1, 0.92);
        cr.moveTo(22, 17);
        PangoCairo.show_layout(cr, layout);
    }
}


export function buildBlurPage(window, settings) {
    const page = new Adw.PreferencesPage({
        title: _('Blur'),
        icon_name: 'view-paged-symbolic',
    });

    const bgSettings = new Gio.Settings({ schema: 'org.gnome.desktop.background' });
    const ifaceSettings = new Gio.Settings({ schema: 'org.gnome.desktop.interface' });
    const preview = new BlurPreview(settings, bgSettings, ifaceSettings);

    const heroGroup = addGroup(page, _('Blur Material'), _('Frosted glass behind the dock and menus'));
    const enableSwitch = new Gtk.Switch({ valign: Gtk.Align.CENTER });
    settings.bind('blur-enabled', enableSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
    heroGroup.set_header_suffix(enableSwitch);
    const isBlurOn = () => settings.get_boolean('blur-enabled');
    const modes = [
        { value: 'dynamic', name: _('Dynamic'), icon: 'view-refresh-symbolic',
            tooltip: _('Follow windows and wallpaper behind the dock in real time') },
        { value: 'static', name: _('Static'), icon: 'image-x-generic-symbolic',
            tooltip: _('Blur the current wallpaper and ignore open windows') },
    ];
    const mode = toggleGroup(modes, index => settings.set_string('blur-mode', modes[index].value));
    mode.widget.halign = Gtk.Align.CENTER;
    mode.widget.margin_bottom = 12;
    const syncMode = () => mode.sync(settings.get_string('blur-mode') === 'static' ? 1 : 0);
    onSettingChanged(settings, 'blur-mode', syncMode);
    syncMode();
    showWhen(mode.widget, settings, ['blur-enabled'], isBlurOn);
    heroGroup.add(mode.widget);
    heroGroup.add(preview.widget);

    const background = addGroup(page, _('Dock background'));
    showWhen(background, settings, ['blur-enabled'], () => !isBlurOn());
    addComboRow(background, settings, 'dock-theme', _('Style'), '', [
        { name: _('Light'), value: 'ash' },
        { name: _('Dark'), value: 'carbon' },
        { name: _('Custom'), value: 'default' },
    ]);
    showWhen(addColorRow(background, settings, 'background-color', _('Color')), settings,
        ['dock-theme'], () => settings.get_string('dock-theme') === 'default');
    addSliderRow(background, settings, 'background-opacity', _('Opacity'), '',
        { lower: 0, upper: 100, step: 1 }, fmt.percent);
    addSliderRow(background, settings, 'stroke-width', _('Border width'), '',
        { lower: 0, upper: 6, step: 1 }, fmt.px);
    addColorRow(background, settings, 'stroke-color', _('Border color'));
    addSliderRow(background, settings, 'stroke-opacity', _('Border opacity'), '',
        { lower: 0, upper: 100, step: 1 }, fmt.percent);

    const materialGroup = addGroup(page, _('Glass'), _('Start from a look, then fine-tune'));
    addGroupReset(materialGroup, settings, MATERIAL_KEYS);

    const looks = LOOKS();
    const custom = looks.length;
    let applying = false;
    const glass = toggleGroup([...looks, { name: _('Custom') }], index => {
        if (index === custom) return;
        // A preset writes several keys. Ignore partial matches until all are set.
        applying = true;
        try {
            for (const [key, value] of Object.entries(looks[index].values))
                settings.set_double(key, value);
        } finally {
            applying = false;
            syncGlass();
        }
    });
    const syncGlass = () => {
        if (applying) return;
        const match = looks.findIndex(({ values }) => Object.entries(values).every(
            ([key, value]) => Math.abs(settings.get_double(key) - value) < 0.005
        ));
        glass.sync(match < 0 ? custom : match);
    };
    for (const key of Object.keys(looks[0].values))
        onSettingChanged(settings, key, syncGlass);
    syncGlass();
    glass.widget.margin_top = glass.widget.margin_bottom = 10;
    glass.widget.margin_start = glass.widget.margin_end = 10;
    materialGroup.add(new Adw.PreferencesRow({ child: glass.widget, activatable: false }));

    addColorRow(materialGroup, settings, 'blur-tint-color', _('Tint'), _('Colour washed over the glass'));
    addSliderRow(materialGroup, settings, 'blur-tint-opacity', _('Tint Strength'), _('How much of the tint shows'),
        { lower: 0, upper: 1, step: 0.01 }, fmt.fraction);
    addSliderRow(materialGroup, settings, 'blur-intensity', _('Blur'), _('How soft the background becomes'),
        { lower: 0, upper: 64, step: 1 }, fmt.px);
    addSliderRow(materialGroup, settings, 'blur-vibrancy', _('Vibrancy'), _('Colour saturation seen through the glass'),
        { lower: 0.5, upper: 2, step: 0.05 }, fmt.times);
    addSliderRow(materialGroup, settings, 'blur-brightness', _('Brightness'), _('Darker glass on the left, lighter on the right'),
        { lower: 0, upper: 1, step: 0.01 }, fmt.fraction);
    showWhen(materialGroup, settings, ['blur-enabled'], isBlurOn);

    const lightGroup = addGroup(page, _('Edge Light'), _('A thin highlight along the rim of the glass'));
    addGroupReset(lightGroup, settings, LIGHT_KEYS);
    addSliderRow(lightGroup, settings, 'blur-border-glow', _('Glow'), _('Strength of the rim highlight'),
        { lower: 0, upper: 1, step: 0.05 }, fmt.fraction);
    addSliderRow(lightGroup, settings, 'blur-highlight-angle', _('Light Direction'), _('Where the light falls from'),
        { lower: 0, upper: 360, step: 5 }, fmt.deg);
    showWhen(lightGroup, settings, ["blur-enabled"], isBlurOn);

    for (const key of ['picture-uri', 'picture-uri-dark'])
        onSettingChanged(bgSettings, key, () => preview.sourceChanged());
    onSettingChanged(ifaceSettings, 'color-scheme', () => preview.sourceChanged());
    for (const key of ['blur-enabled', 'blur-mode', ...MATERIAL_KEYS, ...LIGHT_KEYS])
        onSettingChanged(settings, key, () => preview.redraw());

    window.add(page);
    return page;
}
