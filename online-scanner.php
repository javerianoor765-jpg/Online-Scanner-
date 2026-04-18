<?php
/**
 * Plugin Name: Online Scanner
 * Plugin URI: https://docimgscan.com/
 * Description: Professional browser-based document scanner. Secure, modular, and fast.
 * Version: 1.0.0
 * Author: Antigravity
 * Text Domain: online-scanner
 * Requires at least: 6.0
 * Requires PHP: 7.4
 */

if ( ! defined( 'WPINC' ) ) {
    die;
}

// Plugin Constants
define( 'OS_VERSION', '1.0.0' );
define( 'OS_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'OS_PLUGIN_URL', plugin_dir_url( __FILE__ ) );
define( 'OS_UPLOAD_DIR', wp_upload_dir()['basedir'] . '/online-scanner-temp' );
define( 'OS_UPLOAD_URL', wp_upload_dir()['baseurl'] . '/online-scanner-temp' );

/**
 * Initialize Plugin
 */
function os_init_plugin() {
    // Load Includes
    require_once OS_PLUGIN_DIR . 'includes/security.php';
    require_once OS_PLUGIN_DIR . 'includes/file-cleanup.php';
    require_once OS_PLUGIN_DIR . 'includes/image-processing.php';
    require_once OS_PLUGIN_DIR . 'includes/ajax-handlers.php';
    require_once OS_PLUGIN_DIR . 'includes/shortcode.php';
    
    // Schedule Cleanup
    if ( ! wp_next_scheduled( 'os_daily_cleanup_event' ) ) {
        wp_schedule_event( time(), 'hourly', 'os_daily_cleanup_event' );
    }
}
add_action( 'plugins_loaded', 'os_init_plugin' );

/**
 * Activation Hook
 */
function os_activate_plugin() {
    // Create temp directory
    if ( ! file_exists( OS_UPLOAD_DIR ) ) {
        wp_mkdir_p( OS_UPLOAD_DIR );
    }
    
    // Secure temp directory
    $htaccess = OS_UPLOAD_DIR . '/.htaccess';
    if ( ! file_exists( $htaccess ) ) {
        file_put_contents( $htaccess, "deny from all\n<FilesMatch '\.(jpg|jpeg|png|webp|pdf)$'>\norder deny,allow\nallow from all\n</FilesMatch>" );
    }

    // Pass activation to cleanup handler if needed
    do_action( 'os_activate' );
}
register_activation_hook( __FILE__, 'os_activate_plugin' );

/**
 * Deactivation Hook
 */
function os_deactivate_plugin() {
    wp_clear_scheduled_hook( 'os_daily_cleanup_event' );
}
register_deactivation_hook( __FILE__, 'os_deactivate_plugin' );

/**
 * Enqueue Scripts & Styles
 */
function os_enqueue_assets() {
    // Only enqueue on pages with the shortcode
    global $post;
    if ( is_a( $post, 'WP_Post' ) && has_shortcode( $post->post_content, 'skills_image_converter' ) ) {
        
        // CSS
        wp_enqueue_style( 'os-style', OS_PLUGIN_URL . 'assets/css/scanner-style.css', [], OS_VERSION );

        // JS Dependencies
        wp_enqueue_script( 'jquery' );
        wp_enqueue_script( 'os-opencv', 'https://docs.opencv.org/4.5.2/opencv.js', [], '4.5.2', true );
        wp_enqueue_script( 'os-jspdf', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', [], '2.5.1', true );

        // Custom JS
        wp_enqueue_script( 'os-cropper', OS_PLUGIN_URL . 'assets/js/cropper.js', ['jquery'], OS_VERSION, true );
        wp_enqueue_script( 'os-annotation', OS_PLUGIN_URL . 'assets/js/annotation.js', ['jquery'], OS_VERSION, true );
        wp_enqueue_script( 'os-script', OS_PLUGIN_URL . 'assets/js/scanner-script.js', ['jquery', 'os-cropper', 'os-annotation'], OS_VERSION, true );

        // Localization
        wp_localize_script( 'os-script', 'os_ajax_obj', [
            'ajax_url' => admin_url( 'admin-ajax.php' ),
            'nonce'    => wp_create_nonce( 'os_secure_nonce' ),
            'strings'  => [
                'error_upload' => __( 'Upload failed', 'online-scanner' ),
                'processing'   => __( 'Processing...', 'online-scanner' )
            ]
        ]);
    }
}
add_action( 'wp_enqueue_scripts', 'os_enqueue_assets' );
