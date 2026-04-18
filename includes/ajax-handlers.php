<?php
if ( ! defined( 'ABSPATH' ) ) exit;

/**
 * AJAX Handlers
 */

// Upload File
add_action( 'wp_ajax_os_upload_file', 'os_handle_upload' );
add_action( 'wp_ajax_nopriv_os_upload_file', 'os_handle_upload' );

function os_handle_upload() {
    check_ajax_referer( 'os_secure_nonce', 'nonce' );

    if ( ! isset( $_FILES['file'] ) ) {
        wp_send_json_error( 'No file uploaded.' );
    }

    $file = $_FILES['file'];
    
    // Validate Type
    $allowed_types = [ 'image/jpeg', 'image/png', 'image/webp', 'application/pdf' ];
    if ( ! in_array( $file['type'], $allowed_types ) ) {
        wp_send_json_error( 'Invalid file type.' );
    }

    // Move to Temp Dir
    $ext = pathinfo( $file['name'], PATHINFO_EXTENSION );
    $filename = uniqid( 'scan_' ) . '.' . $ext;
    $filepath = OS_UPLOAD_DIR . '/' . $filename;

    if ( move_uploaded_file( $file['tmp_name'], $filepath ) ) {
        
        // If PDF, convert first page to image (simple fallback)
        // Ideally we handle PDF splitting in JS or a specialized PHP lib, 
        // for now we treat PDFs as files to be rendered by JS/PDF.js if needed,
        // OR we return the URL and let the frontend handle it.
        // The master prompt says "Browser based processing", so we send URL.
        
        wp_send_json_success( [
            'url' => OS_UPLOAD_URL . '/' . $filename,
            'filename' => $filename,
            'type' => $file['type']
        ] );
    } else {
        wp_send_json_error( 'Failed to save file.' );
    }
}

// Process Image (Rotate, Crop, Effect)
add_action( 'wp_ajax_os_process_image', 'os_handle_process' );
add_action( 'wp_ajax_nopriv_os_process_image', 'os_handle_process' );

function os_handle_process() {
    check_ajax_referer( 'os_secure_nonce', 'nonce' );

    $filename = sanitize_file_name( $_POST['filename'] );
    $filepath = OS_UPLOAD_DIR . '/' . $filename;

    if ( ! file_exists( $filepath ) ) {
        wp_send_json_error( 'File not found.' );
    }

    $action = sanitize_text_field( $_POST['process_action'] );
    $result = null;

    switch ( $action ) {
        case 'rotate':
            $degrees = (int) $_POST['degrees'];
            $result = OS_Image_Processor::rotate( $filepath, $degrees );
            break;
            
        case 'crop':
            $selection = $_POST['selection']; // {x,y,w,h}
            $result = OS_Image_Processor::crop( $filepath, $selection );
            break;
            
        case 'effect':
            $effect = sanitize_text_field( $_POST['effect'] );
            $result = OS_Image_Processor::apply_effect( $filepath, $effect );
            break;
    }

    if ( is_wp_error( $result ) ) {
        wp_send_json_error( $result->get_error_message() );
    } else {
        // Cache bust
        wp_send_json_success( [
            'url' => OS_UPLOAD_URL . '/' . $filename . '?t=' . time()
        ] );
    }
}
