#!/bin/sh
set -eu
cd "$(dirname "$0")"
glib-compile-schemas --strict schemas
gjs -m tests/run.js
gnome-extensions pack --force --extra-source=src --extra-source=icons --extra-source=LICENSE --schema=schemas/org.gnome.shell.extensions.mac-dock.gschema.xml .
mv -f mac-dock@paullinux-gn.shell-extension.zip SAM-Dock.shell-extension.zip
