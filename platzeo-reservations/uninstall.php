<?php
/**
 * Uninstall routine for platzeo Reservations.
 *
 * Fired when the plugin is deleted via the WordPress admin.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

// End the connection on the platform too (best effort, five seconds): a
// deleted plugin must not leave a living grant behind in "Verbundene
// Anwendungen" of the restaurant. An API key cannot be ended from here; it
// is deleted in the platzeo dashboard.
// WordPress does not load the plugin for this file, so load it here.
if ( ! function_exists( 'platzeo_auth' ) ) {
	require_once __DIR__ . '/platzeo-reservations.php';
}
if ( function_exists( 'platzeo_auth' ) ) {
	platzeo_auth()->disconnect();
}

// Delete plugin options.
delete_option( 'platzeo_settings' );
delete_option( 'platzeo_auth' );
delete_option( 'platzeo_version' );
delete_option( 'platzeo_refresh_lock' );
delete_option( 'platzeo_connection_ended' );
delete_option( 'platzeo_restaurant_moved' );
// Optional platform URL for staging setups (never written by the plugin itself).
delete_option( 'platzeo_api_base' );

// Flush all platzeo transients from the database.
global $wpdb;

$prefix  = '_transient_platzeo_';
$results = $wpdb->get_col(
	$wpdb->prepare(
		"SELECT option_name FROM {$wpdb->options} WHERE option_name LIKE %s",
		$wpdb->esc_like( $prefix ) . '%'
	)
);

foreach ( $results as $option_name ) {
	$transient_key = substr( $option_name, strlen( '_transient_' ) );
	delete_transient( $transient_key );
}
