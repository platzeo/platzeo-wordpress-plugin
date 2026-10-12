<?php
/**
 * HTTP API client for the platzeo platform.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class platzeo_Api
 */
class platzeo_Api {

	/**
	 * Authentication handler.
	 */
	private platzeo_Auth $auth;

	/**
	 * Cache wrapper.
	 */
	private platzeo_Cache $cache;

	/**
	 * Constructor.
	 *
	 * @param platzeo_Auth $auth Authentication handler.
	 */
	public function __construct( platzeo_Auth $auth ) {
		$this->auth  = $auth;
		$this->cache = new platzeo_Cache();
	}

	/* ------------------------------------------------------------------
	 * Generic request helper
	 * ----------------------------------------------------------------*/

	/**
	 * Send an authenticated request to the platzeo API.
	 *
	 * On a 401 response the method automatically attempts a single
	 * token refresh (OAuth only) and retries the request.
	 *
	 * @param string               $endpoint Relative endpoint (e.g. "/restaurants").
	 * @param array<string,mixed>  $args     Optional wp_remote_request arguments.
	 * @return array<string,mixed>|\WP_Error Decoded JSON body or WP_Error.
	 */
	private function request( string $endpoint, array $args = array() ): array|\WP_Error {
		$url = platzeo_api_v1_base() . $endpoint;

		$defaults = array(
			'method'  => 'GET',
			'timeout' => 15,
			'headers' => array(
				'Accept'       => 'application/json',
				'Content-Type' => 'application/json',
			),
		);

		$args            = wp_parse_args( $args, $defaults );
		$args['headers'] = array_merge( $args['headers'], $this->auth->get_auth_header() );

		$response = wp_remote_request( $url, $args );

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$status = wp_remote_retrieve_response_code( $response );

		// Attempt one automatic token refresh on 401.
		if ( 401 === $status && 'oauth' === $this->auth->get_method() ) {
			$refresh = $this->auth->refresh_token();

			if ( true === $refresh ) {
				// Update the Authorization header with the new token.
				$args['headers'] = array_merge( $args['headers'], $this->auth->get_auth_header() );
				$response        = wp_remote_request( $url, $args );

				if ( is_wp_error( $response ) ) {
					return $response;
				}
				$status = wp_remote_retrieve_response_code( $response );
			}
		}

		$body = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( $status < 200 || $status >= 300 ) {
			// The platform returns { error: "..." }; some proxies/legacy endpoints use { message }.
			$message = wp_remote_retrieve_response_message( $response );
			if ( is_array( $body ) ) {
				foreach ( array( 'error', 'message' ) as $key ) {
					if ( ! empty( $body[ $key ] ) && is_string( $body[ $key ] ) ) {
						$message = $body[ $key ];
						break;
					}
				}
			}
			return new \WP_Error(
				'platzeo_api_error',
				/* translators: 1: HTTP status code 2: Error message */
				sprintf( __( 'API-Fehler %1$d: %2$s', 'platzeo-reservations' ), $status, $message ),
				array( 'status' => $status )
			);
		}

		return is_array( $body ) ? $body : array();
	}

	/* ------------------------------------------------------------------
	 * Public endpoints
	 * ----------------------------------------------------------------*/

	/**
	 * Retrieve the list of restaurants for the connected account.
	 *
	 * @param bool $force_refresh Bypass cache.
	 * @return array<int,array<string,mixed>>|\WP_Error
	 */
	public function get_restaurants( bool $force_refresh = false ): array|\WP_Error {
		if ( ! $force_refresh ) {
			$cached = $this->cache->get( 'restaurants' );
			if ( false !== $cached ) {
				return $cached;
			}
		}

		$result = $this->request( '/restaurants' );

		if ( is_wp_error( $result ) ) {
			return $result;
		}

		$restaurants = $result['data'] ?? $result;
		$this->cache->set( 'restaurants', $restaurants, platzeo_Cache::RESTAURANTS_TTL );

		return $restaurants;
	}

	/**
	 * Retrieve information about a specific restaurant.
	 *
	 * @param string $slug          Restaurant slug.
	 * @param bool   $force_refresh Bypass cache.
	 * @return array<string,mixed>|\WP_Error
	 */
	public function get_restaurant_info( string $slug, bool $force_refresh = false ): array|\WP_Error {
		$lang      = self::site_lang();
		$cache_key = 'info_' . sanitize_key( $slug ) . '_' . $lang;

		if ( ! $force_refresh ) {
			$cached = $this->cache->get( $cache_key );
			if ( false !== $cached ) {
				return $cached;
			}
		}

		// In the language of the website: a closed day comes as "Geschlossen" or
		// "Closed". A platform that does not know the parameter ignores it and
		// answers in German, which the info card translates itself.
		$result = $this->request( '/restaurant/' . rawurlencode( $slug ) . '/info?' . http_build_query( array( 'lang' => $lang ) ) );

		if ( is_wp_error( $result ) ) {
			return $result;
		}

		$this->cache->set( $cache_key, $result, platzeo_Cache::INFO_TTL );
		// Kept for a week: what the info card shows while the API cannot be asked.
		$this->cache->set( 'last_' . $cache_key, $result, WEEK_IN_SECONDS );

		return $result;
	}

	/**
	 * The restaurant info of the last successful call, at most a week old.
	 *
	 * Address, phone number and opening hours change rarely. While the
	 * platform cannot be reached they are better than an empty place on the
	 * website. Not used when the API says it does not know the restaurant.
	 *
	 * @param string $slug Restaurant slug.
	 * @return array<string,mixed>|null
	 */
	public function get_last_restaurant_info( string $slug ): ?array {
		$last = $this->cache->get( 'last_info_' . sanitize_key( $slug ) . '_' . self::site_lang() );
		if ( ! is_array( $last ) || empty( $last ) ) {
			// Stored by 1.3.1, without the language.
			$last = $this->cache->get( 'last_info_' . sanitize_key( $slug ) );
		}

		return is_array( $last ) && ! empty( $last ) ? $last : null;
	}

	/**
	 * The language of the website for the platform's answers: German for a
	 * German WordPress (de_DE, de_DE_formal, de_AT, de_CH ...), English for
	 * every other one, as the plugin's own texts.
	 */
	public static function site_lang(): string {
		$locale = function_exists( 'determine_locale' ) ? determine_locale() : get_locale();

		return 0 === strpos( (string) $locale, 'de' ) ? 'de' : 'en';
	}

	/**
	 * HTTP status of a failed API call, 0 when the request never got an answer.
	 *
	 * @param mixed $error Result of one of the calls above.
	 */
	public static function error_status( $error ): int {
		if ( ! is_wp_error( $error ) ) {
			return 0;
		}
		$data = $error->get_error_data();

		return is_array( $data ) && isset( $data['status'] ) ? (int) $data['status'] : 0;
	}

	/**
	 * Retrieve upcoming availability for a restaurant.
	 *
	 * @param string $slug          Restaurant slug.
	 * @param int    $count         Number of availability slots to return.
	 * @param bool   $force_refresh Bypass cache.
	 * @return array<string,mixed>|\WP_Error
	 */
	public function get_availability( string $slug, int $count = 3, bool $force_refresh = false ): array|\WP_Error {
		$cache_key = 'avail_' . sanitize_key( $slug ) . '_' . $count;

		if ( ! $force_refresh ) {
			$cached = $this->cache->get( $cache_key );
			if ( false !== $cached ) {
				return $cached;
			}
		}

		$result = $this->request(
			'/restaurant/' . rawurlencode( $slug ) . '/availability?' . http_build_query( array( 'count' => $count ) )
		);

		if ( is_wp_error( $result ) ) {
			return $result;
		}

		$this->cache->set( $cache_key, $result, platzeo_Cache::AVAILABILITY_TTL );

		return $result;
	}

	/**
	 * Validate an API key without storing it.
	 *
	 * @param string $key API key to test.
	 * @return array<string,mixed>|\WP_Error Restaurants list or error.
	 */
	public function validate_api_key( string $key ): array|\WP_Error {
		$response = wp_remote_get(
			platzeo_api_v1_base() . '/restaurants',
			array(
				'headers' => array(
					'X-API-Key' => $key,
					'Accept'    => 'application/json',
				),
				'timeout' => 15,
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$status = wp_remote_retrieve_response_code( $response );
		if ( 200 !== $status ) {
			return new \WP_Error(
				'platzeo_invalid_key',
				/* translators: %d: HTTP status code */
				sprintf( __( 'Ungültiger API-Schlüssel (HTTP %d).', 'platzeo-reservations' ), $status )
			);
		}

		$body = json_decode( wp_remote_retrieve_body( $response ), true );
		return is_array( $body ) ? $body : array();
	}
}
