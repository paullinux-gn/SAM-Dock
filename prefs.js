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
import { ExtensionPreferences, gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import { buildBlurPage } from './src/prefs/BlurPage.js';
import { disconnectSettingSignals } from './src/prefs/SettingsSignals.js';
import {
    addColorRow, addComboRow, addGroup, addGroupReset, addSliderRow,
    addSwitchRow, addToggleExpander, fmt, showWhen,
} from './src/prefs/PrefsWidgets.js';

export default class SamDockPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const s = this.getSettings();
        const page = (title, icon_name) => {
            const p = new Adw.PreferencesPage({ title, icon_name });
            window.add(p);
            return p;
        };
        const slider = (parent, key, title, lower, upper, step = 1, format = fmt.px) =>
            addSliderRow(parent, s, key, title, '', { lower, upper, step }, format);
        const choice = (parent, key, title, options) =>
            addComboRow(parent, s, key, title, '', Object.entries(options).map(([value, name]) => ({ value, name })));

        const dock = page(_('Dock'), 'preferences-desktop-display-symbolic');
        const size = addGroup(dock, _('Size and position'));
        choice(size, 'dock-position', _('Screen edge'), { LEFT: _('Left'), BOTTOM: _('Bottom'), RIGHT: _('Right') });
        slider(size, 'icon-size', _('Icon size'), 16, 96);
        slider(size, 'icon-spacing', _('Icon spacing'), 0, 24);
        slider(size, 'dock-margin', _('Distance from edge'), 0, 48);
        slider(size, 'dock-padding', _('End padding'), 0, 36);
        slider(size, 'dock-height', _('Side padding'), 0, 30);
        slider(size, 'border-radius', _('Corner radius'), 0, 48);
        addSwitchRow(size, s, 'show-on-all-monitors', _('Show on all displays'));
        addGroupReset(size, s, ['dock-position', 'icon-size', 'icon-spacing', 'dock-margin',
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
        choice(running, 'indicator-color-mode', _('Dot color'), { dominant: _('Match icon'), custom: _('Custom') });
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
        choice(effects, 'click-effect', _('On click'), { bounce: _('Bounce'), none: _('None') });
        choice(effects, 'minimize-effect', _('Minimize windows'), { 'magic-lamp': _('Magic Lamp'), none: _('System default') });
        showWhen(slider(effects, 'window-effect-speed', _('Minimize duration'), 100, 1500, 25, fmt.ms),
            s, ['minimize-effect'], () => s.get_string('minimize-effect') === 'magic-lamp');

        const hide = addGroup(motion, _('Visibility'));
        choice(hide, 'hide-mode', _('Hide the dock'), {
            none: _('Never'), intelligent: _('When the active window overlaps'), always: _('Automatically'),
        });
        const timing = addGroup(motion, _('Auto-hide timing'));
        showWhen(timing, s, ['hide-mode'], () => s.get_string('hide-mode') !== 'none');
        slider(timing, 'hide-delay', _('Hide delay'), 0, 1500, 25, fmt.ms);
        slider(timing, 'unhide-delay', _('Reveal delay'), 0, 1500, 25, fmt.ms);
        slider(timing, 'autohide-animation-speed', _('Slide duration'), 50, 1000, 25, fmt.ms);

        buildBlurPage(window, s);
        window.connect('close-request', () => {
            disconnectSettingSignals();
            return false;
        });
    }
}
