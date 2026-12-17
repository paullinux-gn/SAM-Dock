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


const SCREEN_EDGE_SAFETY_MARGIN = 16;
const VERTICAL_CORRIDOR_MARGIN = 56;

export function calculateScale(isVertical, baseContentSize, maxZoomFactor, iconSize, availableSpace) {
    const edgeMargin = isVertical ? VERTICAL_CORRIDOR_MARGIN : SCREEN_EDGE_SAFETY_MARGIN;
    const usableSpace = Math.max(100, availableSpace - (edgeMargin * 2));

    const actualMax = 1.0 + (maxZoomFactor - 1.0) * 2.0;
    const dynamicZoomPush = actualMax > 1.0 ? Math.round(iconSize * (actualMax - 1.0) * 1.6) : 0;

    const totalProjectedSize = baseContentSize + dynamicZoomPush;

    if (totalProjectedSize <= usableSpace) {
        return 1.0;
    }

    const requiredScale = usableSpace / totalProjectedSize;
    return Math.max(0.20, Math.min(1.0, requiredScale));
}

export function calculatePivot(pos) {
    let pivotX = 0.5;
    let pivotY = 0.5;

    if (pos === 'LEFT') pivotX = 0.0;
    else if (pos === 'RIGHT') pivotX = 1.0;
    else if (pos === 'TOP') pivotY = 0.0;
    else if (pos === 'BOTTOM') pivotY = 1.0;

    return { pivotX, pivotY };
}

export function calculateBackgroundBounds(pos, sWidth, boxW, boxH, actorW, actorH) {
    let bgX = 0;
    let bgY = 0;
    let bgW = 0;
    let bgH = 0;

    bgW = boxW + (sWidth * 2);
    bgH = boxH + (sWidth * 2);
    bgX = (actorW - bgW) / 2;
    bgY = (actorH - bgH) / 2;

    if (pos === 'BOTTOM') bgY = actorH - bgH;
    else if (pos === 'TOP') bgY = 0;
    else if (pos === 'LEFT') bgX = 0;
    else if (pos === 'RIGHT') bgX = actorW - bgW;

    return { bgX, bgY, bgW, bgH };
}