# Online Scanner - AI Agent Context

## Project Overview
**Plugin Name:** Online Scanner
**Type:** WordPress Plugin
**Architecture:** Modular, scalable, MVC-inspired
**Processing:** Browser-based (Client-side) with server-side fallback/support
**Security:** Strict nonces, sanitization, validation, early-exit checks
**Storage:** WordPress Uploads Directory (transient)
**Cleanup:** Auto-delete temporary files (Cron)

## Core Principals
1.  **Security First:** All AJAX requests must be nonce-verified. All inputs sanitized. Direct file access blocked.
2.  **No External Dependencies:** No paid APIs, no SaaS. Use local libraries (OpenCV.js, jsPDF, Imagick/GD).
3.  **Modern UX:** Responsive, drag-and-drop, real-time feedback.
4.  **Performance:** Minimize server load by doing heavy lifting (cropping, effects) in the browser where possible, or efficiently in PHP.

## Technical Stack
-   **Backend:** PHP 7.4+ (WordPress Standards)
-   **Frontend:** JavaScript (ES6+), CSS3 (Flexbox/Grid)
-   **Libraries:**
    -   `opencv.js` (for edge detection)
    -   `jspdf` (for client-side PDF generation)

## Folder Structure
```
online-scanner/
│
├── online-scanner.php       # Entry point
├── agents.md                # This file
│
├── includes/
│   ├── ajax-handlers.php    # Handles upload, process, delete actions
│   ├── image-processing.php # PHP-side Imagick/GD logic
│   ├── security.php         # Validation & permissions
│   ├── file-cleanup.php     # Cron tasks for cleanup
│   └── shortcode.php        # UI rendering
│
├── assets/
│   ├── css/
│   │   └── scanner-style.css
│   ├── js/
│   │   ├── scanner-script.js
│   │   ├── cropper.js
│   │   └── annotation.js
```

## Security & Compliance
-   **GDPR:** No permanent storage. Files deleted automatically.
-   **Validation:** `wp_handle_upload` with strict mime-type checks.
-   **Escaping:** All output escaped (`esc_html`, `esc_attr`).

## Development Phases
1.  **Skeleton:** Directory & Main File
2.  **Frontend:** UI & Upload Interface
3.  **Core Logic:** Image Processing & Cropping
4.  **Effects & Annotation:** Filters & Drawing
5.  **Export:** PDF/Image Generation
6.  **Cleanup & Polish:** Security audit & final UI tweaks
