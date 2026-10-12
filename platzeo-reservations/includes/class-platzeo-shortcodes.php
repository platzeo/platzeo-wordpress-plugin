<?php
/**
 * Shortcode registrations for platzeo Reservations.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class platzeo_Shortcodes
 *
 * Registers the four public shortcodes and delegates rendering to the
 * Embed, Modal and API helpers.
 */
class platzeo_Shortcodes {

	private platzeo_Auth  $auth;
	private platzeo_Api   $api;
	private platzeo_Cache $cache;
	private platzeo_Embed $embed;
	private platzeo_Modal $modal;

	/**
	 * Whether the button inline CSS has already been output.
	 *
	 * @var bool
	 */
	private bool $button_css_rendered = false;

	/**
	 * Whether the availability inline CSS has already been output.
	 *
	 * @var bool
	 */
	private bool $availability_css_rendered = false;

	/**
	 * Whether the info inline CSS has already been output.
	 *
	 * @var bool
	 */
	private bool $info_css_rendered = false;

	/**
	 * Whether a link to the form on this page was rendered.
	 *
	 * @var bool
	 */
	private bool $form_link_used = false;

	/**
	 * Constructor - stores dependencies and registers shortcodes.
	 */
	public function __construct(
		platzeo_Auth  $auth,
		platzeo_Api   $api,
		platzeo_Cache $cache,
		platzeo_Embed $embed,
		platzeo_Modal $modal
	) {
		$this->auth  = $auth;
		$this->api   = $api;
		$this->cache = $cache;
		$this->embed = $embed;
		$this->modal = $modal;

		add_action( 'init', array( $this, 'register' ) );
	}

	/**
	 * Register all four shortcodes.
	 *
	 * @return void
	 */
	public function register(): void {
		add_shortcode( 'platzeo',              array( $this, 'shortcode_booking_form' ) );
		add_shortcode( 'platzeo_button',       array( $this, 'shortcode_booking_button' ) );
		add_shortcode( 'platzeo_availability', array( $this, 'shortcode_availability' ) );
		add_shortcode( 'platzeo_info',         array( $this, 'shortcode_info' ) );
	}

	/* ------------------------------------------------------------------
	 * Helpers
	 * ----------------------------------------------------------------*/

	/**
	 * Retrieve the saved plugin settings merged with sensible defaults.
	 *
	 * @return array
	 */
	private function get_settings(): array {
		$saved = get_option( 'platzeo_settings', array() );

		return wp_parse_args( is_array( $saved ) ? $saved : array(), platzeo_Settings::defaults() );
	}

	/**
	 * Whether the output is for somebody who edits the site (the block editor
	 * preview and a logged-in editor on the front end are both signed in).
	 * Only they get hints such as "not connected"; guests get nothing. Being
	 * a REST request is not enough: `content.rendered` of a public page is
	 * read by anybody.
	 */
	private function is_editor_context(): bool {
		return current_user_can( 'edit_posts' );
	}

	/**
	 * A hint for editors, never shown to guests.
	 *
	 * @param string $html Message (already escaped; may contain a link).
	 * @return string
	 */
	private function editor_notice( string $html ): string {
		if ( ! $this->is_editor_context() ) {
			return '';
		}

		return '<div class="platzeo-notice" style="padding:12px 16px;background:#fff8e5;border-left:4px solid #dba617;color:#1d2327;font-size:14px;line-height:1.5;">' . $html . '</div>';
	}

	/**
	 * Hint when neither the shortcode nor the settings name a restaurant.
	 */
	private function no_restaurant_notice(): string {
		return $this->editor_notice(
			sprintf(
				/* translators: %s: link to the plugin settings */
				esc_html__( 'platzeo: Es ist kein Restaurant gewählt. Bitte wählen Sie in den %s ein Standard-Restaurant oder geben Sie das Attribut „restaurant“ an. (Dieser Hinweis ist nur für angemeldete Redakteure sichtbar.)', 'platzeo-reservations' ),
				'<a href="' . esc_url( admin_url( 'options-general.php?page=platzeo-reservations' ) ) . '">' . esc_html__( 'Einstellungen', 'platzeo-reservations' ) . '</a>'
			)
		);
	}

	/**
	 * The restaurant's primary colour from the platzeo dashboard, if the
	 * connection covers that restaurant (cached restaurant list).
	 *
	 * @param string $slug Restaurant slug.
	 * @return string Hex colour or ''.
	 */
	private function restaurant_primary( string $slug ): string {
		if ( ! $this->auth->is_connected() ) {
			return '';
		}

		$restaurants = $this->api->get_restaurants();
		if ( is_wp_error( $restaurants ) || ! is_array( $restaurants ) ) {
			return '';
		}
		foreach ( $restaurants as $r ) {
			if ( is_array( $r ) && ( $r['slug'] ?? '' ) === $slug && ! empty( $r['primaryColor'] ) && is_string( $r['primaryColor'] ) ) {
				return (string) sanitize_hex_color( $r['primaryColor'] );
			}
		}

		return '';
	}

	/**
	 * Theme class for the server-rendered cards (availability, info).
	 * An empty value (as in the dashboard) renders light.
	 *
	 * @param mixed $theme Raw attribute.
	 */
	private function card_theme( $theme ): string {
		return in_array( $theme, array( 'light', 'dark', 'auto' ), true ) ? $theme : 'light';
	}

	/**
	 * Resolve the restaurant slug from shortcode attributes.
	 *
	 * Falls back to the slug stored in plugin settings.
	 *
	 * @param array $atts Shortcode attributes.
	 * @return string
	 */
	private function resolve_slug( array $atts ): string {
		if ( ! empty( $atts['restaurant'] ) ) {
			return sanitize_title( $atts['restaurant'] );
		}

		$settings = $this->get_settings();

		return sanitize_title( $settings['default_restaurant'] );
	}

	/**
	 * The restaurant has a new address in platzeo: follow it.
	 *
	 * The API answers 404 for the old slug. When the block or shortcode uses
	 * the default restaurant, the default is read again from the connection
	 * (which is for exactly one restaurant) and the new slug is returned. Asked
	 * at most once in ten minutes, so a restaurant the connection does not
	 * cover costs no call per page view.
	 *
	 * @param array  $atts  Shortcode attributes (after shortcode_atts).
	 * @param string $slug  Slug that was asked for.
	 * @param mixed  $error Result of the API call.
	 * @return string The new slug, or '' when there is nothing to follow.
	 */
	private function follow_new_address( array $atts, string $slug, $error ): string {
		if ( ! empty( $atts['restaurant'] ) || 404 !== platzeo_Api::error_status( $error ) ) {
			return '';
		}
		if ( false !== $this->cache->get( 'slug_check' ) ) {
			return '';
		}
		$this->cache->set( 'slug_check', 1, 10 * MINUTE_IN_SECONDS );

		if ( ! $this->auth->sync_default_restaurant() ) {
			return '';
		}

		$new = $this->resolve_slug( $atts );
		if ( $new === $slug ) {
			return '';
		}

		// Told to the administrator on the next view of the settings page.
		update_option( 'platzeo_restaurant_moved', array( 'from' => $slug, 'to' => $new ), false );

		return $new;
	}

	/**
	 * Address and attributes of a link that leads to the booking form.
	 *
	 * form:  the form on this page; the overlay when the page has none
	 *        (decided in the footer, see maybe_enqueue_modal_for_chips()).
	 * modal: the overlay.
	 * page:  the booking page in a new tab.
	 * Without JavaScript "modal" leads to the booking page.
	 *
	 * @param string $link_to form | modal | page.
	 * @param string $slug    Restaurant slug.
	 * @param string $theme   light | dark | auto | ''.
	 * @param string $lang    de | en | ''.
	 * @return array{0:string,1:string} href and extra attributes (escaped).
	 */
	private function booking_link( string $link_to, string $slug, string $theme, string $lang ): array {
		$booking_page = platzeo_api_base() . '/' . rawurlencode( $slug );
		$theme        = in_array( $theme, array( 'light', 'dark', 'auto' ), true ) ? $theme : '';
		$lang         = in_array( $lang, array( 'de', 'en' ), true ) ? $lang : '';
		$target       = ' data-slug="' . esc_attr( $slug ) . '" data-theme="' . esc_attr( $theme ) . '" data-lang="' . esc_attr( $lang ) . '"';

		if ( 'modal' === $link_to ) {
			$this->modal->enqueue();

			return array( $booking_page, ' data-action="open-modal"' . $target );
		}
		if ( 'page' === $link_to ) {
			return array( $booking_page, ' target="_blank" rel="noopener noreferrer"' );
		}

		if ( ! $this->form_link_used ) {
			$this->form_link_used = true;
			add_action( 'wp_footer', array( $this, 'maybe_enqueue_modal_for_chips' ), 1 );
		}

		return array( '#platzeo-booking', ' data-action="open-form"' . $target );
	}

	/**
	 * A link to "the form on this page" on a page without a form (a strip of
	 * free times on the home page): open the overlay instead of jumping to an
	 * anchor that does not exist. Runs in the footer, when every form of the
	 * page has been rendered.
	 */
	public function maybe_enqueue_modal_for_chips(): void {
		if ( ! $this->embed->has_anchor() ) {
			$this->modal->enqueue();
		}
	}

	/**
	 * Check connection status.  Returns an admin notice when inside the
	 * editor context, or an empty string on the public front-end.
	 *
	 * @return string|null HTML string if disconnected, null if connected.
	 */
	private function check_connection(): ?string {
		if ( $this->auth->is_connected() ) {
			return null;
		}

		// Editors get a hint; guests get nothing.
		return $this->editor_notice(
			sprintf(
				/* translators: %s: link to the plugin settings */
				esc_html__( 'platzeo ist nicht verbunden. Bitte verbinden Sie Ihr Konto in den %s. (Dieser Hinweis ist nur für angemeldete Redakteure sichtbar.)', 'platzeo-reservations' ),
				'<a href="' . esc_url( admin_url( 'options-general.php?page=platzeo-reservations' ) ) . '">' . esc_html__( 'Einstellungen', 'platzeo-reservations' ) . '</a>'
			)
		);
	}

	/* ------------------------------------------------------------------
	 * [platzeo] - Booking form
	 * ----------------------------------------------------------------*/

	/**
	 * Render the booking-form shortcode.
	 *
	 * Attributes:
	 *   restaurant  slug (falls back to the default restaurant)
	 *   mode        iframe (default) | native
	 *   theme       light | dark | auto        (both modes)
	 *   lang        de | en                    (both modes)
	 *   compact     hide the hero              (both modes)
	 *   seamless    no outer card              (both modes)
	 *   primary     hex colour override        (both modes)
	 *   height      initial min-height in px   (iframe mode only)
	 *   sections    activities | events | all: what follows the table form
	 *               (always rendered as an iframe, see platzeo_Embed)
	 *
	 * @param array|string $atts Shortcode attributes.
	 * @return string
	 */
	public function shortcode_booking_form( $atts ): string {
		$settings = $this->get_settings();

		$atts = shortcode_atts(
			array(
				'restaurant' => '',
				'mode'       => 'iframe',
				'theme'      => $settings['theme'],
				'lang'       => $settings['language'],
				'compact'    => ! empty( $settings['compact'] ),
				'seamless'   => false,
				'primary'    => $settings['primary_color'],
				'height'     => ! empty( $settings['min_height'] ) ? absint( $settings['min_height'] ) : 600,
				'sections'   => '',
			),
			$atts,
			'platzeo'
		);

		$slug = $this->resolve_slug( $atts );

		if ( '' === $slug ) {
			return $this->no_restaurant_notice();
		}

		$mode = in_array( $atts['mode'], array( 'iframe', 'native' ), true ) ? $atts['mode'] : 'iframe';

		// The stored name belongs to the default restaurant only.
		$is_default = sanitize_title( (string) $settings['default_restaurant'] ) === $slug;

		return $this->embed->render(
			array(
				'slug'            => $slug,
				'mode'            => $mode,
				'theme'           => $atts['theme'],
				'lang'            => $atts['lang'],
				'compact'         => $atts['compact'],
				'seamless'        => $atts['seamless'],
				'primary'         => $atts['primary'],
				'height'          => $atts['height'],
				'sections'        => $atts['sections'],
				'restaurant_name' => $is_default ? $settings['restaurant_name'] : '',
			)
		);
	}

	/* ------------------------------------------------------------------
	 * [platzeo_button] - Booking button
	 * ----------------------------------------------------------------*/

	/**
	 * Render the booking-button shortcode.
	 *
	 * @param array|string $atts Shortcode attributes.
	 * @return string
	 */
	public function shortcode_booking_button( $atts ): string {
		// No connection needed: the button opens the public booking page of the
		// restaurant. A website must not lose its "reserve" button because the
		// connection ended (for example after a password change in platzeo).
		$settings = $this->get_settings();

		$atts = shortcode_atts(
			array(
				'restaurant' => '',
				'label'      => __( 'Tisch reservieren', 'platzeo-reservations' ),
				'style'      => 'filled',
				'size'       => 'medium',
				'color'      => $settings['primary_color'],
				'theme'      => $settings['theme'],
				'lang'       => $settings['language'],
				'compact'    => true,
				'alignment'  => 'center',
			),
			$atts,
			'platzeo_button'
		);

		$slug = $this->resolve_slug( $atts );

		if ( '' === $slug ) {
			return $this->no_restaurant_notice();
		}

		// Sanitise individual values.
		$style     = in_array( $atts['style'], array( 'filled', 'outlined', 'text' ), true ) ? $atts['style'] : 'filled';
		$size      = in_array( $atts['size'], array( 'small', 'medium', 'large' ), true ) ? $atts['size'] : 'medium';
		$alignment = in_array( $atts['alignment'], array( 'left', 'center', 'right' ), true ) ? $atts['alignment'] : 'center';
		// Empty theme / language = as set in the platzeo dashboard.
		$theme     = in_array( $atts['theme'], array( 'light', 'dark', 'auto' ), true ) ? $atts['theme'] : '';
		$lang      = in_array( $atts['lang'], array( 'de', 'en' ), true ) ? $atts['lang'] : '';
		$compact   = filter_var( $atts['compact'], FILTER_VALIDATE_BOOLEAN );
		$color     = is_string( $atts['color'] ) && '' !== $atts['color'] ? (string) sanitize_hex_color( $atts['color'] ) : '';
		$label     = sanitize_text_field( $atts['label'] );
		if ( '' === $label ) {
			$label = __( 'Tisch reservieren', 'platzeo-reservations' );
		}

		// Ensure modal will be on the page.
		$this->modal->enqueue();

		// The colour the button is painted in: attribute, plugin setting, else
		// the restaurant's colour from the dashboard. Only an explicit colour is
		// passed on to the form in the overlay (data-primary).
		$paint = $color ? $color : $this->restaurant_primary( $slug );

		$inline_style = '';
		if ( $paint ) {
			if ( 'filled' === $style ) {
				// Dark text on a light colour, white on a dark one.
				$hex   = ltrim( $paint, '#' );
				$hex   = 3 === strlen( $hex ) ? $hex[0] . $hex[0] . $hex[1] . $hex[1] . $hex[2] . $hex[2] : $hex;
				$light = ( 0.299 * hexdec( substr( $hex, 0, 2 ) ) + 0.587 * hexdec( substr( $hex, 2, 2 ) ) + 0.114 * hexdec( substr( $hex, 4, 2 ) ) ) > 160;

				$inline_style = 'background-color:' . $paint . ';border-color:' . $paint . ';color:' . ( $light ? '#1a1a1a' : '#ffffff' ) . ';';
			} elseif ( 'outlined' === $style ) {
				$inline_style = 'border-color:' . $paint . ';color:' . $paint . ';';
			} else {
				$inline_style = 'color:' . $paint . ';';
			}
		}

		$css = '';
		if ( ! $this->button_css_rendered ) {
			$this->button_css_rendered = true;
			$css = $this->get_button_css();
		}

		$align_map = array(
			'left'   => 'flex-start',
			'center' => 'center',
			'right'  => 'flex-end',
		);

		ob_start();

		if ( $css ) {
			echo '<style id="platzeo-button-css">' . $css . '</style>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static CSS.
		}
		?>
		<div class="platzeo-booking-btn-wrap" style="display:flex;justify-content:<?php echo esc_attr( $align_map[ $alignment ] ); ?>;">
			<button
				type="button"
				class="platzeo-booking-btn platzeo-booking-btn--<?php echo esc_attr( $style ); ?> platzeo-booking-btn--<?php echo esc_attr( $size ); ?>"
				data-slug="<?php echo esc_attr( $slug ); ?>"
				data-theme="<?php echo esc_attr( $theme ); ?>"
				data-lang="<?php echo esc_attr( $lang ); ?>"
				data-primary="<?php echo esc_attr( $color ); ?>"
				data-compact="<?php echo $compact ? '1' : '0'; ?>"
				aria-haspopup="dialog"
				<?php if ( $inline_style ) : ?>
					style="<?php echo esc_attr( $inline_style ); ?>"
				<?php endif; ?>
			><?php echo esc_html( $label ); ?></button>
		</div>
		<?php

		return ob_get_clean();
	}

	/**
	 * Return the button inline CSS (3 styles x 3 sizes).
	 *
	 * @return string
	 */
	private function get_button_css(): string {
		return '
			.platzeo-booking-btn-wrap .platzeo-booking-btn {
				display: inline-flex;
				-webkit-appearance: none;
				appearance: none;
				margin: 0;
				min-height: 44px;
				letter-spacing: normal;
				text-transform: none;
				box-shadow: none;
				align-items: center;
				justify-content: center;
				font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif;
				font-weight: 600;
				border-radius: 8px;
				cursor: pointer;
				transition: background 0.15s, color 0.15s, border-color 0.15s, box-shadow 0.15s;
				text-decoration: none;
				line-height: 1.2;
				white-space: nowrap;
			}
			/* Sizes */
			.platzeo-booking-btn-wrap .platzeo-booking-btn--small  { padding: 8px 16px;  font-size: 13px; border-radius: 6px; }
			.platzeo-booking-btn-wrap .platzeo-booking-btn--medium { padding: 12px 24px; font-size: 15px; border-radius: 8px; }
			.platzeo-booking-btn-wrap .platzeo-booking-btn--large  { padding: 16px 32px; font-size: 17px; border-radius: 10px; }
			/* Filled */
			.platzeo-booking-btn-wrap .platzeo-booking-btn--filled {
				background: #14422b;
				color: #fff;
				border: 2px solid #14422b;
			}
			.platzeo-booking-btn-wrap .platzeo-booking-btn--filled:hover {
				filter: brightness(1.1);
				box-shadow: 0 2px 8px rgba(0,0,0,0.15);
			}
			/* Outlined */
			.platzeo-booking-btn-wrap .platzeo-booking-btn--outlined {
				background: transparent;
				color: #14422b;
				border: 2px solid #14422b;
			}
			.platzeo-booking-btn-wrap .platzeo-booking-btn--outlined:hover {
				background: rgba(20,66,43,0.06);
			}
			/* Text */
			.platzeo-booking-btn-wrap .platzeo-booking-btn--text {
				background: transparent;
				color: #14422b;
				border: 2px solid transparent;
				text-decoration: underline;
				text-underline-offset: 3px;
			}
			.platzeo-booking-btn-wrap .platzeo-booking-btn--text:hover {
				background: rgba(20,66,43,0.06);
			}
			.platzeo-booking-btn-wrap .platzeo-booking-btn:focus-visible {
				outline: 2px solid currentColor;
				outline-offset: 2px;
			}
		';
	}

	/* ------------------------------------------------------------------
	 * [platzeo_availability] - Availability teaser
	 * ----------------------------------------------------------------*/

	/**
	 * Render the availability-teaser shortcode.
	 *
	 * @param array|string $atts Shortcode attributes.
	 * @return string
	 */
	public function shortcode_availability( $atts ): string {
		$notice = $this->check_connection();
		if ( null !== $notice ) {
			return $notice;
		}

		$settings = $this->get_settings();

		$atts = shortcode_atts(
			array(
				'restaurant'       => '',
				'count'            => 3,
				'show_date'        => true,
				'show_guest_count' => false,
				'link_to'          => 'form',
				'theme'            => $settings['theme'],
			),
			$atts,
			'platzeo_availability'
		);

		$slug = $this->resolve_slug( $atts );

		if ( '' === $slug ) {
			return $this->no_restaurant_notice();
		}

		$count            = max( 1, min( 10, absint( $atts['count'] ) ) );
		$show_date        = filter_var( $atts['show_date'], FILTER_VALIDATE_BOOLEAN );
		$show_guest_count = filter_var( $atts['show_guest_count'], FILTER_VALIDATE_BOOLEAN );
		$link_to          = in_array( $atts['link_to'], array( 'form', 'modal', 'page' ), true ) ? $atts['link_to'] : 'form';
		$theme            = $this->card_theme( $atts['theme'] );

		// Cached for five minutes by the API client.
		$result = $this->api->get_availability( $slug, $count );

		if ( is_wp_error( $result ) ) {
			$new_slug = $this->follow_new_address( $atts, $slug, $result );
			if ( '' !== $new_slug ) {
				$slug   = $new_slug;
				$result = $this->api->get_availability( $slug, $count );
			}
		}

		$css = '';
		if ( ! $this->availability_css_rendered ) {
			$this->availability_css_rendered = true;
			$css = $this->get_availability_css();
		}

		if ( is_wp_error( $result ) ) {
			// Not "no free dates": that would be a wrong statement to guests
			// while the platform is unreachable or the restaurant is another
			// one than the connected. Guests get one plain link to the booking
			// form in place of the times, editors also see the reason.
			$notice = $this->editor_notice(
				sprintf(
					/* translators: %s: error message of the platzeo API */
					esc_html__( 'platzeo Verfügbarkeit: Die freien Termine konnten nicht geladen werden (%s). Hinweis: Eine Verbindung gilt für genau ein Restaurant. (Nur für angemeldete Redakteure sichtbar.)', 'platzeo-reservations' ),
					esc_html( $result->get_error_message() )
				)
			);

			list( $href, $extra_attrs ) = $this->booking_link( $link_to, $slug, (string) $atts['theme'], (string) $settings['language'] );

			return $notice
				. ( $css ? '<style id="platzeo-availability-css">' . $css . '</style>' : '' )
				. '<div class="platzeo-availability platzeo-availability--' . esc_attr( $theme ) . ' platzeo-availability--fallback"><div class="platzeo-availability__slots">'
				. '<a class="platzeo-availability__slot" href="' . esc_url( $href ) . '"' . $extra_attrs . '><span class="platzeo-availability__time">' . esc_html__( 'Tisch reservieren', 'platzeo-reservations' ) . '</span></a>'
				. '</div></div>';
		}

		// The v1 endpoint returns { slots: [ { date, time, maxGuests, request } ], bookingOpen }.
		$slots = isset( $result['slots'] ) && is_array( $result['slots'] ) ? $result['slots'] : array();

		ob_start();

		if ( $css ) {
			echo '<style id="platzeo-availability-css">' . $css . '</style>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static CSS.
		}

		// Fallback message when no slots are available.
		if ( empty( $slots ) ) {
			?>
			<div class="platzeo-availability platzeo-availability--<?php echo esc_attr( $theme ); ?>">
				<p class="platzeo-availability__empty"><?php esc_html_e( 'In den nächsten Tagen ist online kein Termin frei.', 'platzeo-reservations' ); ?></p>
			</div>
			<?php
			return ob_get_clean();
		}

		$today    = wp_date( 'Y-m-d' );
		$tomorrow = wp_date( 'Y-m-d', time() + DAY_IN_SECONDS );
		// The party size the times are for (the API says it; 2 by default).
		$party = isset( $result['partySize'] ) ? absint( $result['partySize'] ) : 0;
		$party = $party > 0 ? $party : 2;

		// Where a chip leads (see booking_link()).
		list( $href, $extra_attrs ) = $this->booking_link( $link_to, $slug, (string) $atts['theme'], (string) $settings['language'] );
		?>
		<div class="platzeo-availability platzeo-availability--<?php echo esc_attr( $theme ); ?>">
			<p class="platzeo-availability__heading"><?php esc_html_e( 'Nächste freie Termine', 'platzeo-reservations' ); ?></p>
			<div class="platzeo-availability__slots">
				<?php foreach ( $slots as $slot ) :
					if ( ! is_array( $slot ) ) {
						continue;
					}
					$date_str = isset( $slot['date'] ) ? sanitize_text_field( $slot['date'] ) : '';
					$time_str = isset( $slot['time'] ) ? sanitize_text_field( $slot['time'] ) : '';
					$guests   = isset( $slot['maxGuests'] ) ? absint( $slot['maxGuests'] ) : 0;

					// "Heute" / "Morgen", else the site's date format (API sends YYYY-MM-DD).
					if ( $date_str === $today ) {
						$date_label = __( 'Heute', 'platzeo-reservations' );
					} elseif ( $date_str === $tomorrow ) {
						$date_label = __( 'Morgen', 'platzeo-reservations' );
					} else {
						$date_obj   = '' !== $date_str ? date_create_immutable( $date_str . ' 12:00:00', wp_timezone() ) : false;
						$date_label = $date_obj ? wp_date( get_option( 'date_format' ), $date_obj->getTimestamp() ) : $date_str;
					}
				?>
					<a
						class="platzeo-availability__slot"
						href="<?php echo esc_url( $href ); ?>"
						data-date="<?php echo esc_attr( $date_str ); ?>"
						data-time="<?php echo esc_attr( $time_str ); ?>"
						data-party="<?php echo esc_attr( (string) $party ); ?>"
						<?php echo $extra_attrs; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built with esc_attr above. ?>
					>
						<?php if ( $show_date && $date_str ) : ?>
							<span class="platzeo-availability__date"><?php echo esc_html( $date_label ); ?></span>
						<?php endif; ?>
						<span class="platzeo-availability__time"><?php echo esc_html( $time_str ); ?></span>
						<?php if ( $show_guest_count && $guests ) : ?>
							<span class="platzeo-availability__guests">
								<?php
								/* translators: %d: largest party size bookable at that time */
								echo esc_html( sprintf( _n( 'bis %d Gast', 'bis %d Gäste', $guests, 'platzeo-reservations' ), $guests ) );
								?>
							</span>
						<?php endif; ?>
					</a>
				<?php endforeach; ?>
			</div>
		</div>
		<?php

		return ob_get_clean();
	}

	/**
	 * Return the availability inline CSS.
	 *
	 * @return string
	 */
	private function get_availability_css(): string {
		return '
			.platzeo-availability {
				font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif;
			}
			.platzeo-availability__heading {
				font-weight: 600;
				font-size: 15px;
				margin: 0 0 10px;
			}
			.platzeo-availability__empty {
				font-size: 14px;
				color: #6b7280;
				margin: 0;
			}
			.platzeo-availability__slots {
				display: flex;
				flex-wrap: wrap;
				gap: 8px;
			}
			.platzeo-availability__slot {
				display: inline-flex;
				align-items: center;
				gap: 6px;
				padding: 8px 14px;
				border-radius: 999px;
				background: #f3f4f6;
				color: #1f2937;
				font-size: 14px;
				font-weight: 500;
				text-decoration: none;
				transition: background 0.15s, box-shadow 0.15s;
				white-space: nowrap;
			}
			.platzeo-availability__slot:hover {
				background: #e5e7eb;
				box-shadow: 0 1px 4px rgba(0,0,0,0.08);
			}
			.platzeo-availability__date {
				color: #4b5563;
			}
			.platzeo-availability__time {
				font-weight: 600;
			}
			.platzeo-availability__guests {
				font-size: 12px;
				color: #4b5563;
			}
			.platzeo-availability--dark .platzeo-availability__guests {
				color: #d1d5db;
			}
			.platzeo-availability__slot:focus-visible {
				outline: 2px solid currentColor;
				outline-offset: 2px;
			}
			/* Dark theme overrides */
			.platzeo-availability--dark .platzeo-availability__slot {
				background: #374151;
				color: #f9fafb;
			}
			.platzeo-availability--dark .platzeo-availability__slot:hover {
				background: #4b5563;
			}
			.platzeo-availability--dark .platzeo-availability__date {
				color: #d1d5db;
			}
			.platzeo-availability--dark .platzeo-availability__empty {
				color: #9ca3af;
			}
		';
	}

	/* ------------------------------------------------------------------
	 * [platzeo_info] - Restaurant info card
	 * ----------------------------------------------------------------*/

	/**
	 * Render the restaurant-info shortcode.
	 *
	 * @param array|string $atts Shortcode attributes.
	 * @return string
	 */
	public function shortcode_info( $atts ): string {
		$notice = $this->check_connection();
		if ( null !== $notice ) {
			return $notice;
		}

		$settings = $this->get_settings();

		$atts = shortcode_atts(
			array(
				'restaurant'   => '',
				'show_name'    => true,
				'show_address' => true,
				'show_phone'   => true,
				'show_hours'   => true,
				'show_cuisine' => false,
				'layout'       => 'card',
				'theme'        => $settings['theme'],
			),
			$atts,
			'platzeo_info'
		);

		$slug = $this->resolve_slug( $atts );

		if ( '' === $slug ) {
			return $this->no_restaurant_notice();
		}

		$show_name    = filter_var( $atts['show_name'], FILTER_VALIDATE_BOOLEAN );
		$show_address = filter_var( $atts['show_address'], FILTER_VALIDATE_BOOLEAN );
		$show_phone   = filter_var( $atts['show_phone'], FILTER_VALIDATE_BOOLEAN );
		$show_hours   = filter_var( $atts['show_hours'], FILTER_VALIDATE_BOOLEAN );
		$show_cuisine = filter_var( $atts['show_cuisine'], FILTER_VALIDATE_BOOLEAN );
		$layout       = in_array( $atts['layout'], array( 'card', 'inline', 'compact' ), true ) ? $atts['layout'] : 'card';
		$theme        = $this->card_theme( $atts['theme'] );

		// Cached for an hour by the API client.
		$info = $this->api->get_restaurant_info( $slug );

		if ( is_wp_error( $info ) ) {
			$new_slug = $this->follow_new_address( $atts, $slug, $info );
			if ( '' !== $new_slug ) {
				$slug = $new_slug;
				$info = $this->api->get_restaurant_info( $slug );
			}
		}

		$notice = '';
		if ( is_wp_error( $info ) ) {
			$notice = $this->editor_notice(
				sprintf(
					/* translators: %s: error message of the platzeo API */
					esc_html__( 'platzeo Restaurant-Info: Die Daten konnten nicht geladen werden (%s). Hinweis: Eine Verbindung gilt für genau ein Restaurant. (Nur für angemeldete Redakteure sichtbar.)', 'platzeo-reservations' ),
					esc_html( $info->get_error_message() )
				)
			);

			// While platzeo cannot be asked (no answer, a server error, too many
			// calls) the card shows what the last successful call returned, at
			// most a week old. Not when the API refuses the restaurant or the
			// credentials: then nothing is shown to guests.
			$status = platzeo_Api::error_status( $info );
			$info   = in_array( $status, array( 401, 403, 404 ), true ) ? null : $this->api->get_last_restaurant_info( $slug );
			if ( null === $info ) {
				return $notice;
			}
		}

		if ( empty( $info ) || ! is_array( $info ) ) {
			return '';
		}

		$css = '';
		if ( ! $this->info_css_rendered ) {
			$this->info_css_rendered = true;
			$css = $this->get_info_css();
		}

		ob_start();

		echo $notice; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built by editor_notice().

		if ( $css ) {
			echo '<style id="platzeo-info-css">' . $css . '</style>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static CSS.
		}
		?>
		<div class="platzeo-info platzeo-info--<?php echo esc_attr( $layout ); ?> platzeo-info--<?php echo esc_attr( $theme ); ?>">

			<?php if ( $show_name && ! empty( $info['name'] ) ) : ?>
				<h3 class="platzeo-info__name"><?php echo esc_html( $info['name'] ); ?></h3>
			<?php endif; ?>

			<?php if ( $show_address && ! empty( $info['address'] ) ) :
				$address = sanitize_text_field( $info['address'] );
				$maps_url = 'https://www.google.com/maps/search/' . rawurlencode( $address );
			?>
				<p class="platzeo-info__address">
					<a href="<?php echo esc_url( $maps_url ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $address ); ?></a>
				</p>
			<?php endif; ?>

			<?php if ( $show_phone && ! empty( $info['phone'] ) ) :
				$phone     = sanitize_text_field( $info['phone'] );
				$phone_raw = preg_replace( '/[^\d+]/', '', $phone );
			?>
				<p class="platzeo-info__phone">
					<a href="<?php echo esc_url( 'tel:' . $phone_raw ); ?>"><?php echo esc_html( $phone ); ?></a>
				</p>
			<?php endif; ?>

			<?php if ( $show_hours && ! empty( $info['hours'] ) && is_array( $info['hours'] ) ) :
				$day_names = array(
					'monday'    => __( 'Montag', 'platzeo-reservations' ),
					'tuesday'   => __( 'Dienstag', 'platzeo-reservations' ),
					'wednesday' => __( 'Mittwoch', 'platzeo-reservations' ),
					'thursday'  => __( 'Donnerstag', 'platzeo-reservations' ),
					'friday'    => __( 'Freitag', 'platzeo-reservations' ),
					'saturday'  => __( 'Samstag', 'platzeo-reservations' ),
					'sunday'    => __( 'Sonntag', 'platzeo-reservations' ),
				);

				// Today in the site's time zone (gmdate was a day off around midnight).
				$day_keys  = array_keys( $day_names );
				$today_key = $day_keys[ ( (int) wp_date( 'N' ) ) - 1 ];
			?>
				<table class="platzeo-info__hours">
					<caption class="screen-reader-text"><?php esc_html_e( 'Öffnungszeiten', 'platzeo-reservations' ); ?></caption>
					<?php foreach ( $info['hours'] as $day_key => $times ) :
						$day_key   = sanitize_key( $day_key );
						$day_label = isset( $day_names[ $day_key ] ) ? $day_names[ $day_key ] : esc_html( ucfirst( $day_key ) );
						$is_today  = ( $day_key === $today_key );
						$times_str = is_array( $times ) ? implode( ', ', array_map( 'sanitize_text_field', $times ) ) : sanitize_text_field( (string) $times );
						// A closed day: German from a platform without the language
						// parameter, else in the language asked for.
						if ( 'Geschlossen' === $times_str || 'Closed' === $times_str ) {
							$times_str = __( 'Geschlossen', 'platzeo-reservations' );
						}
					?>
						<tr<?php if ( $is_today ) : ?> class="platzeo-info__hours--today"<?php endif; ?>>
							<th scope="row" class="platzeo-info__hours-day"><?php echo esc_html( $day_label ); ?></th>
							<td class="platzeo-info__hours-time"><?php echo esc_html( $times_str ); ?></td>
						</tr>
					<?php endforeach; ?>
				</table>
			<?php endif; ?>

			<?php if ( $show_cuisine && ! empty( $info['cuisine'] ) && is_array( $info['cuisine'] ) ) : ?>
				<div class="platzeo-info__cuisine">
					<?php foreach ( $info['cuisine'] as $tag ) : ?>
						<span class="platzeo-info__cuisine-tag"><?php echo esc_html( sanitize_text_field( $tag ) ); ?></span>
					<?php endforeach; ?>
				</div>
			<?php endif; ?>

		</div>
		<?php

		return ob_get_clean();
	}

	/**
	 * Return the info card inline CSS (card / inline / compact layouts).
	 *
	 * @return string
	 */
	private function get_info_css(): string {
		return '
			.platzeo-info {
				font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif;
				font-size: 14px;
				line-height: 1.5;
				color: #1f2937;
			}
			/* Card layout */
			.platzeo-info--card {
				background: #fff;
				border: 1px solid #e5e7eb;
				border-radius: 12px;
				padding: 20px 24px;
				max-width: 420px;
				box-shadow: 0 1px 3px rgba(0,0,0,0.06);
			}
			/* Inline layout */
			.platzeo-info--inline {
				display: flex;
				flex-wrap: wrap;
				align-items: baseline;
				gap: 8px 16px;
			}
			.platzeo-info--inline .platzeo-info__name {
				margin: 0;
			}
			.platzeo-info--inline .platzeo-info__address,
			.platzeo-info--inline .platzeo-info__phone {
				margin: 0;
			}
			/* Compact layout */
			.platzeo-info--compact {
				font-size: 13px;
			}
			.platzeo-info--compact .platzeo-info__name {
				font-size: 15px;
				margin: 0 0 4px;
			}
			.platzeo-info--compact .platzeo-info__address,
			.platzeo-info--compact .platzeo-info__phone {
				margin: 0 0 2px;
			}
			/* Common children */
			.platzeo-info__name {
				font-size: 18px;
				font-weight: 700;
				margin: 0 0 8px;
			}
			.platzeo-info__address,
			.platzeo-info__phone {
				margin: 0 0 6px;
			}
			.platzeo-info__address a,
			.platzeo-info__phone a {
				color: inherit;
				text-decoration: underline;
				text-decoration-color: #d1d5db;
				text-underline-offset: 2px;
			}
			.platzeo-info__address a:hover,
			.platzeo-info__phone a:hover {
				text-decoration-color: currentColor;
			}
			/* Hours table */
			.platzeo-info__hours {
				width: 100%;
				border-collapse: collapse;
				margin: 10px 0;
				font-size: 13px;
			}
			.platzeo-info__hours td,
			.platzeo-info__hours th {
				padding: 4px 0;
				border: 0;
				text-align: left;
				vertical-align: top;
			}
			.platzeo-info__hours .platzeo-info__hours-day {
				font-weight: 500;
				padding-right: 16px;
				white-space: nowrap;
			}
			.platzeo-info__hours--today {
				font-weight: 700;
			}
			.platzeo-info__hours--today td,
			.platzeo-info__hours--today th {
				font-weight: 700;
			}
			/* Cuisine tags */
			.platzeo-info__cuisine {
				display: flex;
				flex-wrap: wrap;
				gap: 6px;
				margin-top: 10px;
			}
			.platzeo-info__cuisine-tag {
				display: inline-block;
				padding: 3px 10px;
				background: #f3f4f6;
				border-radius: 999px;
				font-size: 12px;
				color: #4b5563;
			}
			/* Dark theme */
			.platzeo-info--dark {
				color: #f9fafb;
			}
			.platzeo-info--dark.platzeo-info--card {
				background: #1f2937;
				border-color: #374151;
			}
			.platzeo-info--dark .platzeo-info__address a,
			.platzeo-info--dark .platzeo-info__phone a {
				text-decoration-color: #4b5563;
			}

			.platzeo-info--dark .platzeo-info__cuisine-tag {
				background: #374151;
				color: #d1d5db;
			}
		';
	}
}
