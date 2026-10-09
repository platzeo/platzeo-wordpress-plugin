<?php
/**
 * WP-Admin settings page for platzeo Reservations.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class platzeo_Settings
 */
class platzeo_Settings {

	/** Option key for plugin settings. */
	private const OPTION_KEY = 'platzeo_settings';

	/** Nonce action for settings forms. */
	private const NONCE_ACTION = 'platzeo_settings_nonce';

	private platzeo_Auth $auth;
	private platzeo_Api  $api;

	/**
	 * Constructor.
	 *
	 * @param platzeo_Auth $auth Authentication handler.
	 * @param platzeo_Api  $api  API client.
	 */
	public function __construct( platzeo_Auth $auth, platzeo_Api $api ) {
		$this->auth = $auth;
		$this->api  = $api;
	}

	/**
	 * Register hooks.
	 */
	public function init(): void {
		add_action( 'admin_menu', array( $this, 'add_menu_page' ) );
		add_action( 'admin_init', array( $this, 'register_settings' ) );
		add_action( 'admin_enqueue_scripts', array( $this, 'enqueue_admin_assets' ) );

		// AJAX endpoints.
		add_action( 'wp_ajax_platzeo_connect_apikey', array( $this, 'ajax_connect_apikey' ) );
		add_action( 'wp_ajax_platzeo_disconnect', array( $this, 'ajax_disconnect' ) );
		add_action( 'wp_ajax_platzeo_get_oauth_url', array( $this, 'ajax_get_oauth_url' ) );
	}

	/* ------------------------------------------------------------------
	 * Menu & page
	 * ----------------------------------------------------------------*/

	/**
	 * Add the settings page under the Settings menu.
	 */
	public function add_menu_page(): void {
		add_options_page(
			__( 'platzeo Reservations', 'platzeo-reservations' ),
			__( 'platzeo Reservations', 'platzeo-reservations' ),
			'manage_options',
			'platzeo-reservations',
			array( $this, 'render_page' )
		);
	}

	/**
	 * Register the settings section and fields.
	 */
	public function register_settings(): void {
		register_setting( 'platzeo_settings_group', self::OPTION_KEY, array(
			'type'              => 'array',
			'sanitize_callback' => array( $this, 'sanitize_settings' ),
			'default'           => self::defaults(),
		) );

		// --- Connection section (always visible). ---
		add_settings_section(
			'platzeo_connection',
			__( 'Verbindung', 'platzeo-reservations' ),
			array( $this, 'render_connection_section' ),
			'platzeo-reservations'
		);

		// --- Defaults section (only when connected). ---
		if ( $this->auth->is_connected() ) {
			add_settings_section(
				'platzeo_defaults',
				__( 'Standardeinstellungen', 'platzeo-reservations' ),
				'__return_null',
				'platzeo-reservations'
			);

			add_settings_field( 'platzeo_default_restaurant', __( 'Standard-Restaurant', 'platzeo-reservations' ), array( $this, 'render_field_restaurant' ), 'platzeo-reservations', 'platzeo_defaults' );
			add_settings_field( 'platzeo_theme', __( 'Theme', 'platzeo-reservations' ), array( $this, 'render_field_theme' ), 'platzeo-reservations', 'platzeo_defaults' );
			add_settings_field( 'platzeo_language', __( 'Sprache', 'platzeo-reservations' ), array( $this, 'render_field_language' ), 'platzeo-reservations', 'platzeo_defaults' );
			add_settings_field( 'platzeo_compact', __( 'Kompakt-Modus', 'platzeo-reservations' ), array( $this, 'render_field_compact' ), 'platzeo-reservations', 'platzeo_defaults' );
			add_settings_field( 'platzeo_primary_color', __( 'Primärfarbe', 'platzeo-reservations' ), array( $this, 'render_field_primary_color' ), 'platzeo-reservations', 'platzeo_defaults' );
			add_settings_field( 'platzeo_min_height', __( 'Minimale Höhe (px)', 'platzeo-reservations' ), array( $this, 'render_field_min_height' ), 'platzeo-reservations', 'platzeo_defaults' );
		}
	}

	/* ------------------------------------------------------------------
	 * Admin assets
	 * ----------------------------------------------------------------*/

	/**
	 * Enqueue admin JS on the plugin settings page only.
	 *
	 * @param string $hook_suffix Current admin page hook.
	 */
	public function enqueue_admin_assets( string $hook_suffix ): void {
		if ( 'settings_page_platzeo-reservations' !== $hook_suffix ) {
			return;
		}

		wp_enqueue_script(
			'platzeo-admin',
			PLATZEO_PLUGIN_URL . 'js/platzeo-admin.js',
			array(),
			PLATZEO_VERSION,
			true
		);

		wp_localize_script( 'platzeo-admin', 'platzeoAdmin', array(
			'ajax_url' => admin_url( 'admin-ajax.php' ),
			'nonce'    => wp_create_nonce( self::NONCE_ACTION ),
			'i18n'     => array(
				'unknownError'      => __( 'Ein unbekannter Fehler ist aufgetreten.', 'platzeo-reservations' ),
				'networkError'      => __( 'Netzwerkfehler. Bitte versuchen Sie es erneut.', 'platzeo-reservations' ),
				'noOauthUrl'        => __( 'Die Adresse für die Anmeldung bei platzeo konnte nicht abgerufen werden.', 'platzeo-reservations' ),
				'popupBlocked'      => __( 'Das Anmeldefenster wurde blockiert. Bitte erlauben Sie Pop-ups für diese Seite und versuchen Sie es erneut.', 'platzeo-reservations' ),
				'apiKeyMissing'     => __( 'Bitte geben Sie einen API-Schlüssel ein.', 'platzeo-reservations' ),
				'confirmDisconnect' => __( 'Möchten Sie die Verbindung zu platzeo wirklich trennen?', 'platzeo-reservations' ),
				'connecting'        => __( 'Verbindung wird hergestellt …', 'platzeo-reservations' ),
			),
		) );
	}

	/* ------------------------------------------------------------------
	 * Page render
	 * ----------------------------------------------------------------*/

	/**
	 * Render the settings page.
	 */
	public function render_page(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		?>
		<div class="wrap">
			<h1><?php echo esc_html( get_admin_page_title() ); ?></h1>

			<?php
			// options-general.php already prints the "saved" notice for pages below
			// "Einstellungen"; calling settings_errors() here printed it twice.
			$connect_error = get_transient( 'platzeo_connect_error_' . get_current_user_id() );
			if ( is_string( $connect_error ) && '' !== $connect_error ) {
				delete_transient( 'platzeo_connect_error_' . get_current_user_id() );
				printf( '<div class="notice notice-error"><p>%s</p></div>', esc_html( $connect_error ) );
			}
			if ( ! $this->auth->is_connected() && $this->auth->connection_ended_notice() ) {
				printf(
					'<div class="notice notice-warning"><p>%s</p></div>',
					esc_html__( 'Die Verbindung wurde in platzeo beendet (dort getrennt, Passwort geändert oder lange nicht genutzt). Buchungsformular und Buchungs-Button funktionieren weiter; Verfügbarkeit und Restaurant-Info werden erst nach einer neuen Verbindung wieder angezeigt.', 'platzeo-reservations' )
				);
			}
			$moved = $this->follow_connected_restaurant();
			if ( '' !== $moved ) {
				printf( '<div class="notice notice-warning"><p>%s</p></div>', esc_html( $moved ) );
			}
			?>
			<div id="platzeo-connect-message" class="notice notice-error" style="display:none;"><p></p></div>

			<form method="post" action="options.php">
				<?php
				settings_fields( 'platzeo_settings_group' );
				do_settings_sections( 'platzeo-reservations' );

				if ( $this->auth->is_connected() ) {
					submit_button( __( 'Einstellungen speichern', 'platzeo-reservations' ) );
				}
				?>
			</form>
		</div>
		<?php
	}

	/**
	 * Compare the stored default restaurant with what the connection covers.
	 *
	 * Asks the API afresh on every view of the settings page, so "Verbunden"
	 * is said about now and not about the list cached half an hour ago. When
	 * the API no longer knows the stored slug (the restaurant's address was
	 * changed in platzeo) the default follows the connection and the page
	 * says so.
	 *
	 * @return string Message for the administrator, '' when nothing changed.
	 */
	private function follow_connected_restaurant(): string {
		if ( ! $this->auth->is_connected() ) {
			return '';
		}

		$before = '';
		$after  = '';

		// A page view of the website may have followed the new address already
		// (platzeo_Shortcodes::follow_new_address()); it left a note for this page.
		$moved = get_option( 'platzeo_restaurant_moved', null );
		if ( is_array( $moved ) && ! empty( $moved['from'] ) && ! empty( $moved['to'] ) ) {
			$before = sanitize_title( (string) $moved['from'] );
			$after  = sanitize_title( (string) $moved['to'] );
		}
		delete_option( 'platzeo_restaurant_moved' );

		$restaurants = $this->api->get_restaurants( true );
		if ( ! is_wp_error( $restaurants ) && ! empty( $restaurants ) ) {
			$stored = (string) ( $this->get_settings()['default_restaurant'] ?? '' );
			if ( $this->auth->sync_default_restaurant( $restaurants ) ) {
				$before = $stored;
				$after  = (string) ( $this->get_settings()['default_restaurant'] ?? '' );
			}
		}

		// An empty default that was filled in is nothing to report.
		if ( '' === $before || '' === $after || $before === $after ) {
			return '';
		}

		return sprintf(
			/* translators: 1: old address (slug) of the restaurant 2: new address (slug) */
			__( 'Die Adresse des Restaurants in platzeo hat sich geändert („%1$s“ ist jetzt „%2$s“). Das Standard-Restaurant wurde angepasst. Blöcke und Shortcodes, in denen die alte Adresse fest eingetragen ist, ändern Sie bitte von Hand.', 'platzeo-reservations' ),
			$before,
			$after
		);
	}

	/* ------------------------------------------------------------------
	 * Section renderers
	 * ----------------------------------------------------------------*/

	/**
	 * Render the connection section content.
	 */
	public function render_connection_section(): void {
		if ( $this->auth->is_connected() ) {
			$this->render_connected_state();
		} else {
			$this->render_disconnected_state();
		}
	}

	/**
	 * Render the connected state UI.
	 */
	private function render_connected_state(): void {
		$method = $this->auth->get_method();

		$restaurants     = $this->api->get_restaurants();
		$restaurant_name = '';
		$plan            = '';
		$api_error       = '';
		if ( is_wp_error( $restaurants ) ) {
			$api_error = $restaurants->get_error_message();
			// Fall back to what the last successful connection stored.
			$settings        = $this->get_settings();
			$restaurant_name = (string) ( $settings['restaurant_name'] ?? '' );
		} elseif ( ! empty( $restaurants[0] ) && is_array( $restaurants[0] ) ) {
			$restaurant_name = (string) ( $restaurants[0]['name'] ?? '' );
			$plan            = self::plan_label( (string) ( $restaurants[0]['plan'] ?? '' ) );
		}
		?>
		<table class="form-table" role="presentation">
			<tr>
				<th scope="row"><?php esc_html_e( 'Status', 'platzeo-reservations' ); ?></th>
				<td>
					<span style="color:green;">&#10003;</span>
					<?php esc_html_e( 'Verbunden', 'platzeo-reservations' ); ?>
					(<?php echo esc_html( 'oauth' === $method ? __( 'platzeo Login', 'platzeo-reservations' ) : __( 'API-Schlüssel', 'platzeo-reservations' ) ); ?>)
					<?php if ( '' !== $api_error ) : ?>
						<p class="description" style="color:#b32d2e;">
							<?php
							printf(
								/* translators: %s: error message of the platzeo API */
								esc_html__( 'platzeo antwortet gerade nicht wie erwartet: %s', 'platzeo-reservations' ),
								esc_html( $api_error )
							);
							?>
						</p>
					<?php endif; ?>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php esc_html_e( 'Restaurant', 'platzeo-reservations' ); ?></th>
				<td>
					<?php echo esc_html( '' !== $restaurant_name ? $restaurant_name : '–' ); ?>
					<p class="description"><?php esc_html_e( 'Eine Verbindung gilt für genau ein Restaurant. Für ein anderes Restaurant trennen Sie die Verbindung und verbinden erneut.', 'platzeo-reservations' ); ?></p>
				</td>
			</tr>
			<?php if ( '' !== $plan ) : ?>
			<tr>
				<th scope="row"><?php esc_html_e( 'Tarif', 'platzeo-reservations' ); ?></th>
				<td><?php echo esc_html( $plan ); ?></td>
			</tr>
			<?php endif; ?>
			<tr>
				<th scope="row"></th>
				<td>
					<button type="button" id="platzeo-disconnect" class="button button-secondary">
						<?php esc_html_e( 'Trennen', 'platzeo-reservations' ); ?>
					</button>
				</td>
			</tr>
		</table>
		<?php
	}

	/**
	 * Render the disconnected state UI.
	 */
	private function render_disconnected_state(): void {
		?>
		<table class="form-table" role="presentation">
			<tr>
				<th scope="row"><?php esc_html_e( 'platzeo Login', 'platzeo-reservations' ); ?></th>
				<td>
					<button type="button" id="platzeo-oauth-connect" class="button button-primary">
						<?php esc_html_e( 'Mit platzeo verbinden', 'platzeo-reservations' ); ?>
					</button>
					<p class="description"><?php esc_html_e( 'Öffnet die Anmeldung bei platzeo in einem neuen Fenster. Verbinden können Inhaberinnen, Inhaber und die Restaurantleitung.', 'platzeo-reservations' ); ?></p>
				</td>
			</tr>
			<tr>
				<th scope="row">
					<label for="platzeo-api-key"><?php esc_html_e( 'API-Schlüssel', 'platzeo-reservations' ); ?></label>
				</th>
				<td>
					<input type="password" id="platzeo-api-key" class="regular-text" placeholder="plz_live_…" autocomplete="off" spellcheck="false" />
					<button type="button" id="platzeo-apikey-connect" class="button button-secondary">
						<?php esc_html_e( 'Verbinden', 'platzeo-reservations' ); ?>
					</button>
					<p class="description"><?php esc_html_e( 'Alternativ: ein API-Schlüssel aus dem platzeo Dashboard (Einstellungen → API-Schlüssel).', 'platzeo-reservations' ); ?></p>
				</td>
			</tr>
		</table>
		<?php
	}

	/* ------------------------------------------------------------------
	 * Field renderers
	 * ----------------------------------------------------------------*/

	/**
	 * Get the current settings merged with defaults.
	 *
	 * @return array<string,mixed>
	 */
	private function get_settings(): array {
		return wp_parse_args( get_option( self::OPTION_KEY, array() ), self::defaults() );
	}

	/**
	 * Render the default restaurant dropdown.
	 */
	public function render_field_restaurant(): void {
		$settings    = $this->get_settings();
		$restaurants = $this->api->get_restaurants();
		$current     = $settings['default_restaurant'] ?? '';
		?>
		<select name="<?php echo esc_attr( self::OPTION_KEY ); ?>[default_restaurant]" id="platzeo-default-restaurant">
			<option value=""><?php esc_html_e( '- Bitte wählen -', 'platzeo-reservations' ); ?></option>
			<?php if ( ! is_wp_error( $restaurants ) ) : ?>
				<?php foreach ( $restaurants as $r ) : ?>
					<option value="<?php echo esc_attr( $r['slug'] ?? '' ); ?>" <?php selected( $current, $r['slug'] ?? '' ); ?>>
						<?php echo esc_html( $r['name'] ?? $r['slug'] ?? '' ); ?>
					</option>
				<?php endforeach; ?>
			<?php endif; ?>
		</select>
		<?php
	}

	/**
	 * Render the theme select.
	 */
	public function render_field_theme(): void {
		$settings = $this->get_settings();
		$current  = $settings['theme'] ?? '';
		?>
		<select name="<?php echo esc_attr( self::OPTION_KEY ); ?>[theme]" id="platzeo-theme">
			<option value="" <?php selected( $current, '' ); ?>><?php esc_html_e( 'Wie im platzeo Dashboard', 'platzeo-reservations' ); ?></option>
			<option value="light" <?php selected( $current, 'light' ); ?>><?php esc_html_e( 'Hell', 'platzeo-reservations' ); ?></option>
			<option value="dark" <?php selected( $current, 'dark' ); ?>><?php esc_html_e( 'Dunkel', 'platzeo-reservations' ); ?></option>
			<option value="auto" <?php selected( $current, 'auto' ); ?>><?php esc_html_e( 'Automatisch (wie das Gerät des Gastes)', 'platzeo-reservations' ); ?></option>
		</select>
		<p class="description"><?php esc_html_e( 'Standard für alle Blöcke und Shortcodes ohne eigene Angabe.', 'platzeo-reservations' ); ?></p>
		<?php
	}

	/**
	 * Render the language select.
	 */
	public function render_field_language(): void {
		$settings = $this->get_settings();
		$current  = $settings['language'] ?? '';
		?>
		<select name="<?php echo esc_attr( self::OPTION_KEY ); ?>[language]" id="platzeo-language">
			<option value="" <?php selected( $current, '' ); ?>><?php esc_html_e( 'Wie im platzeo Dashboard', 'platzeo-reservations' ); ?></option>
			<option value="de" <?php selected( $current, 'de' ); ?>>Deutsch</option>
			<option value="en" <?php selected( $current, 'en' ); ?>>English</option>
		</select>
		<?php
	}

	/**
	 * Render the compact mode checkbox.
	 */
	public function render_field_compact(): void {
		$settings = $this->get_settings();
		$checked  = ! empty( $settings['compact'] );
		?>
		<label>
			<input type="checkbox" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[compact]" value="1" <?php checked( $checked ); ?> />
			<?php esc_html_e( 'Kopfbereich (Logo, Titel, Begrüßungstext) ausblenden', 'platzeo-reservations' ); ?>
		</label>
		<?php
	}

	/**
	 * Render the primary color input.
	 */
	public function render_field_primary_color(): void {
		$settings = $this->get_settings();
		$value    = $settings['primary_color'] ?? '';
		?>
		<input
			type="text"
			name="<?php echo esc_attr( self::OPTION_KEY ); ?>[primary_color]"
			id="platzeo-primary-color"
			value="<?php echo esc_attr( $value ); ?>"
			class="regular-text"
			placeholder="#14422b"
			pattern="^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$"
		/>
		<p class="description"><?php esc_html_e( 'Hex-Farbcode, z. B. #14422b. Leer = Farbe aus dem platzeo Dashboard.', 'platzeo-reservations' ); ?></p>
		<?php
	}

	/**
	 * Render the min height input.
	 */
	public function render_field_min_height(): void {
		$settings = $this->get_settings();
		$value    = $settings['min_height'] ?? '';
		?>
		<input
			type="number"
			name="<?php echo esc_attr( self::OPTION_KEY ); ?>[min_height]"
			id="platzeo-min-height"
			value="<?php echo esc_attr( $value ); ?>"
			min="200"
			step="10"
			class="small-text"
		/>
		<p class="description"><?php esc_html_e( 'Anfangshöhe des iFrames in Pixeln, bis die Buchungsseite ihre tatsächliche Höhe meldet.', 'platzeo-reservations' ); ?></p>
		<?php
	}

	/* ------------------------------------------------------------------
	 * Sanitization
	 * ----------------------------------------------------------------*/

	/**
	 * Sanitize the settings array before saving.
	 *
	 * @param mixed $input Raw input.
	 * @return array<string,mixed>
	 */
	public function sanitize_settings( mixed $input ): array {
		$input = is_array( $input ) ? $input : array();
		$clean = array();

		$clean['default_restaurant'] = isset( $input['default_restaurant'] )
			? sanitize_title( (string) $input['default_restaurant'] )
			: '';

		// Empty = as set in the platzeo dashboard.
		$clean['theme'] = isset( $input['theme'] ) && in_array( $input['theme'], array( 'light', 'dark', 'auto' ), true )
			? $input['theme']
			: '';

		$clean['language'] = isset( $input['language'] ) && in_array( $input['language'], array( 'de', 'en' ), true )
			? $input['language']
			: '';

		$clean['compact'] = ! empty( $input['compact'] ) ? 1 : 0;

		$clean['primary_color'] = '';
		if ( ! empty( $input['primary_color'] ) && is_string( $input['primary_color'] ) && preg_match( '/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/', $input['primary_color'] ) ) {
			$clean['primary_color'] = (string) sanitize_hex_color( $input['primary_color'] );
		}

		$min_height          = isset( $input['min_height'] ) ? absint( $input['min_height'] ) : 0;
		$clean['min_height'] = 0 === $min_height ? 600 : max( 200, min( 2000, $min_height ) );

		// Preserve the restaurant name (written by the OAuth callback, not part of
		// the form). Re-resolve it from the cached restaurant list when possible so
		// it follows a changed default restaurant.
		$existing                = get_option( self::OPTION_KEY, array() );
		$clean['restaurant_name'] = is_array( $existing ) && isset( $existing['restaurant_name'] )
			? sanitize_text_field( $existing['restaurant_name'] )
			: '';

		if ( '' !== $clean['default_restaurant'] && $this->auth->is_connected() ) {
			$restaurants = $this->api->get_restaurants();
			if ( ! is_wp_error( $restaurants ) ) {
				foreach ( $restaurants as $r ) {
					if ( isset( $r['slug'] ) && $r['slug'] === $clean['default_restaurant'] ) {
						$clean['restaurant_name'] = sanitize_text_field( $r['name'] ?? $clean['restaurant_name'] );
						break;
					}
				}
			}
		}

		return $clean;
	}

	/* ------------------------------------------------------------------
	 * Defaults
	 * ----------------------------------------------------------------*/

	/**
	 * Return the default settings array.
	 *
	 * @return array<string,mixed>
	 */
	public static function defaults(): array {
		return array(
			'default_restaurant' => '',
			'restaurant_name'    => '',
			// Empty theme / language = as set in the platzeo dashboard.
			'theme'              => '',
			'language'           => '',
			'compact'            => 0,
			'primary_color'      => '',
			'min_height'         => 600,
		);
	}

	/**
	 * Display name of a platzeo plan code.
	 *
	 * @param string $plan Plan code from the API (starter, pro, kette).
	 * @return string
	 */
	public static function plan_label( string $plan ): string {
		$labels = array(
			'starter' => 'Starter',
			'pro'     => 'Pro',
			'kette'   => 'Kette',
		);

		return $labels[ $plan ] ?? ucfirst( $plan );
	}

	/* ------------------------------------------------------------------
	 * AJAX handlers
	 * ----------------------------------------------------------------*/

	/**
	 * AJAX: Connect via API key.
	 */
	public function ajax_connect_apikey(): void {
		check_ajax_referer( self::NONCE_ACTION, 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => __( 'Zugriff verweigert.', 'platzeo-reservations' ) ), 403 );
		}

		$key = isset( $_POST['api_key'] ) ? sanitize_text_field( wp_unslash( $_POST['api_key'] ) ) : '';

		if ( empty( $key ) ) {
			wp_send_json_error( array( 'message' => __( 'Bitte geben Sie einen API-Schlüssel ein.', 'platzeo-reservations' ) ) );
		}

		$result = $this->auth->connect_api_key( $key );

		if ( is_wp_error( $result ) ) {
			wp_send_json_error( array( 'message' => $result->get_error_message() ) );
		}

		wp_send_json_success( array( 'message' => __( 'Erfolgreich verbunden.', 'platzeo-reservations' ) ) );
	}

	/**
	 * AJAX: Disconnect from the platform.
	 */
	public function ajax_disconnect(): void {
		check_ajax_referer( self::NONCE_ACTION, 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => __( 'Zugriff verweigert.', 'platzeo-reservations' ) ), 403 );
		}

		$this->auth->disconnect();

		wp_send_json_success( array( 'message' => __( 'Verbindung getrennt.', 'platzeo-reservations' ) ) );
	}

	/**
	 * AJAX: Generate and return the OAuth URL.
	 */
	public function ajax_get_oauth_url(): void {
		check_ajax_referer( self::NONCE_ACTION, 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => __( 'Zugriff verweigert.', 'platzeo-reservations' ) ), 403 );
		}

		$url = $this->auth->get_oauth_url();

		wp_send_json_success( array( 'url' => $url ) );
	}
}
