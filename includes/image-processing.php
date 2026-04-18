<?php
if ( ! defined( 'ABSPATH' ) ) exit;

/**
 * Image Processing Class
 * Handles server-side manipulations using WP_Image_Editor
 */
class OS_Image_Processor {

    /**
     * Rotate Image
     */
    public static function rotate( $filepath, $degrees ) {
        $editor = wp_get_image_editor( $filepath );
        if ( is_wp_error( $editor ) ) return $editor;

        $result = $editor->rotate( (float) $degrees );
        if ( is_wp_error( $result ) ) return $result;

        return $editor->save( $filepath );
    }

    /**
     * Crop Image
     * @param array $selection {x, y, w, h}
     */
    public static function crop( $filepath, $selection ) {
        $editor = wp_get_image_editor( $filepath );
        if ( is_wp_error( $editor ) ) return $editor;

        $result = $editor->crop( 
            $selection['x'], 
            $selection['y'], 
            $selection['w'], 
            $selection['h'] 
        );
        if ( is_wp_error( $result ) ) return $result;

        return $editor->save( $filepath );
    }

    /**
     * Adjust Brightness/Contrast
     * Note: WP_Image_Editor doesn't support this natively safely across all drivers.
     * We will use a simple filter if Imagick is available, or fallback.
     */
    public static function adjust( $filepath, $brightness, $contrast ) {
        if ( ! extension_loaded( 'imagick' ) ) {
            return new WP_Error( 'no_imagick', 'Image filters require Imagick extension.' );
        }

        try {
            $image = new Imagick( $filepath );
            
            // Contrast: -100 to 100
            if ( $contrast != 0 ) {
                $image->brightnessContrastImage( 0, $contrast );
            }
            
            // Brightness: -100 to 100
            if ( $brightness != 0 ) {
                $image->brightnessContrastImage( $brightness, 0 );
            }

            $image->writeImage( $filepath );
            $image->clear();
            $image->destroy();
            
            return [ 'path' => $filepath, 'file' => basename( $filepath ) ];

        } catch ( Exception $e ) {
            return new WP_Error( 'imagick_error', $e->getMessage() );
        }
    }

    /**
     * Apply Filter Effect
     */
    public static function apply_effect( $filepath, $effect ) {
        $editor = wp_get_image_editor( $filepath );
        if ( is_wp_error( $editor ) ) return $editor;

        // Basic WP Editor effects
        if ( $effect === 'bw' ) {
            if ( method_exists( $editor, 'make_image' ) ) {
                // GD specific
                // grayscale logic not standard in WP_Image_Editor Interface
                // We rely on front-end for preview, backend for save if needed.
                // For 'BW', let's try a safe approach or specific driver hook.
            }
        }

        // For advanced effects, we stick to Imagick if possible
        if ( extension_loaded( 'imagick' ) ) {
            try {
                $image = new Imagick( $filepath );
                switch ( $effect ) {
                    case 'bw': // One-bit black and white
                        // Simple threshold logic for "Xerox" look
                        $image->setImageType( Imagick::IMGTYPE_GRAYSCALE );
                        $image->contrastImage( 50 ); // Max contrast
                        $image->posterizeImage( 2, false );
                        break;
                    case 'grayscale': // High quality grayscale
                        $image->setImageType( Imagick::IMGTYPE_GRAYSCALE );
                        break;
                    case 'contrast': // Enhanced Contrast
                        $image->brightnessContrastImage( 0, 30 ); // +30 contrast
                        $image->sharpenImage( 0, 1 );
                        break;
                    case 'enhance': // Vivid Color
                        $image->modulateImage( 100, 130, 100 ); // +30% saturation
                        $image->brightnessContrastImage( 5, 10 ); // Slight pop
                        break;
                    case 'magic': // Auto-level / Enhance
                        $image->normalizeImage();
                        $image->contrastImage( 1 );
                        $image->sharpenImage( 0, 1 );
                        break;
                    case 'high-contrast':
                        $image->brightnessContrastImage( 0, 40 );
                        break;
                }
                $image->writeImage( $filepath );
                return [ 'path' => $filepath, 'file' => basename( $filepath ) ];
            } catch ( Exception $e ) {
                return new WP_Error( 'imagick_error', $e->getMessage() );
            }
        }

        return $editor->save( $filepath ); // Return original if no effect applied
    }
}
