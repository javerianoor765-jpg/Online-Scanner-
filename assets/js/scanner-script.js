/**
 * Online Scanner - Main Controller
 * Orchestrates Uploads, UI, and Tools
 */

(function ($) {

    function pointInPoly(px, py, poly) {
        let inside = false;
        const n = poly.length;
        for (let i = 0, j = n - 1; i < n; j = i++) {
            const xi = poly[i].x, yi = poly[i].y;
            const xj = poly[j].x, yj = poly[j].y;
            if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) {
                inside = !inside;
            }
        }
        return inside;
    }

    const App = {
        state: {
            pages: [],
            currentPageIndex: 0,
            zoom: 1,
            rotation: 0
        },

        init: function () {
            this.cacheDOM();
            this.bindEvents();
            this.initTools();
            console.log('Online Scanner Initialized');
        },

        cacheDOM: function () {
            this.$app = $('#os-app');
            this.$uploadArea = $('#os-upload-area');
            this.$workspace = $('#os-workspace');
            this.$fileInput = $('#os-file-upload');
            this.$canvas = $('#os-main-canvas');
            this.$thumbnails = $('#os-thumbnails');
            this.canvas = this.$canvas[0];
            this.ctx = this.canvas.getContext('2d');
        },

        bindEvents: function () {
            this.$fileInput.on('change', this.handleFileSelect.bind(this));

            $('#os-add-page').on('click', () => this.$fileInput.click());

            // Drag & Drop
            const dz = this.$uploadArea.find('.os-dropzone');
            dz.on('dragover', (e) => { e.preventDefault(); dz.addClass('drag-over'); });
            dz.on('dragleave', () => dz.removeClass('drag-over'));
            dz.on('drop', (e) => {
                e.preventDefault();
                dz.removeClass('drag-over');
                this.handleFiles(e.originalEvent.dataTransfer.files);
            });

            // Tools
            $('.os-tool-btn').on('click', this.handleToolClick.bind(this));

            // Export
            $('#os-download-pdf').on('click', this.exportPDF.bind(this));
            $('#os-download-jpg').on('click', () => this.exportImage('jpeg'));

            // Color Palette
            $('.os-color-btn').not(':has(input)').on('click', this.handleColorClick.bind(this));
            $('#os-custom-color-input').on('input change', this.handleCustomColor.bind(this));
        },

        initTools: function () {
            const self = this;
            OSCropper.init(this.canvas, function (data) {
                self.processImage('crop', { selection: data });
            });
            OSAnnotation.init(this.canvas);
        },

        // --- File Handling ---

        handleFileSelect: function (e) {
            this.handleFiles(e.target.files);
        },

        handleFiles: function (files) {
            if (!files.length) return;

            // Hide upload, show workspace
            this.$uploadArea.hide();
            this.$workspace.fadeIn();

            Array.from(files).forEach(file => {
                this.uploadFile(file);
            });
        },

        uploadFile: function (file) {
            const formData = new FormData();
            formData.append('action', 'os_upload_file');
            formData.append('nonce', os_ajax_obj.nonce);
            formData.append('file', file);

            $.ajax({
                url: os_ajax_obj.ajax_url,
                type: 'POST',
                data: formData,
                processData: false,
                contentType: false,
                success: (res) => {
                    if (res.success) {
                        this.addPage(res.data);
                    } else {
                        alert(res.data);
                    }
                }
            });
        },

        addPage: function (data) {
            data.originalUrl = data.url;
            this.state.pages.push(data);
            this.renderThumbnails();

            // Select if first
            if (this.state.pages.length === 1) {
                this.selectPage(0);
            }
        },

        selectPage: function (index) {
            this.state.currentPageIndex = index;
            const page = this.state.pages[index];

            // Active State
            this.$thumbnails.find('.os-thumb-item').removeClass('active');
            this.$thumbnails.find(`[data-index="${index}"]`).addClass('active');

            // Load to Canvas
            const img = new Image();
            img.onload = () => {
                this.canvas.width = img.width;
                this.canvas.height = img.height;
                this.ctx.drawImage(img, 0, 0);
                this.state.currentImage = img;
                this.state.zoom = 1;
                this.$canvas.css('transform', 'scale(1)');
            };
            img.src = page.url;

            // Update Info
            $('#os-filename').text(page.filename);
        },

        renderThumbnails: function () {
            this.$thumbnails.empty();
            this.state.pages.forEach((page, idx) => {
                const $t = $(`
                    <div class="os-thumb-item" data-index="${idx}">
                        <img src="${page.url}">
                    </div>
                `);
                $t.on('click', () => this.selectPage(idx));
                this.$thumbnails.append($t);
            });
            $('#os-page-count').text(`(${this.state.pages.length})`);
        },

        // --- Tools ---

        handleToolClick: function (e) {
            const btn = $(e.currentTarget);
            const tool = btn.data('tool');

            const persistentTools = ['crop', 'pen', 'highlighter', 'eraser'];
            if (persistentTools.indexOf(tool) >= 0) {
                $('.os-tool-btn').removeClass('active');
                btn.addClass('active');
            } else {
                $('.os-tool-btn').removeClass('active');
            }

            if (tool !== 'crop') OSCropper.stop();
            OSAnnotation.setTool(null);

            switch (tool) {
                case 'crop':
                    OSCropper.start();
                    break;
                case 'rotate-left':
                    this.processImage('rotate', { degrees: -90 });
                    break;
                case 'rotate-right':
                    this.processImage('rotate', { degrees: 90 });
                    break;
                case 'magic':
                    this.processImage('effect', { effect: 'magic' });
                    break;
                case 'grayscale':
                    this.processImage('effect', { effect: 'grayscale' });
                    break;
                case 'contrast':
                    this.processImage('effect', { effect: 'contrast' });
                    break;
                case 'enhance':
                    this.processImage('effect', { effect: 'enhance' });
                    break;
                case 'bw':
                    this.processImage('effect', { effect: 'bw' });
                    break;
                case 'original':
                    this.processImage('effect', { effect: 'original' });
                    break;
                case 'zoom-in':
                    this.zoom(1.25);
                    break;
                case 'zoom-out':
                    this.zoom(0.8);
                    break;
                case 'pen':
                case 'highlighter':
                case 'eraser':
                    OSAnnotation.setTool(tool);

                    // Show/Hide Palette
                    if (tool === 'pen' || tool === 'highlighter') {
                        $('#os-color-palette').css('display', 'flex');
                        // Reset active color visual if needed
                        this.updateColorState(tool);
                    } else {
                        $('#os-color-palette').hide();
                    }
                    break;
            }
        },

        updateColorState: function (tool) {
            // Logic to visually update palette if needed
            // For now, we rely on the button clicks
            // Get current active color from palette
            const activeBtn = $('.os-color-btn.active');
            let color = activeBtn.data('color') || '#ff0000';

            // If custom input has value
            const customVal = $('#os-custom-color-input').val();
            if (activeBtn.find('input').length > 0) {
                color = customVal;
            }

            OSAnnotation.setColor(color);
        },

        handleColorClick: function (e) {
            e.preventDefault();
            e.stopPropagation();
            const btn = $(e.currentTarget);
            const color = btn.data('color') || '#ff0000';
            $('.os-color-btn').removeClass('active');
            btn.addClass('active');
            OSAnnotation.setColor(color);
        },

        handleCustomColor: function (e) {
            e.preventDefault();
            e.stopPropagation();
            const color = e.target.value;
            $('.os-color-btn').removeClass('active');
            $(e.target).closest('.os-color-btn').addClass('active');
            OSAnnotation.setColor(color);
        },

        autoDetect: function () {
            // Simplified OpenCV Edge Detection Trigger
            if (typeof cv !== 'undefined') {
                try {
                    // Logic would go here to find contours on this.state.currentImage
                    // and pass to OSCropper.start(corners)
                    console.log('Running Auto-Detect...');
                    // Placeholder: Just start manual crop
                } catch (e) { console.error(e); }
            }
        },

        showToast: function (msg) {
            let $t = $('#os-toast');
            if (!$t.length) {
                $t = $('<div id="os-toast" class="os-toast"></div>').appendTo('body');
            }
            $t.text(msg).addClass('show');
            clearTimeout(this._toastTimer);
            this._toastTimer = setTimeout(() => $t.removeClass('show'), 2500);
        },

        processImage: function (action, params) {
            const self = this;
            const page = this.state.pages[this.state.currentPageIndex];
            if (!page) return;

            $('#os-loading-overlay').removeClass('os-hidden');

            const done = function (success, msg) {
                $('#os-loading-overlay').addClass('os-hidden');
                if (success) {
                    if (action === 'crop') {
                        // Keep the freshly cropped canvas visible, then refresh thumbs.
                        self.renderThumbnails();
                        self.$thumbnails.find('.os-thumb-item').removeClass('active');
                        self.$thumbnails.find('[data-index="' + self.state.currentPageIndex + '"]').addClass('active');
                    } else {
                        self.selectPage(self.state.currentPageIndex);
                        self.renderThumbnails();
                    }
                    if (msg) self.showToast(msg);
                } else if (msg) {
                    alert(msg);
                }
            };

            // Client-side processing (works in standalone + WordPress, no Imagick needed)
            try {
                let ok = false;
                switch (action) {
                    case 'crop':
                        ok = this.applyCrop(params.selection);
                        if (ok) done(true, 'Crop applied');
                        else done(false, 'Crop failed');
                        break;
                    case 'rotate':
                        ok = this.applyRotate(params.degrees);
                        if (ok) done(true, 'Rotated');
                        else done(false);
                        break;
                    case 'effect':
                        ok = this.applyEffect(params.effect);
                        if (ok) done(true, params.effect === 'original' ? 'Restored to original' : params.effect + ' applied');
                        else done(false);
                        break;
                    default:
                        done(false);
                }
                if (ok === false && action !== 'crop' && action !== 'rotate' && action !== 'effect') {
                    done(false);
                }
            } catch (err) {
                console.error(err);
                done(false, err.message || 'Processing failed');
            }
        },

        applyCrop: function (data) {
            if (!data || data.w <= 0 || data.h <= 0) return false;
            const c = this.canvas;
            const ctx = this.ctx;
            const corners = Array.isArray(data.corners) ? data.corners : null;
            let applied = false;
            // Perspective crop from 4 corners (document-scan style).
            if (corners && corners.length === 4 && typeof cv !== 'undefined') {
                try {
                    const p0 = corners[0], p1 = corners[1], p2 = corners[2], p3 = corners[3];
                    const dist = function (a, b) {
                        const dx = (a.x || 0) - (b.x || 0);
                        const dy = (a.y || 0) - (b.y || 0);
                        return Math.sqrt(dx * dx + dy * dy);
                    };

                    const topW = dist(p0, p1);
                    const bottomW = dist(p3, p2);
                    const leftH = dist(p0, p3);
                    const rightH = dist(p1, p2);
                    const outW = Math.max(1, Math.round(Math.max(topW, bottomW)));
                    const outH = Math.max(1, Math.round(Math.max(leftH, rightH)));

                    const srcMat = cv.imread(c);
                    const srcTri = cv.matFromArray(4, 1, cv.CV_32FC2, [
                        p0.x, p0.y,
                        p1.x, p1.y,
                        p2.x, p2.y,
                        p3.x, p3.y
                    ]);
                    const dstTri = cv.matFromArray(4, 1, cv.CV_32FC2, [
                        0, 0,
                        outW - 1, 0,
                        outW - 1, outH - 1,
                        0, outH - 1
                    ]);
                    const M = cv.getPerspectiveTransform(srcTri, dstTri);
                    const dstMat = new cv.Mat();
                    const dsize = new cv.Size(outW, outH);
                    cv.warpPerspective(srcMat, dstMat, M, dsize, cv.INTER_LINEAR, cv.BORDER_REPLICATE, new cv.Scalar());

                    c.width = outW;
                    c.height = outH;
                    cv.imshow(c, dstMat);
                    applied = true;

                    srcMat.delete();
                    srcTri.delete();
                    dstTri.delete();
                    M.delete();
                    dstMat.delete();
                } catch (e) {
                    console.error('Perspective crop failed, falling back to rectangular crop.', e);
                }
            }

            // Fallback/simple crop (or if OpenCV is unavailable).
            if (!applied) {
                const x = Math.max(0, Math.min(c.width - 1, Math.round(data.x)));
                const y = Math.max(0, Math.min(c.height - 1, Math.round(data.y)));
                const w = Math.max(1, Math.min(c.width - x, Math.round(data.w)));
                const h = Math.max(1, Math.min(c.height - y, Math.round(data.h)));
                const src = document.createElement('canvas');
                src.width = c.width;
                src.height = c.height;
                src.getContext('2d').drawImage(c, 0, 0);
                c.width = w;
                c.height = h;
                ctx.drawImage(src, x, y, w, h, 0, 0, w, h);
            }
            const page = this.state.pages[this.state.currentPageIndex];
            page.url = c.toDataURL('image/jpeg', 0.92);
            return true;
        },

        applyRotate: function (degrees) {
            const c = this.canvas;
            const ctx = this.ctx;
            const w = c.width;
            const h = c.height;
            const tmp = document.createElement('canvas');
            tmp.width = w;
            tmp.height = h;
            tmp.getContext('2d').drawImage(c, 0, 0);
            const rad = (degrees * Math.PI) / 180;
            const cos = Math.abs(Math.cos(rad));
            const sin = Math.abs(Math.sin(rad));
            const nw = Math.round(w * cos + h * sin);
            const nh = Math.round(w * sin + h * cos);
            c.width = nw;
            c.height = nh;
            ctx.save();
            ctx.translate(nw / 2, nh / 2);
            ctx.rotate(rad);
            ctx.translate(-w / 2, -h / 2);
            ctx.drawImage(tmp, 0, 0);
            ctx.restore();
            const page = this.state.pages[this.state.currentPageIndex];
            page.url = c.toDataURL('image/jpeg', 0.92);
            return true;
        },

        applyEffect: function (effect) {
            const c = this.canvas;
            const ctx = this.ctx;
            const page = this.state.pages[this.state.currentPageIndex];
            if (!page) return false;

            if (effect === 'original') {
                const self = this;
                const orig = page.originalUrl || page.url;
                const img = new Image();
                img.onload = function () {
                    c.width = img.width;
                    c.height = img.height;
                    ctx.drawImage(img, 0, 0);
                    page.url = c.toDataURL('image/jpeg', 0.92);
                    self.selectPage(self.state.currentPageIndex);
                    self.renderThumbnails();
                    self.showToast('Restored to original');
                    $('#os-loading-overlay').addClass('os-hidden');
                };
                img.src = orig;
                return true;
            }

            const w = c.width;
            const h = c.height;
            let id;
            try {
                id = ctx.getImageData(0, 0, w, h);
            } catch (e) {
                console.error('Canvas tainted - cannot apply effect. Image may be from different origin.', e);
                return false;
            }
            const d = id.data;

            for (let i = 0; i < d.length; i += 4) {
                const r = d[i];
                const g = d[i + 1];
                const b = d[i + 2];

                if (effect === 'grayscale') {
                    const gs = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
                    d[i] = d[i + 1] = d[i + 2] = gs;
                } else if (effect === 'bw') {
                    const gs = 0.299 * r + 0.587 * g + 0.114 * b;
                    const v = gs > 128 ? 255 : 0;
                    d[i] = d[i + 1] = d[i + 2] = v;
                } else if (effect === 'contrast') {
                    const f = 1.3;
                    const o = 128 * (1 - f);
                    d[i] = Math.max(0, Math.min(255, r * f + o));
                    d[i + 1] = Math.max(0, Math.min(255, g * f + o));
                    d[i + 2] = Math.max(0, Math.min(255, b * f + o));
                } else if (effect === 'enhance') {
                    const sat = 1.3;
                    const gs = 0.299 * r + 0.587 * g + 0.114 * b;
                    d[i] = Math.max(0, Math.min(255, gs + (r - gs) * sat));
                    d[i + 1] = Math.max(0, Math.min(255, gs + (g - gs) * sat));
                    d[i + 2] = Math.max(0, Math.min(255, gs + (b - gs) * sat));
                } else if (effect === 'magic') {
                    const f = 1.2;
                    const o = 40;
                    d[i] = Math.max(0, Math.min(255, (r - 128) * f + 128 + o));
                    d[i + 1] = Math.max(0, Math.min(255, (g - 128) * f + 128 + o));
                    d[i + 2] = Math.max(0, Math.min(255, (b - 128) * f + 128 + o));
                }
            }

            ctx.putImageData(id, 0, 0);
            page.url = c.toDataURL('image/jpeg', 0.92);
            return true;
        },

        zoom: function (factor) {
            this.state.zoom = Math.max(0.5, Math.min(3, (this.state.zoom || 1) * factor));
            this.$canvas.css('transform', 'scale(' + this.state.zoom + ')');
        },

        // --- Export ---

        exportPDF: function () {
            const { jsPDF } = window.jspdf;

            // Get selected format
            const orientation = $('#os-pdf-format').val() || 'p'; // 'p' or 'l'
            const doc = new jsPDF({
                orientation: orientation,
                unit: 'mm',
                format: 'a4'
            });

            const pageWidth = orientation === 'p' ? 210 : 297;
            const pageHeight = orientation === 'p' ? 297 : 210;
            const margin = 10;
            const maxImgWidth = pageWidth - (margin * 2);
            const maxImgHeight = pageHeight - (margin * 2);

            this.state.pages.forEach((page, i) => {
                if (i > 0) doc.addPage();

                // Get Image Dimensions to fit
                const imgProps = doc.getImageProperties(page.url);
                const ratio = imgProps.width / imgProps.height;

                let w = maxImgWidth;
                let h = w / ratio;

                // Scale down if height is too big
                if (h > maxImgHeight) {
                    h = maxImgHeight;
                    w = h * ratio;
                }

                // Center
                const x = (pageWidth - w) / 2;
                const y = (pageHeight - h) / 2;

                doc.addImage(page.url, 'JPEG', x, y, w, h);
            });

            doc.save(`scanned-doc-${orientation}.pdf`);
        },

        exportImage: function (format) {
            const link = document.createElement('a');
            link.download = `scan.${format}`;
            link.href = this.canvas.toDataURL(`image/${format}`);
            link.click();
        }
    };

    $(document).ready(() => App.init());

})(jQuery);
