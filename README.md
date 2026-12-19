# SAM-Dock

**(S)tand (A)lone (M)ac-Dock** is a macOS-style dock for GNOME Shell. It runs as a standalone extension and leaves the GNOME top bar in place.

![SAM-Dock with a translucent background, running app indicators, a minimized window, Downloads and Trash](media/SAM-Dock.png)

SAM-Dock is based on [Dhruva](https://github.com/NarkAgni/dhruva) by NarkAgni. You can use it without installing Dhruva. It shares your GNOME favorites and keeps its own appearance and behavior settings.

## Features

| Feature | What you can customize |
| --- | --- |
| Dock layout | Place the dock on the bottom, left or right edge. Adjust icon size, spacing, padding, corner radius and distance from the edge. |
| Magnification | Set how large icons grow under the pointer, how high they rise and how smoothly nearby icons move. |
| Blur and glass | Dynamic blur includes open windows. Static blur follows your current wallpaper and updates when you change it. Adjust blur strength, tint, brightness, vibrancy and edge lighting. |
| Solid backgrounds | Turn blur off to choose a light, dark or custom background with adjustable opacity and borders. |
| Animations | Bounce icons on click and minimize windows with the Magic Lamp effect. |
| Windows and apps | Show minimized windows as separate thumbnails, display running apps and customize indicator dots and notification badges. |
| Dock items | Add the applications grid, Downloads and Trash. Use dividers to separate pinned apps, running apps and folders. |
| Auto-hide | Keep the dock visible, hide it automatically or hide it when the active window overlaps it. Tune the reveal delay and slide speed. |
| Multiple displays | Show the dock on all displays. |

## Build and install

With Git, GNOME Shell, GJS and the GLib tools installed, run the following commands.

```sh
git clone https://github.com/paullinux-gn/SAM-Dock.git
cd SAM-Dock
./build.sh
gnome-extensions install SAM-Dock.shell-extension.zip
```

The build script compiles the settings schema and runs the tests before packaging the extension.

Sign out and back in so GNOME discovers the extension. Disable other dock extensions, then enable SAM-Dock and open its preferences.

```sh
gnome-extensions enable mac-dock@paullinux-gn
gnome-extensions prefs mac-dock@paullinux-gn
```

The extension keeps its original ID, `mac-dock@paullinux-gn`, to preserve settings from earlier installations.

## Credits and license

SAM-Dock builds on the original Dhruva code by NarkAgni. It is distributed under the [GNU General Public License, version 3 or later](LICENSE).
