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


import GLib from 'gi://GLib';


const UUID = 'mac-dock@paullinux-gn';

export function userDataDir(name) {
    return GLib.build_filenamev([GLib.get_user_data_dir(), UUID, name]);
}

export function userCacheDir(name = '') {
    return GLib.build_filenamev([GLib.get_user_cache_dir(), UUID, name]);
}
