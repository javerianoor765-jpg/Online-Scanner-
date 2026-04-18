/**
 * Online Scanner - Annotation Module
 * Handles drawing on the canvas
 */

const OSAnnotation = (function ($) {
    let canvas, ctx;
    let isDrawing = false;
    let tool = 'pen'; // pen, highlighter, eraser
    let color = '#ff0000';
    let width = 3;
    let history = [];

    function init(mainCanvas) {
        canvas = mainCanvas;
        ctx = canvas.getContext('2d');
        bindEvents();
    }

    function setTool(newTool) {
        tool = newTool;
        if (!tool) return;
        if (tool === 'highlighter') {
            width = 24;
            ctx.globalCompositeOperation = 'multiply';
            setColor(color);
        } else if (tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
            width = 30;
        } else if (tool === 'pen') {
            width = 3;
            ctx.globalCompositeOperation = 'source-over';
            setColor(color);
        }
    }

    function setColor(newColor) {
        // If Hex, store it.
        // If Highlighter, apply alpha.
        // If Pen, apply solid.

        let baseColor = newColor;

        // Strip alpha if provided in rgba just in case, or just assume hex input from picker
        if (baseColor.startsWith('rgba')) {
            // naive reset to hex or keep ? 
            // Let's assume input is usually Hex from the picker buttons
        }

        if (tool === 'highlighter') {
            // Semi-transparent so text shows through (multiply darkens underlying content = highlight effect)
            const rgba = hexToRgba(baseColor, 0.45);
            color = rgba;
        } else {
            color = baseColor;
        }
    }

    function hexToRgba(hex, alpha) {
        let c;
        if (/^#([A-Fa-f0-9]{3}){1,2}$/.test(hex)) {
            c = hex.substring(1).split('');
            if (c.length == 3) {
                c = [c[0], c[0], c[1], c[1], c[2], c[2]];
            }
            c = '0x' + c.join('');
            return 'rgba(' + [(c >> 16) & 255, (c >> 8) & 255, c & 255].join(',') + ',' + alpha + ')';
        }
        return hex; // Fallback
    }

    function bindEvents() {
        $(canvas).on('mousedown touchstart', function (e) {
            if (!tool) return;
            e.preventDefault();
            isDrawing = true;
            ctx.beginPath();
            const pos = getPos(e);
            ctx.moveTo(pos.x, pos.y);

            // Setup style
            ctx.strokeStyle = (tool === 'eraser') ? 'rgba(0,0,0,1)' : color;
            ctx.lineWidth = width;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            // Save state for undo (simple version)
            // history.push(canvas.toDataURL());
        });

        $(canvas).on('mousemove touchmove', function (e) {
            if (!isDrawing) return;
            e.preventDefault();
            const pos = getPos(e);
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
        });

        $(window).on('mouseup touchend', function () {
            isDrawing = false;
        });
    }

    function getPos(e) {
        const evt = e.originalEvent || e;
        const rect = canvas.getBoundingClientRect();

        // Scale Factor (Canvas Intrinsic vs Visual)
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        let clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
        let clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;

        return {
            x: (clientX - rect.left) * scaleX,
            y: (clientY - rect.top) * scaleY
        };
    }

    return {
        init: init,
        setTool: setTool,
        setColor: setColor
    };

})(jQuery);
