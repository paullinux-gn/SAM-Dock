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


import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import { Settings } from '../../core/SettingsManager.js';
import { isActorAlive } from '../../core/Utils.js';
import { calculateScale, calculatePivot, calculateBackgroundBounds } from './DockGeometryCalculator.js';


const DEFAULT_BOX_SIZE = 10;
const BG_SETTLE_MS = 200;
function _settleBackgroundAfterReset(dockUI, x, y, width, height) {
    const bg = dockUI.bgActor;
    const syncBlur = () => {
        if (dockUI._syncBlurGeometry) dockUI._syncBlurGeometry();
    };

    bg.ease({
        x,
        y,
        width,
        height,
        duration: BG_SETTLE_MS,
        mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        onUpdate: syncBlur,
        onStopped: () => {
            if (isActorAlive(bg)) bg._isMagResetting = false;
            syncBlur();
        },
    });
    bg._isMagResetting = true;
}

export function updateLayout(dockUI) {
    if (!isActorAlive(dockUI.actor) || !isActorAlive(dockUI.boxActor) || !dockUI.actor.is_mapped()) return;

    if (dockUI._wasDragging && !dockUI.actor._isDragging) {
        dockUI._wasDragging = false;
        if (dockUI.actor._wasRealDrag) {
            dockUI.actor._wasRealDrag = false;
            dockUI.triggerPostDragSettle();
        }
    }
    if (dockUI.actor._isDragging) dockUI._wasDragging = true;

    const pos = dockUI.dockPosition;
    const isVertical = pos === 'LEFT' || pos === 'RIGHT';
    const monitorResult = dockUI.monitorManager.getCurrentMonitor();

    if (!monitorResult || !monitorResult.monitor) return;

    const actualMonitor = monitorResult.monitor;
    const hasPanel = monitorResult.index === Main.layoutManager.primaryIndex && Main.panel.visible;
    const topOffset = hasPanel ? Main.panel.height : 0;

    const activeMonWidth = actualMonitor.width;
    const activeMonHeight = actualMonitor.height;

    const monitor = {
        x: actualMonitor.x,
        y: actualMonitor.y + topOffset,
        width: activeMonWidth,
        height: Math.max(100, activeMonHeight - topOffset)
    };

    const boxPrefW = dockUI.boxActor.get_preferred_width(-1);
    const boxPrefH = dockUI.boxActor.get_preferred_height(-1);
    let boxW = boxPrefW[1] || DEFAULT_BOX_SIZE;
    let boxH = boxPrefH[1] || DEFAULT_BOX_SIZE;

    const sWidth = Settings.strokeWidth;
    const hoverZoom = Settings.hoverZoom;
    const iconSize = Settings.iconSize;
    const zoomFactor = hoverZoom ? (Settings.hoverZoomFactor || 1.8) : 1.0;

    const isNeverHide = Settings.hideMode === 'none';
    const edgeMargin = isNeverHide ? Math.max(0, Settings.dockMargin || 0) : 0;

    const baseActorW = boxW + (sWidth * 2);
    const baseActorH = boxH + (sWidth * 2);

    const actorW = isVertical ? (baseActorW + edgeMargin) : baseActorW;
    const actorH = isVertical ? baseActorH : (baseActorH + edgeMargin);

    dockUI.actor.set_size(actorW, actorH);

    const availableSpace = isVertical ? monitor.height : monitor.width;
    const baseContentSize = isVertical ? baseActorH : baseActorW;

    const scale = calculateScale(isVertical, baseContentSize, zoomFactor, iconSize, availableSpace);

    const pivot = calculatePivot(pos);
    const pivotX = pivot.pivotX;
    const pivotY = pivot.pivotY;

    dockUI.actor.set_pivot_point(pivotX, pivotY);
    dockUI.actor.set_scale(scale, scale);

    const bgBounds = calculateBackgroundBounds(
        pos, sWidth, boxW, boxH, baseActorW, baseActorH
    );
    let bgX = bgBounds.bgX;
    let bgY = bgBounds.bgY;
    let bgW = bgBounds.bgW;
    let bgH = bgBounds.bgH;

    if (isNeverHide && edgeMargin > 0) {
        if (pos === 'BOTTOM') {
            bgY = (actorH - bgH) - edgeMargin;
        } else if (pos === 'TOP') {
            bgY = edgeMargin;
        } else if (pos === 'LEFT') {
            bgX = edgeMargin;
        } else if (pos === 'RIGHT') {
            bgX = (actorW - bgW) - edgeMargin;
        }
    }

    dockUI.boxActor.set_position(bgX + (bgW - boxW) / 2, bgY + (bgH - boxH) / 2);
    dockUI.bgActor._baseX = bgX;
    dockUI.bgActor._baseY = bgY;
    dockUI.bgActor._baseW = bgW;
    dockUI.bgActor._baseH = bgH;

    if (dockUI.bgActor._isMagResetting) {
        _settleBackgroundAfterReset(dockUI, bgX, bgY, bgW, bgH);
    } else if (!dockUI.actor._isZoomActive) {
        dockUI.bgActor.remove_all_transitions();
        dockUI.bgActor.set_position(bgX, bgY);
        dockUI.bgActor.set_size(bgW, bgH);
    }

    if (dockUI._syncBlurGeometry) {
        dockUI._syncBlurGeometry();
    }

    if (dockUI.dockManager) {
        dockUI.dockManager.updatePosition();
    }

    if (dockUI.actor._fixedSlots && !dockUI.actor._isDragging && !dockUI.actor._isZoomActive) {
        dockUI.actor._fixedSlots = null;
    }

    dockUI.actor._cachedW = actorW;
    dockUI.actor._cachedH = actorH;
}