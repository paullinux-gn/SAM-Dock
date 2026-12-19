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
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Graphene from 'gi://Graphene';
import Gsk from 'gi://Gsk';
import cairo from 'gi://cairo';

import { makeGroupResetBtn } from './ResetButtons.js';
import { onSettingChanged } from './SettingsSignals.js';


export const fmt = {
    px: value => `${Math.round(value)} px`,
    ms: value => `${Math.round(value)} ms`,
    percent: value => `${Math.round(value)}%`,
    fraction: value => `${Math.round(value * 100)}%`,
    times: value => `${value.toFixed(2)}×`,
    deg: value => `${Math.round(value)}°`,
    plain: value => `${Math.round(value)}`,
};

function appendRow(parent, row) {
    if (parent.add_row) parent.add_row(row);
    else parent.add(row);
    return row;
}

export function addGroup(page, title = '', description = '') {
    const group = new Adw.PreferencesGroup({
        title: title ?? '',
        description: description ?? '',
    });
    page.add(group);
    return group;
}

export function addGroupReset(group, settings, keys) {
    group.set_header_suffix(makeGroupResetBtn(settings)(keys));
}

export function showWhen(widget, settings, keys, isVisible) {
    const sync = () => widget.set_visible(isVisible());
    for (const key of keys) onSettingChanged(settings, key, sync);
    sync();
}

export function addSwitchRow(parent, settings, key, title, subtitle = '') {
    const row = new Adw.SwitchRow({ title, subtitle: subtitle ?? '' });
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return appendRow(parent, row);
}

let _prefsCssProvider = null;
export function ensurePreferencesCss() {
    if (_prefsCssProvider) return;
    _prefsCssProvider = new Gtk.CssProvider();
    _prefsCssProvider.load_from_string(`
        .sam-dock-prefs.sam-light button.sam-position:not(:checked),
        .sam-dock-prefs.sam-light toggle-group,
        .sam-dock-prefs.sam-light .linked button.toggle:not(:checked) {
            background-color: color-mix(in srgb, var(--accent-bg-color) 9%, var(--window-bg-color));
        }

        .sam-dock-prefs.sam-light button.sam-position:not(:checked):hover,
        .sam-dock-prefs.sam-light toggle-group toggle:not(:checked):hover,
        .sam-dock-prefs.sam-light .linked button.toggle:not(:checked):hover {
            background-color: color-mix(in srgb, var(--accent-bg-color) 15%, var(--window-bg-color));
        }

        .sam-dock-prefs button.sam-position:checked,
        .sam-dock-prefs toggle-group toggle:checked,
        .sam-dock-prefs .linked button.toggle:checked {
            background-color: color-mix(in srgb, var(--accent-bg-color) 24%, var(--window-bg-color));
        }

        .sam-dock-prefs toggle-group toggle:checked,
        .sam-dock-prefs .linked button.toggle:checked {
            --sam-shadow: color-mix(in srgb, var(--accent-bg-color) 72%, black);
            box-shadow: 0 1px 2px color-mix(in srgb, var(--sam-shadow) 26%, transparent),
                        0 2px 6px color-mix(in srgb, var(--sam-shadow) 20%, transparent);
        }

        .sam-dock-prefs button.sam-position:checked:hover,
        .sam-dock-prefs toggle-group toggle:checked:hover,
        .sam-dock-prefs .linked button.toggle:checked:hover {
            background-color: color-mix(in srgb, var(--accent-bg-color) 32%, var(--window-bg-color));
        }

        scale.sett-segmented-scale.horizontal > trough,
        scale.sett-segmented-scale.horizontal:hover > trough,
        scale.sett-segmented-scale.horizontal:active > trough {
          min-height: 14px;
          background: none;
          box-shadow: none;
        }

        scale.sett-segmented-scale.horizontal > trough > slider {
          min-width: 13px;
          min-height: 30px;
          margin: -8px -3px;
          border-radius: 99px;
          transform: none;
        }

        scale.sett-segmented-scale.horizontal {
          --sett-volume-handle-accent: color-mix(in srgb, var(--accent-bg-color) 70%, black);
        }

        scale.sett-segmented-scale.dark.horizontal > trough > slider {
          background: #202126;
          box-shadow: inset 0 0 0 1px alpha(white, 0.26), 0 1px 3px alpha(black, 0.5);
        }

        scale.sett-segmented-scale.horizontal:hover > trough > slider {
          outline: 1px solid var(--sett-volume-handle-accent);
          outline-offset: 3px;
        }

        scale.sett-segmented-scale.horizontal:active > trough > slider,
        scale.sett-segmented-scale.horizontal > trough > slider:active {
          background-color: var(--sett-volume-handle-accent);
        }

        .dhruva-slider-value {
            font-weight: 600;
            font-variant-numeric: tabular-nums;
        }
    `);
    Gtk.StyleContext.add_provider_for_display(
        Gdk.Display.get_default(),
        _prefsCssProvider,
        Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION
    );
}

const GNOME_ACCENT_HEX = {
    blue: '#3584e4',
    teal: '#2190a4',
    green: '#3a944a',
    yellow: '#c88800',
    orange: '#ed5b00',
    red: '#e62d42',
    pink: '#d56199',
    purple: '#9141ac',
    slate: '#6f8396',
};

export function getSystemAccentRGBA() {
    const styleMgr = Adw.StyleManager.get_default();
    if (styleMgr && styleMgr.get_accent_color_rgba) {
        return styleMgr.get_accent_color_rgba();
    }

    const iface = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });
    const name = iface.settings_schema.has_key('accent-color') ? iface.get_string('accent-color') : '';
    return parseColor(GNOME_ACCENT_HEX[name] || '#3584e4');
}

export function redrawOnAccentChange(area) {
    const styleMgr = Adw.StyleManager.get_default();
    if (styleMgr && styleMgr.get_accent_color_rgba) {
        const sigId = styleMgr.connect('notify::accent-color-rgba', () => area.queue_draw());
        area.connect('destroy', () => styleMgr.disconnect(sigId));
    }
}

// GJS port of Sett's panels/common/cc-segmented-scale.c (GPL-3.0-or-later).
// GTK renders the handle, focus ring and input behavior over the segmented track.
const SegmentedScale = GObject.registerClass(
    class SamDockSegmentedScale extends Gtk.Scale {
        vfunc_snapshot(snapshot) {
            const track = this.get_range_rect();
            if (track.width > 0 && track.height > 0)
                this._drawSegments(snapshot, track);
            super.vfunc_snapshot(snapshot);
        }

        _drawSegments(snapshot, track) {
            const adj = this.get_adjustment();
            const span = adj.upper - adj.page_size - adj.lower;
            if (span <= 0) return;
            const fraction = Math.max(0, Math.min(1, (adj.value - adj.lower) / span));
            // Sett's discrete mode for short ranges, its volume scale for fine ranges.
            const steps = Math.round(span / adj.step_increment);
            const stepped = steps > 0 && steps < 20;
            const count = stepped ? steps + 1 : 20;
            const gap = 2;
            const width = (track.width - (count - 1) * gap) / count;
            if (width <= 0) return;

            const rtl = this.get_flippable() && this.get_direction() === Gtk.TextDirection.RTL;
            const reversed = this.get_inverted() !== rtl;
            const accent = getSystemAccentRGBA();
            const dark = this.has_css_class('dark');
            const empty = dark ? this.get_style_context().get_color() : accent.copy();
            empty.alpha = Adw.StyleManager.get_default().high_contrast ? 0.32 : 0.16;
            const rect = new Graphene.Rect();
            const clip = new Gsk.RoundedRect();
            const color = new Gdk.RGBA({ alpha: 1 });
            for (let i = 0; i < count; i++) {
                const offset = i * (width + gap);
                const x = track.x + (reversed ? track.width - offset - width : offset);
                const fill = stepped
                    ? (i <= Math.round(fraction * steps) ? width : 0)
                    : Math.min(width, track.width * fraction - offset);
                rect.init(x, track.y, width, track.height);
                clip.init_from_rect(rect, 2);
                snapshot.push_rounded_clip(clip);
                if (fill < width) snapshot.append_color(empty, rect);
                if (fill > 0) {
                    const shade = i / (count - 1);
                    const white = (dark ? 0.07 : 0.5) * (1 - shade);
                    const mix = dark ? 0.45 + 0.35 * shade : 0.5 + 0.2 * shade;
                    color.red = white + mix * accent.red;
                    color.green = white + mix * accent.green;
                    color.blue = white + mix * accent.blue;
                    rect.init(reversed ? x + width - fill : x, track.y, fill, track.height);
                    snapshot.append_color(color, rect);
                }
                snapshot.pop();
            }
        }
    });

export function addSliderRow(parent, settings, key, title, subtitle, range, format) {
    const row = new Adw.ActionRow({ title, subtitle: subtitle || '' });
    const adjustment = new Gtk.Adjustment({
        lower: range.lower,
        upper: range.upper,
        step_increment: range.step,
        page_increment: range.step * 5,
    });
    settings.bind(key, adjustment, 'value', Gio.SettingsBindFlags.DEFAULT);

    const decimals = String(range.step).split('.')[1]?.length ?? 0;
    const scale = new SegmentedScale({
        adjustment,
        orientation: Gtk.Orientation.HORIZONTAL,
        width_request: 220,
        valign: Gtk.Align.CENTER,
        draw_value: false,
        has_origin: false,
        round_digits: decimals,
    });
    scale.add_css_class('sett-segmented-scale');
    const style = Adw.StyleManager.get_default();
    const syncTheme = () => {
        if (style.dark) scale.add_css_class('dark');
        else scale.remove_css_class('dark');
        scale.queue_draw();
    };
    syncTheme();
    const themeId = style.connect('notify::dark', syncTheme);
    scale.connect('destroy', () => style.disconnect(themeId));
    scale.update_property([Gtk.AccessibleProperty.LABEL], [title]);
    scale.connect('change-value', (_scale, _scroll, value) => {
        const steps = Math.round((value - range.lower) / range.step);
        adjustment.value = Number((range.lower + steps * range.step).toFixed(decimals));
        return true;
    });
    redrawOnAccentChange(scale);

    const box = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        valign: Gtk.Align.CENTER,
    });

    const valueLabel = new Gtk.Label({
        label: format(adjustment.get_value()),
        css_classes: ['dhruva-slider-value'],
        xalign: 1,
        width_chars: 6,
        valign: Gtk.Align.CENTER,
    });

    adjustment.connect('value-changed', () => {
        valueLabel.set_label(format(adjustment.value));
        scale.queue_draw();
    });

    box.append(scale);
    box.append(valueLabel);
    row.add_suffix(box);
    return appendRow(parent, row);
}

export function addComboRow(parent, settings, key, title, subtitle, options) {
    const row = new Adw.ComboRow({
        title,
        subtitle: subtitle ?? '',
        model: Gtk.StringList.new(options.map(option => option.name)),
    });

    const sync = () => {
        const index = options.findIndex(option => option.value === settings.get_string(key));
        if (index >= 0 && row.get_selected() !== index) row.set_selected(index);
    };
    row.connect('notify::selected', () => {
        const option = options[row.get_selected()];
        if (option && option.value !== settings.get_string(key)) settings.set_string(key, option.value);
    });
    onSettingChanged(settings, key, sync);
    sync();

    return appendRow(parent, row);
}

export function bindChoice(settings, key, buttonsByValue) {
    const sync = () => {
        const button = buttonsByValue.get(settings.get_string(key));
        if (button && !button.get_active()) button.set_active(true);
    };
    for (const [value, button] of buttonsByValue) {
        button.connect('toggled', () => {
            if (button.get_active() && settings.get_string(key) !== value) settings.set_string(key, value);
        });
    }
    onSettingChanged(settings, key, sync);
    sync();
}

export function toggleGroup(options, onSelect) {
    const native = !!Adw.ToggleGroup;
    const widget = native
        ? new Adw.ToggleGroup({ homogeneous: true })
        : new Gtk.Box({ homogeneous: true, css_classes: ['linked'] });
    const buttons = [];
    let syncing = false;
    const select = index => {
        if (!syncing && options[index]) onSelect(index);
    };

    options.forEach(({ name, icon, tooltip }, index) => {
        const control = native ? new Adw.Toggle({ label: name }) : new Gtk.ToggleButton({ label: name });
        if (icon) {
            const box = new Gtk.Box({ spacing: 6, halign: Gtk.Align.CENTER, margin_start: 14, margin_end: 14 });
            box.append(new Gtk.Image({ icon_name: icon }));
            box.append(new Gtk.Label({ label: name }));
            control.child = box;
        }
        if (native) {
            if (tooltip) control.tooltip = tooltip;
            widget.add(control);
        } else {
            if (tooltip) control.tooltip_text = tooltip;
            if (index) control.set_group(buttons[0]);
            control.connect('toggled', () => {
                if (control.active) select(index);
            });
            buttons.push(control);
            widget.append(control);
        }
    });
    if (native) widget.connect('notify::active', () => select(widget.active));

    return {
        widget,
        sync(index) {
            syncing = true;
            if (native) widget.active = index;
            else buttons[index].active = true;
            syncing = false;
        },
    };
}

export function addSegmentedRow(parent, settings, key, title, labels, stacked = false) {
    const options = Object.entries(labels).map(([value, name]) => ({ value, name }));
    const group = toggleGroup(options, index => settings.set_string(key, options[index].value));
    const sync = () => {
        const value = settings.get_string(key);
        const index = options.findIndex(option => option.value === value);
        group.sync(Math.max(0, index));
    };
    onSettingChanged(settings, key, sync);
    sync();

    const control = group.widget;
    control.valign = Gtk.Align.CENTER;
    control.update_property([Gtk.AccessibleProperty.LABEL], [title]);
    if (stacked) {
        control.homogeneous = false;
        const box = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL, spacing: 10,
            margin_top: 12, margin_bottom: 12, margin_start: 12, margin_end: 12,
        });
        box.append(new Gtk.Label({ label: title, xalign: 0, margin_start: 4 }));
        box.append(control);
        return appendRow(parent, new Adw.PreferencesRow({ child: box, activatable: false }));
    }

    control.width_request = 300;
    const row = new Adw.ActionRow({ title });
    row.add_suffix(control);
    return appendRow(parent, row);
}

export function parseColor(hex) {
    const rgba = new Gdk.RGBA();
    if (!rgba.parse(hex)) rgba.parse('#ffffff');
    return rgba;
}

function toHex(rgba) {
    const channel = value => Math.round(value * 255).toString(16).padStart(2, '0');
    return `#${channel(rgba.red)}${channel(rgba.green)}${channel(rgba.blue)}`;
}

export function addColorRow(parent, settings, key, title, subtitle = '') {
    const row = new Adw.ActionRow({ title, subtitle: subtitle ?? '' });
    const button = new Gtk.ColorDialogButton({
        dialog: new Gtk.ColorDialog({ with_alpha: false }),
        rgba: parseColor(settings.get_string(key)),
        valign: Gtk.Align.CENTER,
    });

    button.connect('notify::rgba', () => {
        const hex = toHex(button.get_rgba());
        if (hex !== settings.get_string(key)) settings.set_string(key, hex);
    });
    onSettingChanged(settings, key, () => {
        const rgba = parseColor(settings.get_string(key));
        if (!rgba.equal(button.get_rgba())) button.set_rgba(rgba);
    });

    row.add_suffix(button);
    return appendRow(parent, row);
}

export function addToggleExpander(parent, settings, key, title, subtitle = '') {
    const expander = new Adw.ExpanderRow({ title, subtitle: subtitle ?? '', show_enable_switch: true });
    settings.bind(key, expander, 'enable-expansion', Gio.SettingsBindFlags.DEFAULT);
    const syncExpanded = () => expander.set_expanded(settings.get_boolean(key));
    onSettingChanged(settings, key, syncExpanded);
    syncExpanded();
    return appendRow(parent, expander);
}

export function addChoiceCards(group, settings, key, options) {
    const box = new Gtk.FlowBox({
        selection_mode: Gtk.SelectionMode.NONE,
        activate_on_single_click: false,
        homogeneous: true,
        min_children_per_line: 1,
        max_children_per_line: options.length,
        column_spacing: 12,
        row_spacing: 12,
    });
    const buttonsByValue = new Map();
    let first = null;

    for (const option of options) {
        const content = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 6,
            margin_top: 14,
            margin_bottom: 14,
            margin_start: 16,
            margin_end: 16,
        });

        if (option.art) content.append(option.art);
        else content.append(new Gtk.Image({ icon_name: option.icon, pixel_size: 28, halign: Gtk.Align.START }));

        content.append(new Gtk.Label({
            label: option.title,
            xalign: option.art ? 0.5 : 0,
            css_classes: ['heading'],
        }));
        if (option.description) {
            content.append(new Gtk.Label({
                label: option.description,
                xalign: 0,
                wrap: true,
                width_chars: 1,
                css_classes: ['dim-label', 'caption'],
            }));
        }

        const button = new Gtk.ToggleButton({ child: content, hexpand: true });
        button.add_css_class('sam-position');
        if (first) button.set_group(first);
        else first = button;
        buttonsByValue.set(option.value, button);
        box.append(button);
    }

    bindChoice(settings, key, buttonsByValue);
    group.add(box);
    return box;
}

export function roundedRect(cr, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    cr.newSubPath();
    cr.arc(x + w - radius, y + radius, radius, -Math.PI / 2, 0);
    cr.arc(x + w - radius, y + h - radius, radius, 0, Math.PI / 2);
    cr.arc(x + radius, y + h - radius, radius, Math.PI / 2, Math.PI);
    cr.arc(x + radius, y + radius, radius, Math.PI, 1.5 * Math.PI);
    cr.closePath();
}

export const MOCK_ICON_COLORS = [
    [0.36, 0.62, 0.98], [0.98, 0.55, 0.24], [0.30, 0.80, 0.52],
    [0.86, 0.36, 0.62], [0.96, 0.80, 0.30], [0.52, 0.46, 0.94], [0.40, 0.82, 0.86],
];

export function paintBackdrop(cr, w, h) {
    const base = new cairo.LinearGradient(0, 0, w, h);
    base.addColorStopRGB(0, 0.13, 0.19, 0.34);
    base.addColorStopRGB(1, 0.27, 0.16, 0.36);
    cr.setSource(base);
    cr.paint();

    const glow = new cairo.RadialGradient(w * 0.3, h * 0.2, 0, w * 0.3, h * 0.2, w * 0.6);
    glow.addColorStopRGBA(0, 0.98, 0.62, 0.42, 0.45);
    glow.addColorStopRGBA(1, 0.98, 0.62, 0.42, 0);
    cr.setSource(glow);
    cr.paint();
}