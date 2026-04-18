/**
 * Online Scanner - Cropper Module
 * 4 draggable corners to adjust crop area
 */

const OSCropper = (function ($) {
    let canvas, onCropCallback;
    let cropCanvas, actionsEl;
    let corners = [];
    let dragIndex = -1;
    let isDragging = false;
    let active = false;
    const HANDLE_RADIUS = 12;

    function orderedCorners(pts) {
        const p = (pts || []).slice(0);
        if (p.length < 3) return p;

        let cx = 0, cy = 0;
        for (let i = 0; i < p.length; i++) { cx += p[i].x; cy += p[i].y; }
        cx /= p.length; cy /= p.length;

        p.sort(function (a, b) {
            return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx);
        });

        // Rotate so the first point is roughly the top-left (stable ordering)
        let best = 0;
        let bestScore = Infinity;
        for (let i = 0; i < p.length; i++) {
            const s = p[i].x + p[i].y;
            if (s < bestScore) { bestScore = s; best = i; }
        }
        return p.slice(best).concat(p.slice(0, best));
    }

    function init(mainCanvas, callback) {
        canvas = mainCanvas;
        onCropCallback = callback;
    }

    function start() {
        if (active) return;
        active = true;

        const wrapper = document.getElementById('os-canvas-wrapper') || canvas.parentElement;
        const canvasRect = canvas.getBoundingClientRect();
        const wrapperRect = wrapper.getBoundingClientRect();

        const displayW = Math.round(canvasRect.width);
        const displayH = Math.round(canvasRect.height);
        const top = canvasRect.top - wrapperRect.top;
        const left = canvasRect.left - wrapperRect.left;
        const m = Math.min(40, displayW * 0.08, displayH * 0.08);

        corners = [
            { x: m, y: m },
            { x: displayW - m, y: m },
            { x: displayW - m, y: displayH - m },
            { x: m, y: displayH - m }
        ];

        cropCanvas = $('<canvas></canvas>').attr({ width: displayW, height: displayH }).css({
            position: 'absolute', top: top, left: left, width: displayW + 'px', height: displayH + 'px',
            zIndex: 11, cursor: 'crosshair'
        });

        actionsEl = $(`
            <div class="os-crop-actions">
                <button class="os-btn os-btn-primary" id="os-crop-confirm" type="button">Apply Crop</button>
                <button class="os-btn os-btn-outline" id="os-crop-cancel" type="button">Cancel</button>
            </div>
        `).css({
            position: 'absolute', bottom: '24px', left: '50%', transform: 'translateX(-50%)',
            zIndex: 13, display: 'flex', gap: '10px'
        });

        $(wrapper).append(cropCanvas).append(actionsEl);

        draw();
        bindEvents();
    }

    function stop() {
        if (!active) return;
        active = false;
        $(document).off('.oscropper');
        cropCanvas && cropCanvas.remove();
        actionsEl && actionsEl.remove();
        corners = [];
    }

    function getPos(e, el) {
        const evt = e.originalEvent || e;
        const r = (el || cropCanvas[0]).getBoundingClientRect();
        const x = (evt.touches ? evt.touches[0].clientX : evt.clientX) - r.left;
        const y = (evt.touches ? evt.touches[0].clientY : evt.clientY) - r.top;
        return { x, y };
    }

    function hitTestCorner(pos) {
        for (let i = 0; i < corners.length; i++) {
            const c = corners[i];
            if (Math.hypot(pos.x - c.x, pos.y - c.y) < HANDLE_RADIUS) {
                return i;
            }
        }
        return -1;
    }

    function bindEvents() {
        const c = cropCanvas[0];

        $(c).on('mousedown.oscropper touchstart.oscropper', function (e) {
            e.preventDefault();
            const pos = getPos(e, c);
            dragIndex = hitTestCorner(pos);
            if (dragIndex >= 0) isDragging = true;
        });

        $(document).on('mousemove.oscropper touchmove.oscropper', function (e) {
            if (!isDragging || dragIndex < 0) return;
            e.preventDefault();
            const pos = getPos(e, c);
            corners[dragIndex].x = Math.max(0, Math.min(c.width, pos.x));
            corners[dragIndex].y = Math.max(0, Math.min(c.height, pos.y));
            draw();
        });

        $(document).on('mouseup.oscropper touchend.oscropper', function () {
            isDragging = false;
            dragIndex = -1;
        });

        actionsEl.find('#os-crop-confirm').on('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            const data = getSelectionAndCorners();
            if (data && data.w >= 5 && data.h >= 5 && onCropCallback) {
                onCropCallback(data);
            }
            stop();
        });

        actionsEl.find('#os-crop-cancel').on('click', function (e) {
            e.preventDefault();
            stop();
        });
    }

    function draw() {
        const cc = cropCanvas[0];
        const ctx = cc.getContext('2d');
        ctx.clearRect(0, 0, cc.width, cc.height);

        const pts = orderedCorners(corners);

        // Dark overlay outside selection, transparent hole in selection.
        // Use compositing (browser-safe) instead of relying on evenodd fill support.
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, 0, cc.width, cc.height);
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';

        ctx.strokeStyle = '#0066ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#0066ff';
        ctx.lineWidth = 2;
        corners.forEach(function (p) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });
    }

    function getSelectionAndCorners() {
        if (!cropCanvas || !cropCanvas[0]) return null;
        const canvasRect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / (canvasRect.width || 1);
        const scaleY = canvas.height / (canvasRect.height || 1);

        const pts = orderedCorners(corners);
        const imgCorners = pts.map(function (p) {
            return {
                x: p.x * scaleX,
                y: p.y * scaleY
            };
        });

        const xs = imgCorners.map(function (p) { return p.x; });
        const ys = imgCorners.map(function (p) { return p.y; });
        let minX = Math.min.apply(null, xs);
        let minY = Math.min.apply(null, ys);
        let maxX = Math.max.apply(null, xs);
        let maxY = Math.max.apply(null, ys);

        minX = Math.max(0, minX);
        minY = Math.max(0, minY);
        maxX = Math.min(canvas.width, maxX);
        maxY = Math.min(canvas.height, maxY);
        let w = Math.round(maxX - minX);
        let h = Math.round(maxY - minY);
        if (w < 5) w = 5;
        if (h < 5) h = 5;

        return {
            x: Math.round(minX),
            y: Math.round(minY),
            w: w,
            h: h,
            corners: imgCorners
        };
    }

    return {
        init: init,
        start: start,
        stop: stop,
        getSelection: getSelectionAndCorners,
        isActive: function () { return active; }
    };
})(jQuery);
