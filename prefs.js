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
import { ExtensionPreferences, gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import { buildBlurPage } from './src/prefs/BlurPage.js';
import { disconnectSettingSignals } from './src/prefs/SettingsSignals.js';
import {
    addColorRow, addSegmentedRow, addGroup, addGroupReset, addSliderRow,
    addSwitchRow, addToggleExpander, fmt, showWhen, addChoiceCards, roundedRect,
    getSystemAccentRGBA, redrawOnAccentChange, ensurePreferencesCss,
} from './src/prefs/PrefsWidgets.js';

function findHeader(widget) {
    if (widget instanceof Adw.HeaderBar) return widget;
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling()) {
        const header = findHeader(child);
        if (header) return header;
    }
    return null;
}

function setupPageSwitcher(window, pages) {
    // Older libadwaita versions keep their built-in page switcher.
    if (!Adw.ToggleGroup) return;
    const header = findHeader(window);
    if (!header) return;

    const group = new Adw.ToggleGroup({
        homogeneous: true,
        valign: Gtk.Align.CENTER,
        margin_top: 8,
        margin_bottom: 8,
    });
    for (const page of pages) {
        const content = new Gtk.Box({ spacing: 6, halign: Gtk.Align.CENTER, margin_start: 14, margin_end: 14 });
        content.append(new Gtk.Image({ icon_name: page.icon_name }));
        content.append(new Gtk.Label({ label: page.title }));
        group.add(new Adw.Toggle({ label: page.title, child: content }));
    }
    const sync = () => {
        const index = pages.indexOf(window.get_visible_page());
        if (index >= 0 && group.active !== index) group.active = index;
    };
    sync();
    group.connect('notify::active', () => {
        const page = pages[group.active];
        if (page && window.get_visible_page() !== page) window.set_visible_page(page);
    });
    window.connect('notify::visible-page', sync);
    header.set_title_widget(group);
}

function positionIcon(edge) {
    const icon = new Gtk.DrawingArea({ content_width: 72, content_height: 46, halign: Gtk.Align.CENTER });
    icon.set_draw_func((area, cr, w, h) => {
        const color = getSystemAccentRGBA();
        roundedRect(cr, 1, 1, w - 2, h - 2, 6);
        cr.setSourceRGBA(color.red, color.green, color.blue, 0.7);
        cr.setLineWidth(2);
        cr.stroke();

        const bottom = edge === 'BOTTOM';
        const x = bottom ? w / 4 : edge === 'LEFT' ? 6 : w - 12;
        const y = bottom ? h - 12 : h / 5;
        roundedRect(cr, x, y, bottom ? w / 2 : 6, bottom ? 6 : h * 0.6, 3);
        cr.setSourceRGBA(color.red, color.green, color.blue, 1);
        cr.fill();
    });
    redrawOnAccentChange(icon);
    return icon;
}

export default class SamDockPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        ensurePreferencesCss();
        window.add_css_class('sam-dock-prefs');
        const style = Adw.StyleManager.get_default();
        const syncTheme = () => {
            if (style.dark) window.remove_css_class('sam-light');
            else window.add_css_class('sam-light');
        };
        syncTheme();
        const themeId = style.connect('notify::dark', syncTheme);
        window.set_default_size(900, 760);
        const s = this.getSettings();
        const page = (title, icon_name) => {
            const p = new Adw.PreferencesPage({ title, icon_name });
            window.add(p);
            return p;
        };
        const slider = (parent, key, title, lower, upper, step = 1, format = fmt.px) =>
            addSliderRow(parent, s, key, title, '', { lower, upper, step }, format);
        const dock = page(_('Dock'), 'preferences-desktop-display-symbolic');
        const position = addGroup(dock, _('Dock position'));
        addChoiceCards(position, s, 'dock-position', [
            { value: 'LEFT', title: _('Left'), art: positionIcon('LEFT') },
            { value: 'BOTTOM', title: _('Bottom'), art: positionIcon('BOTTOM') },
            { value: 'RIGHT', title: _('Right'), art: positionIcon('RIGHT') },
        ]);
        const size = addGroup(dock, _('Size and spacing'));
        slider(size, 'icon-size', _('Icon size'), 16, 96);
        slider(size, 'icon-spacing', _('Icon spacing'), 0, 24);
        slider(size, 'dock-margin', _('Distance from edge'), 0, 48);
        slider(size, 'dock-padding', _('End padding'), 0, 36);
        slider(size, 'dock-height', _('Side padding'), 0, 30);
        slider(size, 'border-radius', _('Corner radius'), 0, 48);
        addSwitchRow(size, s, 'show-on-all-monitors', _('Show on all displays'));
        addGroupReset(size, s, ['icon-size', 'icon-spacing', 'dock-margin',
            'dock-padding', 'dock-height', 'border-radius', 'show-on-all-monitors']);

        const items = addGroup(dock, _('Dock items'));
        addSwitchRow(items, s, 'show-unpinned-apps', _('Show running apps that aren’t pinned'));
        addSwitchRow(items, s, 'minimized-thumbnails', _('Show minimized windows separately'));
        addSwitchRow(items, s, 'show-grid-button', _('Applications grid'));
        addSwitchRow(items, s, 'show-downloads', _('Downloads'));
        addSwitchRow(items, s, 'show-trash', _('Trash'));
        addSwitchRow(items, s, 'show-module-separator', _('Divider before windows and folders'));
        addSwitchRow(items, s, 'show-app-separator', _('Divider after pinned apps'));

        const dots = addGroup(dock, _('Indicators'));
        const running = addToggleExpander(dots, s, 'show-running-indicators', _('Running apps'));
        slider(running, 'indicator-size', _('Dot size'), 2, 10);
        addSegmentedRow(running, s, 'indicator-color-mode', _('Dot color'), { custom: _('Custom'), dominant: _('Match icon') });
        showWhen(addColorRow(running, s, 'indicator-color', _('Custom color')), s,
            ['indicator-color-mode'], () => s.get_string('indicator-color-mode') === 'custom');
        addSwitchRow(dots, s, 'show-notification-badges', _('Notification badges'));

        const motion = page(_('Behavior'), 'preferences-system-symbolic');
        const zoom = addGroup(motion, _('Magnification'));
        const hover = addToggleExpander(zoom, s, 'hover-zoom', _('Magnify icons on hover'));
        slider(hover, 'hover-zoom-factor', _('Maximum size'), 1.1, 3, 0.1, fmt.times);
        slider(hover, 'hover-zoom-radius', _('Spread'), 2, 5.5, 0.25, v => v.toFixed(2));
        slider(hover, 'hover-zoom-rise', _('Lift'), 0, 44, 2);
        slider(hover, 'hover-zoom-smoothness', _('Smoothness'), 0.1, 0.5, 0.02, v => v.toFixed(2));
        slider(hover, 'hover-zoom-gap-factor', _('Spacing during zoom'), 1, 3, 0.1, fmt.times);
        addGroupReset(zoom, s, ['hover-zoom', 'hover-zoom-factor', 'hover-zoom-radius',
            'hover-zoom-rise', 'hover-zoom-smoothness', 'hover-zoom-gap-factor']);

        const effects = addGroup(motion, _('Animations'));
        addSegmentedRow(effects, s, 'click-effect', _('On click'), { none: _('None'), bounce: _('Bounce') });
        addSegmentedRow(effects, s, 'minimize-effect', _('Minimize windows'), { none: _('System default'), 'magic-lamp': _('Magic Lamp') });
        showWhen(slider(effects, 'window-effect-speed', _('Minimize duration'), 100, 1500, 25, fmt.ms),
            s, ['minimize-effect'], () => s.get_string('minimize-effect') === 'magic-lamp');

        const hide = addGroup(motion, _('Visibility'));
        addSegmentedRow(hide, s, 'hide-mode', _('Hide the dock'), {
            intelligent: _('When the active window overlaps'), none: _('Never'), always: _('Automatically'),
        }, true);
        const timing = addGroup(motion, _('Auto-hide timing'));
        showWhen(timing, s, ['hide-mode'], () => s.get_string('hide-mode') !== 'none');
        slider(timing, 'hide-delay', _('Hide delay'), 0, 1500, 25, fmt.ms);
        slider(timing, 'unhide-delay', _('Reveal delay'), 0, 1500, 25, fmt.ms);
        slider(timing, 'autohide-animation-speed', _('Slide duration'), 50, 1000, 25, fmt.ms);

        const blur = buildBlurPage(window, s);
        setupPageSwitcher(window, [dock, motion, blur]);
        window.connect('close-request', () => {
            style.disconnect(themeId);
            disconnectSettingSignals();
            return false;
        });
    }
}
