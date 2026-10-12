<?php
/**
 * Shared rendering for platzeo booking embeds.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class platzeo_Embed
 *
 * Produces the booking form HTML used by the `[platzeo]` shortcode and the
 * booking-form Gutenberg block. Two render modes:
 *
 *  - `iframe` (default since 1.2.0): loads `https://<platform>/<slug>/embed`
 *    in an auto-resizing iframe. Always identical to the hosted booking page.
 *  - `native`: renders the form directly into the page DOM via
 *    js/platzeo-booking.js (no iframe, inherits nothing from the platform CSS).
 *
 * Activities and events (`sections`) exist in the hosted embed only. A form
 * that asks for them is rendered as an iframe, also when `mode="native"` was
 * given: one implementation of those two flows instead of a second, partial
 * one in the native script.
 */
class platzeo_Embed {

	/**
	 * Whether a form on this page already carries the `platzeo-booking` anchor.
	 *
	 * @var bool
	 */
	private bool $anchor_used = false;

	/**
	 * Normalise the raw attribute array shared by both render modes.
	 *
	 * @param array $atts Raw attributes.
	 * @return array{slug:string,theme:string,lang:string,compact:bool,seamless:bool,primary:string,height:int,sections:string,restaurant_name:string}
	 */
	private function normalise( array $atts ): array {
		$slug    = isset( $atts['slug'] ) ? sanitize_title( $atts['slug'] ) : '';
		$theme   = isset( $atts['theme'] ) ? sanitize_key( $atts['theme'] ) : '';
		$lang    = isset( $atts['lang'] ) ? sanitize_key( $atts['lang'] ) : '';
		$primary = isset( $atts['primary'] ) && '' !== $atts['primary'] ? (string) sanitize_hex_color( $atts['primary'] ) : '';
		$height  = isset( $atts['height'] ) ? absint( $atts['height'] ) : 600;

		// Empty theme/lang means "let the restaurant settings decide".
		if ( ! in_array( $theme, array( 'light', 'dark', 'auto' ), true ) ) {
			$theme = '';
		}
		if ( ! in_array( $lang, array( 'de', 'en' ), true ) ) {
			$lang = '';
		}
		if ( $height < 200 ) {
			$height = 200;
		}

		return array(
			'slug'            => $slug,
			'theme'           => $theme,
			'lang'            => $lang,
			'compact'         => isset( $atts['compact'] ) && filter_var( $atts['compact'], FILTER_VALIDATE_BOOLEAN ),
			'seamless'        => isset( $atts['seamless'] ) && filter_var( $atts['seamless'], FILTER_VALIDATE_BOOLEAN ),
			'primary'         => $primary,
			'height'          => $height,
			'sections'        => self::normalise_sections( $atts['sections'] ?? '' ),
			'restaurant_name' => isset( $atts['restaurant_name'] ) ? sanitize_text_field( $atts['restaurant_name'] ) : '',
		);
	}

	/**
	 * Normalise the `sections` attribute to what the embed understands.
	 *
	 * @param mixed $value "activities", "events", both separated by a comma, or "all".
	 * @return string "" | "activities" | "events" | "activities,events"
	 */
	public static function normalise_sections( $value ): string {
		if ( ! is_string( $value ) || '' === trim( $value ) ) {
			return '';
		}

		$names = preg_split( '/[\s,;+]+/', strtolower( $value ), -1, PREG_SPLIT_NO_EMPTY );
		$names = is_array( $names ) ? $names : array();
		$all   = in_array( 'all', $names, true );
		$out   = array();
		if ( $all || in_array( 'activities', $names, true ) ) {
			$out[] = 'activities';
		}
		if ( $all || in_array( 'events', $names, true ) ) {
			$out[] = 'events';
		}

		return implode( ',', $out );
	}

	/**
	 * Accessible title for the widget container / iframe.
	 *
	 * @param string $restaurant_name Restaurant name (may be empty).
	 * @param string $lang            'de' | 'en' | ''.
	 * @return string
	 */
	private function title( string $restaurant_name, string $lang ): string {
		if ( 'en' === $lang ) {
			return $restaurant_name ? sprintf( 'Reservation at %s', $restaurant_name ) : 'Reservation';
		}
		if ( 'de' === $lang ) {
			return $restaurant_name ? sprintf( 'Reservierung bei %s', $restaurant_name ) : 'Reservierung';
		}

		// No language given: the site's language.
		return $restaurant_name
			/* translators: %s: restaurant name */
			? sprintf( __( 'Reservierung bei %s', 'platzeo-reservations' ), $restaurant_name )
			: __( 'Reservierung', 'platzeo-reservations' );
	}

	/**
	 * The first booking form of a page carries `id="platzeo-booking"`, the
	 * target of the availability chips (`link_to="form"`).
	 *
	 * @return string ' id="platzeo-booking"' or ''.
	 */
	private function anchor_attr(): string {
		if ( $this->anchor_used ) {
			return '';
		}
		$this->anchor_used = true;

		return ' id="platzeo-booking"';
	}

	/**
	 * Whether a booking form with the `platzeo-booking` anchor is on this page.
	 */
	public function has_anchor(): bool {
		return $this->anchor_used;
	}

	/**
	 * Render the booking form in the requested mode.
	 *
	 * @param array $atts {
	 *     Embed attributes.
	 *
	 *     @type string $slug            Restaurant slug (required).
	 *     @type string $mode            'iframe' (default) or 'native'.
	 *     @type string $theme           'light' | 'dark' | 'auto' | '' (restaurant setting).
	 *     @type string $lang            'de' | 'en' | '' (restaurant setting).
	 *     @type bool   $compact         Hide the hero (title, logo, welcome text).
	 *     @type bool   $seamless        No outer card / transparent background.
	 *     @type string $primary         Primary brand colour as hex (e.g. #FF5500).
	 *     @type int    $height          Initial min-height in px (iframe mode only).
	 *     @type string $sections        'activities', 'events', both or 'all' (always an iframe).
	 *     @type string $restaurant_name Human-readable restaurant name for screen readers.
	 * }
	 * @return string HTML markup.
	 */
	public function render( array $atts ): string {
		$mode = isset( $atts['mode'] ) ? sanitize_key( $atts['mode'] ) : 'iframe';

		if ( 'native' === $mode && '' === self::normalise_sections( $atts['sections'] ?? '' ) ) {
			return $this->render_native( $atts );
		}

		return $this->render_iframe( $atts );
	}

	/**
	 * Render the native DOM widget (js/platzeo-booking.js).
	 *
	 * @param array $atts Embed attributes (see render()).
	 * @return string HTML markup.
	 */
	public function render_native( array $atts ): string {
		$a = $this->normalise( $atts );

		if ( '' === $a['slug'] ) {
			return '';
		}

		wp_enqueue_style( 'platzeo-booking' );
		wp_enqueue_script( 'platzeo-booking' );

		$widget_id = wp_unique_id( 'platzeo-' );

		$data_attrs = sprintf(
			'data-platzeo-booking data-platzeo-id="%s" data-slug="%s" data-api-base="%s"',
			esc_attr( $widget_id ),
			esc_attr( $a['slug'] ),
			esc_attr( platzeo_api_base() )
		);

		if ( $a['primary'] ) {
			$data_attrs .= sprintf( ' data-primary="%s"', esc_attr( $a['primary'] ) );
		}
		if ( $a['theme'] ) {
			$data_attrs .= sprintf( ' data-theme="%s"', esc_attr( $a['theme'] ) );
		}
		if ( $a['lang'] ) {
			$data_attrs .= sprintf( ' data-lang="%s"', esc_attr( $a['lang'] ) );
		}
		if ( $a['compact'] ) {
			$data_attrs .= ' data-compact="1"';
		}
		if ( $a['seamless'] ) {
			$data_attrs .= ' data-seamless="1"';
		}

		// role="group": the widget is a labelled region that contains the form;
		// role="form" on a container without a submit made screen readers
		// announce an empty form while it loads.
		return sprintf(
			'<div class="platzeo-widget"%s %s role="group" aria-label="%s"><noscript>%s</noscript></div>',
			$this->anchor_attr(),
			$data_attrs,
			esc_attr( $this->title( $a['restaurant_name'], $a['lang'] ) ),
			sprintf(
				'<a href="%s">%s</a>',
				esc_url( platzeo_api_base() . '/' . rawurlencode( $a['slug'] ) ),
				esc_html__( 'Zur Online-Reservierung', 'platzeo-reservations' )
			)
		);
	}

	/**
	 * Render the iframe embed of `/<slug>/embed`.
	 *
	 * Query parameters follow the platform embed contract:
	 *   id, theme, lang, primary, compact=1, seamless=1, sections.
	 * The iframe is resized by js/platzeo-embed.js via `platzeo:resize`
	 * postMessages that echo the `id`.
	 *
	 * @param array $atts Embed attributes (see render()).
	 * @return string HTML markup.
	 */
	public function render_iframe( array $atts ): string {
		$a = $this->normalise( $atts );

		if ( '' === $a['slug'] ) {
			return '';
		}

		$widget_id = wp_unique_id( 'platzeo-' );

		$query = array( 'id' => $widget_id );
		if ( $a['theme'] ) {
			$query['theme'] = $a['theme'];
		}
		if ( $a['lang'] ) {
			$query['lang'] = $a['lang'];
		}
		if ( $a['primary'] ) {
			$query['primary'] = ltrim( $a['primary'], '#' );
		}
		if ( $a['compact'] ) {
			$query['compact'] = '1';
		}
		if ( $a['seamless'] ) {
			$query['seamless'] = '1';
		}
		if ( $a['sections'] ) {
			$query['sections'] = $a['sections'];
		}

		$src = add_query_arg(
			$query,
			platzeo_api_base() . '/' . rawurlencode( $a['slug'] ) . '/embed'
		);

		wp_enqueue_script( 'platzeo-embed' );

		$title  = $this->title( $a['restaurant_name'], $a['lang'] );
		$height = $a['height'];

		ob_start();
		?>
		<div class="platzeo-booking-widget"<?php echo $this->anchor_attr(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static string. ?> data-platzeo-id="<?php echo esc_attr( $widget_id ); ?>" data-slug="<?php echo esc_attr( $a['slug'] ); ?>" style="width:100%;margin:0 auto;min-height:<?php echo esc_attr( $height ); ?>px;">
			<iframe
				src="<?php echo esc_url( $src ); ?>"
				width="100%"
				height="<?php echo esc_attr( $height ); ?>"
				style="border:none;width:100%;min-height:<?php echo esc_attr( $height ); ?>px;background:transparent;display:block;color-scheme:normal;"
				loading="lazy"
				title="<?php echo esc_attr( $title ); ?>"
				allow="payment"
				allowtransparency="true"
			></iframe>
		</div>
		<?php

		return ob_get_clean();
	}
}
