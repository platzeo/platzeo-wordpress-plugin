<?php
/**
 * Dual authentication handler for the platzeo platform.
 *
 * Supports OAuth 2.0 with PKCE and simple API-key authentication.
 * A credential (token pair or API key) is for exactly one restaurant.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class platzeo_Auth
 */
class platzeo_Auth {

	/** Option key used to persist encrypted credentials. */
	private const OPTION_KEY = 'platzeo_auth';

	/** OpenSSL cipher used for at-rest encryption. */
	private const CIPHER = 'aes-256-cbc';

	/** Transient key prefix for the pending OAuth request (PKCE verifier + state), suffixed with the user ID. */
	private const OAUTH_TRANSIENT = 'platzeo_oauth_req_';

	/** Lifetime of a pending OAuth request in seconds. */
	private const OAUTH_TTL = 600;

	/** Option used as a lock while one request refreshes the token pair. */
	private const REFRESH_LOCK = 'platzeo_refresh_lock';

	/** Seconds after which a refresh lock is considered abandoned. */
	private const REFRESH_LOCK_TTL = 30;

	/** Option set when the platform ended the connection (shown on the settings page). */
	private const NOTICE_OPTION = 'platzeo_connection_ended';

	/**
	 * Cached credentials (decrypted).
	 *
	 * @var array{method?:string,access_token?:string,refresh_token?:string,api_key?:string,connected_at?:int}|null
	 */
	private ?array $credentials = null;

	/* ------------------------------------------------------------------
	 * Bootstrap
	 * ----------------------------------------------------------------*/

	/**
	 * Register WordPress hooks.
	 */
	public function init(): void {
		add_action( 'admin_post_platzeo_oauth_callback', array( $this, 'handle_oauth_callback' ) );
	}

	/* ------------------------------------------------------------------
	 * Encryption helpers
	 * ----------------------------------------------------------------*/

	/**
	 * Derive a 32-byte encryption key from the WordPress auth salt.
	 */
	private function encryption_key(): string {
		return hash( 'sha256', wp_salt( 'auth' ), true );
	}

	/**
	 * Encrypt a string.
	 */
	private function encrypt( string $plaintext ): string {
		$iv_length  = openssl_cipher_iv_length( self::CIPHER );
		$iv         = openssl_random_pseudo_bytes( $iv_length );
		$ciphertext = openssl_encrypt( $plaintext, self::CIPHER, $this->encryption_key(), OPENSSL_RAW_DATA, $iv );

		// Store IV + ciphertext together, base64-encoded.
		return base64_encode( $iv . $ciphertext );
	}

	/**
	 * Decrypt a string.
	 */
	private function decrypt( string $encoded ): string|false {
		$data      = base64_decode( $encoded, true );
		if ( false === $data ) {
			return false;
		}

		$iv_length = openssl_cipher_iv_length( self::CIPHER );
		if ( strlen( $data ) <= $iv_length ) {
			return false;
		}

		$iv         = substr( $data, 0, $iv_length );
		$ciphertext = substr( $data, $iv_length );

		return openssl_decrypt( $ciphertext, self::CIPHER, $this->encryption_key(), OPENSSL_RAW_DATA, $iv );
	}

	/* ------------------------------------------------------------------
	 * Credential storage
	 * ----------------------------------------------------------------*/

	/**
	 * Load and decrypt credentials from the database.
	 *
	 * @return array<string,mixed>
	 */
	private function load_credentials(): array {
		if ( null !== $this->credentials ) {
			return $this->credentials;
		}

		$stored = get_option( self::OPTION_KEY, '' );

		if ( empty( $stored ) ) {
			$this->credentials = array();
			return $this->credentials;
		}

		$decrypted = $this->decrypt( $stored );
		if ( false === $decrypted ) {
			$this->credentials = array();
			return $this->credentials;
		}

		$unserialized = maybe_unserialize( $decrypted );
		$this->credentials = is_array( $unserialized ) ? $unserialized : array();

		return $this->credentials;
	}

	/**
	 * Persist credentials (encrypted) to the database.
	 *
	 * @param array<string,mixed> $credentials Credential data.
	 */
	private function save_credentials( array $credentials ): void {
		$this->credentials = $credentials;
		$encrypted         = $this->encrypt( maybe_serialize( $credentials ) );
		update_option( self::OPTION_KEY, $encrypted, false );
	}

	/* ------------------------------------------------------------------
	 * Public getters
	 * ----------------------------------------------------------------*/

	/**
	 * Check whether valid credentials are stored.
	 */
	public function is_connected(): bool {
		$creds = $this->load_credentials();

		if ( 'apikey' === ( $creds['method'] ?? '' ) ) {
			return ! empty( $creds['api_key'] );
		}

		if ( 'oauth' === ( $creds['method'] ?? '' ) ) {
			return ! empty( $creds['access_token'] );
		}

		return false;
	}

	/**
	 * Return the current authentication method.
	 *
	 * @return string|null 'oauth', 'apikey', or null.
	 */
	public function get_method(): ?string {
		$creds = $this->load_credentials();
		$method = $creds['method'] ?? null;

		return in_array( $method, array( 'oauth', 'apikey' ), true ) ? $method : null;
	}

	/**
	 * Build the Authorization / API-Key header for HTTP requests.
	 *
	 * @return array<string,string> Header array suitable for wp_remote_* args.
	 */
	public function get_auth_header(): array {
		$creds = $this->load_credentials();

		if ( 'oauth' === ( $creds['method'] ?? '' ) && ! empty( $creds['access_token'] ) ) {
			return array( 'Authorization' => 'Bearer ' . $creds['access_token'] );
		}

		if ( 'apikey' === ( $creds['method'] ?? '' ) && ! empty( $creds['api_key'] ) ) {
			return array( 'X-API-Key' => $creds['api_key'] );
		}

		return array();
	}

	/**
	 * Return the stored access token (OAuth) - used internally.
	 */
	public function get_access_token(): string {
		$creds = $this->load_credentials();
		return $creds['access_token'] ?? '';
	}

	/* ------------------------------------------------------------------
	 * API-key flow
	 * ----------------------------------------------------------------*/

	/**
	 * Validate an API key against the platform and store it.
	 *
	 * @param string $key The API key to validate.
	 * @return bool|\WP_Error True on success, WP_Error on failure (never false).
	 */
	public function connect_api_key( string $key ): bool|\WP_Error {
		$response = wp_remote_get(
			platzeo_api_v1_base() . '/restaurants',
			array(
				'headers' => array( 'X-API-Key' => $key ),
				'timeout' => 15,
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$code = wp_remote_retrieve_response_code( $response );
		if ( 200 !== $code ) {
			return new \WP_Error(
				'platzeo_invalid_key',
				/* translators: %d: HTTP status code */
				sprintf( __( 'Ungültiger API-Schlüssel (HTTP %d).', 'platzeo-reservations' ), $code )
			);
		}

		$this->save_credentials(
			array(
				'method'       => 'apikey',
				'api_key'      => $key,
				'connected_at' => time(),
			)
		);
		delete_option( self::NOTICE_OPTION );

		// The key may be for another restaurant than the last connection.
		( new platzeo_Cache() )->flush();
		$this->sync_default_restaurant();

		return true;
	}

	/* ------------------------------------------------------------------
	 * OAuth 2.0 + PKCE flow
	 * ----------------------------------------------------------------*/

	/**
	 * Generate a PKCE code_verifier / code_challenge pair.
	 *
	 * Pure helper - persisting the verifier is handled by get_oauth_url().
	 *
	 * @return array{verifier:string,challenge:string}
	 */
	public function get_pkce_pair(): array {
		$verifier  = rtrim( strtr( base64_encode( random_bytes( 32 ) ), '+/', '-_' ), '=' );
		$challenge = rtrim( strtr( base64_encode( hash( 'sha256', $verifier, true ) ), '+/', '-_' ), '=' );

		return array(
			'verifier'  => $verifier,
			'challenge' => $challenge,
		);
	}

	/**
	 * Transient key for the pending OAuth request of the current user.
	 */
	private function oauth_transient_key(): string {
		return self::OAUTH_TRANSIENT . get_current_user_id();
	}

	/**
	 * Build the full OAuth authorization URL.
	 *
	 * Generates a fresh PKCE pair and a random `state`, stores both in a
	 * per-user transient and sends the state along so the callback can
	 * reject forged / replayed responses.
	 *
	 * @return string
	 */
	public function get_oauth_url(): string {
		$pkce         = $this->get_pkce_pair();
		$state        = wp_generate_password( 32, false );
		$redirect_uri = admin_url( 'admin-post.php?action=platzeo_oauth_callback' );

		set_transient(
			$this->oauth_transient_key(),
			array(
				'verifier' => $pkce['verifier'],
				'state'    => $state,
			),
			self::OAUTH_TTL
		);

		$params = array(
			'response_type'         => 'code',
			'client_id'             => 'wordpress-plugin',
			'redirect_uri'          => $redirect_uri,
			'code_challenge'        => $pkce['challenge'],
			'code_challenge_method' => 'S256',
			// Read-only: restaurant data and free times. The plugin never reads or
			// writes reservations with this token (guests book through the public
			// booking API), so it does not ask for more.
			'scope'                 => 'restaurants',
			'state'                 => $state,
		);

		return platzeo_oauth_base() . '/authorize?' . http_build_query( $params, '', '&', PHP_QUERY_RFC3986 );
	}

	/**
	 * Handle the OAuth callback (admin-post action).
	 *
	 * Exchanges the authorization code for tokens and stores them. The request
	 * arrives in the popup opened by the settings page; every outcome is
	 * reported back to that page and the popup closes itself.
	 */
	public function handle_oauth_callback(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Zugriff verweigert.', 'platzeo-reservations' ), 403 );
		}

		// Provider-side denial / error (e.g. access_denied).
		if ( ! empty( $_GET['error'] ) ) {
			delete_transient( $this->oauth_transient_key() );
			$error = sanitize_key( wp_unslash( $_GET['error'] ) );

			if ( 'access_denied' === $error ) {
				// Nobody clicked "Ablehnen": platzeo refused the account that is
				// signed in there (its page ends on "Zurück zu <website>", which
				// leads here). The plain "abgelehnt" would blame the wrong person.
				$description = isset( $_GET['error_description'] ) ? sanitize_text_field( wp_unslash( $_GET['error_description'] ) ) : '';
				if ( false !== stripos( $description, 'may not connect' ) ) {
					$this->finish_oauth_popup( false, __( 'Die Verbindung wurde nicht hergestellt: Mit dem in platzeo angemeldeten Konto ist das nicht möglich. Verbinden können Inhaberinnen, Inhaber und die Restaurantleitung.', 'platzeo-reservations' ) );
				}

				$this->finish_oauth_popup( false, __( 'Die Verbindung wurde nicht hergestellt: Der Zugriff wurde in platzeo abgelehnt.', 'platzeo-reservations' ) );
			}

			$this->finish_oauth_popup(
				false,
				sprintf(
					/* translators: %s: OAuth error code */
					__( 'Die Verbindung zu platzeo ist fehlgeschlagen (%s). Bitte versuchen Sie es erneut.', 'platzeo-reservations' ),
					$error
				)
			);
		}

		$code  = isset( $_GET['code'] ) ? sanitize_text_field( wp_unslash( $_GET['code'] ) ) : '';
		$state = isset( $_GET['state'] ) ? sanitize_text_field( wp_unslash( $_GET['state'] ) ) : '';
		if ( empty( $code ) ) {
			$this->finish_oauth_popup( false, __( 'Kein Autorisierungscode erhalten. Bitte verbinden Sie erneut.', 'platzeo-reservations' ) );
		}

		$pending = get_transient( $this->oauth_transient_key() );
		if ( empty( $pending ) || ! is_array( $pending ) || empty( $pending['verifier'] ) || empty( $pending['state'] ) ) {
			$this->finish_oauth_popup( false, __( 'Die Anfrage ist abgelaufen. Bitte verbinden Sie erneut.', 'platzeo-reservations' ) );
		}
		// Single use - drop the pending request before doing anything else.
		delete_transient( $this->oauth_transient_key() );

		if ( '' === $state || ! hash_equals( (string) $pending['state'], $state ) ) {
			$this->finish_oauth_popup( false, __( 'Die Antwort passt nicht zur gestarteten Anfrage. Bitte verbinden Sie erneut.', 'platzeo-reservations' ) );
		}

		$verifier = (string) $pending['verifier'];

		$redirect_uri = admin_url( 'admin-post.php?action=platzeo_oauth_callback' );

		$response = wp_remote_post(
			platzeo_oauth_base() . '/token',
			array(
				'body'    => array(
					'grant_type'    => 'authorization_code',
					'code'          => $code,
					'redirect_uri'  => $redirect_uri,
					'client_id'     => 'wordpress-plugin',
					'code_verifier' => $verifier,
				),
				'timeout' => 15,
			)
		);

		if ( is_wp_error( $response ) ) {
			$this->finish_oauth_popup(
				false,
				sprintf(
					/* translators: %s: error message of the HTTP request */
					__( 'platzeo ist nicht erreichbar (%s). Bitte versuchen Sie es später erneut.', 'platzeo-reservations' ),
					$response->get_error_message()
				)
			);
		}

		$body = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( ! is_array( $body ) || empty( $body['access_token'] ) || ! is_string( $body['access_token'] ) ) {
			$this->finish_oauth_popup(
				false,
				sprintf(
					/* translators: %d: HTTP status code */
					__( 'platzeo hat die Verbindung nicht bestätigt (HTTP %d). Bitte verbinden Sie erneut.', 'platzeo-reservations' ),
					(int) wp_remote_retrieve_response_code( $response )
				)
			);
		}

		$this->save_credentials(
			array(
				'method'        => 'oauth',
				'access_token'  => $body['access_token'],
				'refresh_token' => isset( $body['refresh_token'] ) && is_string( $body['refresh_token'] ) ? $body['refresh_token'] : '',
				'connected_at'  => time(),
			)
		);
		delete_option( self::NOTICE_OPTION );

		// A new connection may be for another restaurant: drop cached API data
		// and follow it with the default restaurant.
		( new platzeo_Cache() )->flush();
		$this->sync_default_restaurant();

		$this->finish_oauth_popup( true, '' );
	}

	/**
	 * Point the default restaurant at the connected one.
	 *
	 * A credential is for exactly one restaurant. The stored default is kept
	 * only while it is that restaurant; an empty or stale default follows the
	 * connection. That is also what a changed address in platzeo leaves
	 * behind: the API no longer knows the stored slug.
	 *
	 * @param array<int,array<string,mixed>>|null $restaurants A list read a moment ago, or null to ask the API.
	 * @return bool Whether the default restaurant was changed.
	 */
	public function sync_default_restaurant( ?array $restaurants = null ): bool {
		if ( null === $restaurants ) {
			$api         = new platzeo_Api( $this );
			$restaurants = $api->get_restaurants( true );
		}
		if ( is_wp_error( $restaurants ) || empty( $restaurants[0]['slug'] ) ) {
			return false;
		}

		$settings = get_option( 'platzeo_settings', array() );
		$settings = is_array( $settings ) ? $settings : array();
		$slugs    = array();
		foreach ( $restaurants as $r ) {
			if ( is_array( $r ) && ! empty( $r['slug'] ) ) {
				$slugs[] = (string) $r['slug'];
			}
		}

		if ( empty( $settings['default_restaurant'] ) || ! in_array( $settings['default_restaurant'], $slugs, true ) ) {
			$settings['default_restaurant'] = sanitize_title( $restaurants[0]['slug'] );
			$settings['restaurant_name']    = sanitize_text_field( $restaurants[0]['name'] ?? '' );
			update_option( 'platzeo_settings', $settings, false );

			return true;
		}

		return false;
	}

	/**
	 * End the popup request: tell the settings page what happened and close.
	 *
	 * Without an opener (the link was opened in a tab of its own) the browser
	 * goes back to the settings page, which shows the message.
	 *
	 * @param bool   $ok      Whether the connection was stored.
	 * @param string $message Message for the admin when it was not.
	 */
	private function finish_oauth_popup( bool $ok, string $message ): void {
		$settings_url = admin_url( 'options-general.php?page=platzeo-reservations' );
		if ( ! $ok && '' !== $message ) {
			// Read once by the settings page (covers the no-opener case too).
			set_transient( 'platzeo_connect_error_' . get_current_user_id(), $message, 120 );
		}

		$payload = array(
			'ok'      => $ok,
			'message' => $message,
		);

		nocache_headers();
		header( 'Content-Type: text/html; charset=' . get_option( 'blog_charset' ) );
		?>
<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>" />
	<meta name="viewport" content="width=device-width, initial-scale=1" />
	<meta name="robots" content="noindex" />
	<title><?php echo esc_html__( 'platzeo Reservations', 'platzeo-reservations' ); ?></title>
</head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;line-height:1.5;color:#1d2327;padding:24px;">
	<p><?php echo esc_html( $ok ? __( 'Verbunden. Dieses Fenster kann geschlossen werden.', 'platzeo-reservations' ) : $message ); ?></p>
	<p><a href="<?php echo esc_url( $settings_url ); ?>"><?php echo esc_html__( 'Zurück zu den Einstellungen', 'platzeo-reservations' ); ?></a></p>
	<script>
	(function () {
		var result = <?php echo wp_json_encode( $payload ); ?>;
		var target = <?php echo wp_json_encode( $settings_url ); ?>;
		try {
			if ( window.opener && ! window.opener.closed && typeof window.opener.platzeoOAuthResult === 'function' ) {
				window.opener.platzeoOAuthResult( result );
				window.close();
				return;
			}
		} catch ( e ) {}
		window.location.replace( target );
	})();
	</script>
</body>
</html>
		<?php
		exit;
	}

	/* ------------------------------------------------------------------
	 * Token refresh
	 * ----------------------------------------------------------------*/

	/**
	 * Read the credentials from the database, not from this request's memory.
	 *
	 * @return array<string,mixed>
	 */
	private function reload_credentials(): array {
		wp_cache_delete( self::OPTION_KEY, 'options' );
		wp_cache_delete( 'notoptions', 'options' );
		$this->credentials = null;

		return $this->load_credentials();
	}

	/**
	 * Take the refresh lock. `add_option` is atomic on the options table's
	 * unique key, so only one request gets it. A lock older than the request
	 * timeout belongs to a request that died and is taken over.
	 */
	private function acquire_refresh_lock(): bool {
		if ( add_option( self::REFRESH_LOCK, (string) time(), '', false ) ) {
			return true;
		}

		wp_cache_delete( self::REFRESH_LOCK, 'options' );
		$held_since = (int) get_option( self::REFRESH_LOCK, 0 );
		if ( $held_since > 0 && time() - $held_since > self::REFRESH_LOCK_TTL ) {
			delete_option( self::REFRESH_LOCK );
			return add_option( self::REFRESH_LOCK, (string) time(), '', false );
		}

		return false;
	}

	private function release_refresh_lock(): void {
		delete_option( self::REFRESH_LOCK );
	}

	/**
	 * Wait for the request that holds the lock and report whether it stored a
	 * new token pair.
	 *
	 * @param string $used_refresh_token The refresh token this request knows.
	 */
	private function wait_for_other_refresh( string $used_refresh_token ): bool {
		for ( $i = 0; $i < 20; $i++ ) {
			usleep( 250000 );
			$fresh = $this->reload_credentials();
			if ( ! empty( $fresh['access_token'] ) && ( $fresh['refresh_token'] ?? '' ) !== $used_refresh_token ) {
				return true;
			}
			wp_cache_delete( self::REFRESH_LOCK, 'options' );
			wp_cache_delete( 'notoptions', 'options' );
			if ( false === get_option( self::REFRESH_LOCK, false ) ) {
				// The other request finished without a new pair.
				$fresh = $this->reload_credentials();
				return ! empty( $fresh['access_token'] ) && ( $fresh['refresh_token'] ?? '' ) !== $used_refresh_token;
			}
		}

		return false;
	}

	/**
	 * Refresh the OAuth access token using the stored refresh token.
	 *
	 * Only one request refreshes at a time (two page views that both met an
	 * expired token used to send the same refresh token twice; the second
	 * answer then deleted the pair the first had just stored). Credentials are
	 * discarded only when the token endpoint says the grant has ended
	 * (`invalid_grant`) for the refresh token that is still the stored one.
	 * Network failures, 5xx and 409 `temporarily_unavailable` keep them.
	 *
	 * @return bool|\WP_Error True on success, WP_Error on failure (never false).
	 */
	public function refresh_token(): bool|\WP_Error {
		$creds = $this->load_credentials();

		if ( empty( $creds['refresh_token'] ) ) {
			return new \WP_Error( 'platzeo_no_refresh', __( 'Kein Refresh-Token vorhanden.', 'platzeo-reservations' ) );
		}

		$used = (string) $creds['refresh_token'];

		if ( ! $this->acquire_refresh_lock() ) {
			if ( $this->wait_for_other_refresh( $used ) ) {
				return true;
			}
			return new \WP_Error(
				'platzeo_refresh_busy',
				__( 'Die Verbindung zu platzeo wird gerade erneuert. Bitte versuchen Sie es in Kürze erneut.', 'platzeo-reservations' ),
				array( 'status' => 409 )
			);
		}

		try {
			// Another request may have refreshed between our 401 and the lock.
			$fresh = $this->reload_credentials();
			if ( ! empty( $fresh['access_token'] ) && ( $fresh['refresh_token'] ?? '' ) !== $used ) {
				return true;
			}
			if ( empty( $fresh['refresh_token'] ) ) {
				return new \WP_Error( 'platzeo_no_refresh', __( 'Kein Refresh-Token vorhanden.', 'platzeo-reservations' ) );
			}

			$response = wp_remote_post(
				platzeo_oauth_base() . '/token',
				array(
					'body'    => array(
						'grant_type'    => 'refresh_token',
						'refresh_token' => $used,
						'client_id'     => 'wordpress-plugin',
					),
					'timeout' => 15,
				)
			);

			if ( is_wp_error( $response ) ) {
				return $response;
			}

			$status = (int) wp_remote_retrieve_response_code( $response );
			$body   = json_decode( wp_remote_retrieve_body( $response ), true );
			$body   = is_array( $body ) ? $body : array();

			if ( ! empty( $body['access_token'] ) && is_string( $body['access_token'] ) ) {
				$fresh['access_token']  = $body['access_token'];
				$fresh['refresh_token'] = isset( $body['refresh_token'] ) && is_string( $body['refresh_token'] ) ? $body['refresh_token'] : $used;
				$this->save_credentials( $fresh );

				return true;
			}

			$error = isset( $body['error'] ) && is_string( $body['error'] ) ? $body['error'] : '';

			if ( in_array( $status, array( 400, 401 ), true ) && 'invalid_grant' === $error ) {
				// Give up only if the refused token is still the stored one.
				$latest = $this->reload_credentials();
				if ( ! empty( $latest['access_token'] ) && ( $latest['refresh_token'] ?? '' ) !== $used ) {
					return true;
				}

				// The grant has ended on the platform (revoked there, password
				// changed, left the team, unused for twelve months).
				$this->forget_credentials();
				update_option( self::NOTICE_OPTION, (string) time(), false );

				return new \WP_Error( 'platzeo_refresh_revoked', __( 'Die Verbindung zu platzeo wurde beendet. Bitte verbinden Sie erneut.', 'platzeo-reservations' ) );
			}

			// 409 temporarily_unavailable (another request exchanged this token
			// a moment ago), 5xx, malformed body: temporary - keep credentials.
			return new \WP_Error(
				409 === $status ? 'platzeo_refresh_busy' : 'platzeo_refresh_failed',
				/* translators: %d: HTTP status code */
				sprintf( __( 'Token-Erneuerung fehlgeschlagen (HTTP %d).', 'platzeo-reservations' ), $status ),
				array( 'status' => $status )
			);
		} finally {
			$this->release_refresh_lock();
		}
	}

	/* ------------------------------------------------------------------
	 * Disconnect
	 * ----------------------------------------------------------------*/

	/**
	 * Delete the local credentials and cached API data (no call to the platform).
	 */
	private function forget_credentials(): void {
		delete_option( self::OPTION_KEY );
		$this->credentials = null;

		// Flush cached API data.
		( new platzeo_Cache() )->flush();
	}

	/**
	 * Whether the platform ended the connection since the last connect.
	 */
	public function connection_ended_notice(): bool {
		return false !== get_option( self::NOTICE_OPTION, false );
	}

	/**
	 * Revoke the token on the platform and delete local credentials.
	 */
	public function disconnect(): void {
		$creds = $this->load_credentials();

		// Attempt server-side revocation for OAuth tokens (best-effort).
		if ( 'oauth' === ( $creds['method'] ?? '' ) && ! empty( $creds['access_token'] ) ) {
			wp_remote_post(
				platzeo_oauth_base() . '/revoke',
				array(
					'headers' => array( 'Authorization' => 'Bearer ' . $creds['access_token'] ),
					'timeout' => 5,
				)
			);
		}

		$this->forget_credentials();
		delete_option( self::NOTICE_OPTION );
		delete_option( 'platzeo_restaurant_moved' );
	}
}
