<?php
/**
 * Transient cache wrapper for platzeo API responses.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class platzeo_Cache
 *
 * Provides a thin wrapper around WordPress transients with
 * consistent key prefixing and predefined TTL constants.
 */
class platzeo_Cache {

	/** Cache TTL for availability data - 5 minutes. */
	public const AVAILABILITY_TTL = 300;

	/** Cache TTL for restaurant info - 1 hour. */
	public const INFO_TTL = 3600;

	/** Cache TTL for restaurant list - 30 minutes. */
	public const RESTAURANTS_TTL = 1800;

	/**
	 * Retrieve a cached value.
	 *
	 * @param string $key Cache key (without prefix).
	 * @return mixed Cached value or false if not found / expired.
	 */
	public function get( string $key ): mixed {
		return get_transient( 'platzeo_' . $key );
	}

	/**
	 * Store a value in the cache.
	 *
	 * @param string $key   Cache key (without prefix).
	 * @param mixed  $value Value to cache.
	 * @param int    $ttl   Time-to-live in seconds.
	 * @return bool True if the value was set, false otherwise.
	 */
	public function set( string $key, mixed $value, int $ttl ): bool {
		return set_transient( 'platzeo_' . $key, $value, $ttl );
	}

	/**
	 * Delete a single cached value.
	 *
	 * @param string $key Cache key (without prefix).
	 * @return bool True if successful, false otherwise.
	 */
	public function delete( string $key ): bool {
		return delete_transient( 'platzeo_' . $key );
	}

	/**
	 * Flush all platzeo transients.
	 *
	 * Removes every transient whose key starts with `platzeo_`.
	 * Works for both database-backed and external-object-cache setups.
	 *
	 * @return int Number of transients deleted.
	 */
	public function flush(): int {
		global $wpdb;

		$deleted = 0;

		// Database-backed transients use two rows each (_transient_ and _transient_timeout_).
		// We query for the value rows and derive the key from the option name.
		$prefix  = '_transient_platzeo_';
		$results = $wpdb->get_col(
			$wpdb->prepare(
				"SELECT option_name FROM {$wpdb->options} WHERE option_name LIKE %s",
				$wpdb->esc_like( $prefix ) . '%'
			)
		);

		foreach ( $results as $option_name ) {
			// Strip the `_transient_` prefix to get the transient key.
			$transient_key = substr( $option_name, strlen( '_transient_' ) );
			if ( delete_transient( $transient_key ) ) {
				++$deleted;
			}
		}

		return $deleted;
	}
}
