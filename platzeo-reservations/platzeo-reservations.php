<?php
/**
 * Plugin Name: platzeo Reservations
 * Plugin URI:  https://platzeo.de
 * Description: Tischreservierung mit platzeo auf Ihrer WordPress-Website: Buchungsformular, Buchungs-Button, freie Termine und Restaurant-Info als Blöcke und Shortcodes.
 * Version:     1.3.1
 * Requires PHP: 8.0
 * Requires at least: 6.3
 * Author:      platzeo
 * Author URI:  https://platzeo.de
 * License:     GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: platzeo-reservations
 * Domain Path: /languages
 *
 * @package platzeo_Reservations
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/* ------------------------------------------------------------------
 * Constants
 * ----------------------------------------------------------------*/

// Keep in sync with the `Version:` header above (WordPress reads the header, code reads the constant).
define( 'PLATZEO_VERSION', '1.3.1' );
define( 'PLATZEO_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'PLATZEO_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

/**
 * Base URL of the platzeo platform (scheme + host, no trailing slash).
 *
 * Resolved from the `platzeo_api_base` option (default https://platzeo.de)
 * and filterable via the `platzeo_api_base` hook, so staging/self-hosted
 * setups can point the plugin elsewhere without code changes.
 *
 * @return string
 */
function platzeo_api_base(): string {
	$base = apply_filters( 'platzeo_api_base', get_option( 'platzeo_api_base', 'https://platzeo.de' ) );
	$base = is_string( $base ) ? untrailingslashit( trim( $base ) ) : '';

	return '' !== $base ? $base : 'https://platzeo.de';
}

/**
 * Base URL of the authenticated v1 REST API.
 *
 * @return string
 */
function platzeo_api_v1_base(): string {
	return platzeo_api_base() . '/api/v1';
}

/**
 * Base URL of the OAuth endpoints (`/authorize`, `/token`, `/revoke`).
 *
 * The production platform serves them from https://oauth.platzeo.de. Any
 * other platform URL (staging, local) serves them below `/api/oauth`, so a
 * site that points `platzeo_api_base` elsewhere never talks to production.
 * Filterable via `platzeo_oauth_base`.
 *
 * @return string
 */
function platzeo_oauth_base(): string {
	$api_base = platzeo_api_base();
	$default  = in_array( $api_base, array( 'https://platzeo.de', 'https://www.platzeo.de' ), true )
		? 'https://oauth.platzeo.de'
		: $api_base . '/api/oauth';

	$base = apply_filters( 'platzeo_oauth_base', $default );
	$base = is_string( $base ) ? untrailingslashit( trim( $base ) ) : '';

	return '' !== $base ? $base : $default;
}

/* ------------------------------------------------------------------
 * Autoload include files
 * ----------------------------------------------------------------*/

require_once PLATZEO_PLUGIN_DIR . 'includes/class-platzeo-cache.php';
require_once PLATZEO_PLUGIN_DIR . 'includes/class-platzeo-auth.php';
require_once PLATZEO_PLUGIN_DIR . 'includes/class-platzeo-api.php';
require_once PLATZEO_PLUGIN_DIR . 'includes/class-platzeo-embed.php';
require_once PLATZEO_PLUGIN_DIR . 'includes/class-platzeo-modal.php';
require_once PLATZEO_PLUGIN_DIR . 'includes/class-platzeo-shortcodes.php';
require_once PLATZEO_PLUGIN_DIR . 'includes/class-platzeo-settings.php';

/* ------------------------------------------------------------------
 * Singleton-style instances
 * ----------------------------------------------------------------*/

function platzeo_cache(): platzeo_Cache {
	static $instance = null;
	if ( null === $instance ) {
		$instance = new platzeo_Cache();
	}
	return $instance;
}

function platzeo_auth(): platzeo_Auth {
	static $instance = null;
	if ( null === $instance ) {
		$instance = new platzeo_Auth();
	}
	return $instance;
}

function platzeo_api(): platzeo_Api {
	static $instance = null;
	if ( null === $instance ) {
		$instance = new platzeo_Api( platzeo_auth() );
	}
	return $instance;
}

function platzeo_embed(): platzeo_Embed {
	static $instance = null;
	if ( null === $instance ) {
		$instance = new platzeo_Embed();
	}
	return $instance;
}

function platzeo_modal(): platzeo_Modal {
	static $instance = null;
	if ( null === $instance ) {
		$instance = new platzeo_Modal();
	}
	return $instance;
}

function platzeo_shortcodes(): platzeo_Shortcodes {
	static $instance = null;
	if ( null === $instance ) {
		$instance = new platzeo_Shortcodes(
			platzeo_auth(),
			platzeo_api(),
			platzeo_cache(),
			platzeo_embed(),
			platzeo_modal()
		);
	}
	return $instance;
}

function platzeo_settings(): platzeo_Settings {
	static $instance = null;
	if ( null === $instance ) {
		$instance = new platzeo_Settings( platzeo_auth(), platzeo_api() );
	}
	return $instance;
}

/* ------------------------------------------------------------------
 * Bootstrap
 * ----------------------------------------------------------------*/

add_action( 'plugins_loaded', static function (): void {
	platzeo_auth()->init();
	platzeo_settings()->init();
	// Shortcodes self-register in their constructor via add_action('init', ...).
	platzeo_shortcodes();
} );

/* ------------------------------------------------------------------
 * Translations
 *
 * The source strings are German. The plugin ships an English translation
 * (languages/platzeo-reservations-en_US.mo); every locale that is not a
 * German one and has no file of its own gets the English text.
 * ----------------------------------------------------------------*/

add_action( 'init', static function (): void {
	load_plugin_textdomain( 'platzeo-reservations', false, dirname( plugin_basename( __FILE__ ) ) . '/languages' );
}, 1 );

add_filter( 'load_textdomain_mofile', static function ( $mofile, $domain ) {
	if ( 'platzeo-reservations' !== $domain || ! is_string( $mofile ) || is_readable( $mofile ) ) {
		return $mofile;
	}

	// German locales (de_DE, de_DE_formal, de_AT, de_CH ...) read the source strings.
	if ( preg_match( '/platzeo-reservations-de(_[A-Za-z_]+)?\.(mo|l10n\.php)$/', $mofile ) ) {
		return $mofile;
	}

	$extension = str_ends_with( $mofile, '.l10n.php' ) ? '.l10n.php' : '.mo';
	$fallback  = PLATZEO_PLUGIN_DIR . 'languages/platzeo-reservations-en_US' . $extension;

	return is_readable( $fallback ) ? $fallback : $mofile;
}, 10, 2 );

/* ------------------------------------------------------------------
 * Upgrades
 * ----------------------------------------------------------------*/

add_action( 'init', static function (): void {
	$stored = (string) get_option( 'platzeo_version', '' );
	if ( PLATZEO_VERSION === $stored ) {
		return;
	}

	// 1.3.0: theme and language follow the platzeo dashboard unless chosen.
	// Up to 1.2.0 the activation wrote "light" / "de" into the settings and
	// every form sent them, so a restaurant with a dark or English booking
	// page got a light German form on its website. Those two untouched
	// defaults become "as in the dashboard"; any other choice is kept.
	if ( '' === $stored || version_compare( $stored, '1.3.0', '<' ) ) {
		$settings = get_option( 'platzeo_settings', null );
		if ( is_array( $settings ) && 'light' === ( $settings['theme'] ?? '' ) && 'de' === ( $settings['language'] ?? '' ) ) {
			$settings['theme']    = '';
			$settings['language'] = '';
			update_option( 'platzeo_settings', $settings, false );
		}
	}

	update_option( 'platzeo_version', PLATZEO_VERSION, false );
}, 5 );

/* ------------------------------------------------------------------
 * Register Gutenberg blocks (using block.json in each directory)
 * ----------------------------------------------------------------*/

add_action( 'init', static function (): void {
	if ( ! function_exists( 'register_block_type' ) ) {
		return;
	}

	$sc = platzeo_shortcodes();

	// Each block directory has a block.json. We register with a server-side
	// render_callback so blocks produce the same output as shortcodes.
	register_block_type( PLATZEO_PLUGIN_DIR . 'blocks/booking-form', array(
		'render_callback' => static function ( array $attributes ) use ( $sc ): string {
			return platzeo_wrap_block( $sc->shortcode_booking_form( platzeo_map_block_atts( $attributes, true ) ) );
		},
	) );

	register_block_type( PLATZEO_PLUGIN_DIR . 'blocks/booking-button', array(
		'render_callback' => static function ( array $attributes ) use ( $sc ): string {
			return platzeo_wrap_block( $sc->shortcode_booking_button( platzeo_map_block_atts( $attributes ) ) );
		},
	) );

	register_block_type( PLATZEO_PLUGIN_DIR . 'blocks/availability', array(
		'render_callback' => static function ( array $attributes ) use ( $sc ): string {
			return platzeo_wrap_block( $sc->shortcode_availability( platzeo_map_block_atts( $attributes ) ) );
		},
	) );

	register_block_type( PLATZEO_PLUGIN_DIR . 'blocks/restaurant-info', array(
		'render_callback' => static function ( array $attributes ) use ( $sc ): string {
			return platzeo_wrap_block( $sc->shortcode_info( platzeo_map_block_atts( $attributes ) ) );
		},
	) );
} );

/**
 * Wrap the server-rendered markup of a block in its block wrapper, so the
 * alignment (wide / full), extra CSS classes and the HTML anchor chosen in
 * the editor reach the published page.
 *
 * @param string $html Markup produced by the shortcode renderer.
 * @return string
 */
function platzeo_wrap_block( string $html ): string {
	if ( '' === trim( $html ) ) {
		return '';
	}

	return sprintf( '<div %s>%s</div>', get_block_wrapper_attributes(), $html );
}

/**
 * Map Gutenberg block attributes to shortcode-style attributes.
 *
 * Block attributes use camelCase (JS convention), shortcodes use snake_case.
 *
 * @param array<string,mixed> $attributes               Block attributes.
 * @param bool                $compact_follows_settings Whether an unticked "compact" means "as in the plugin settings".
 * @return array<string,mixed> Shortcode-compatible attributes.
 */
function platzeo_map_block_atts( array $attributes, bool $compact_follows_settings = false ): array {
	$map = array(
		'restaurant'     => 'restaurant',
		'mode'           => 'mode',
		'theme'          => 'theme',
		'lang'           => 'lang',
		'compact'        => 'compact',
		'seamless'       => 'seamless',
		'primary'        => 'primary',
		'height'         => 'height',
		'sections'       => 'sections',
		'label'          => 'label',
		'buttonStyle'    => 'style',
		'size'           => 'size',
		'color'          => 'color',
		'alignment'      => 'alignment',
		'count'          => 'count',
		'showDate'       => 'show_date',
		'showGuestCount' => 'show_guest_count',
		'linkTo'         => 'link_to',
		'showName'       => 'show_name',
		'showAddress'    => 'show_address',
		'showPhone'      => 'show_phone',
		'showHours'      => 'show_hours',
		'showCuisine'    => 'show_cuisine',
		'layout'         => 'layout',
	);

	$result = array();
	foreach ( $map as $block_key => $sc_key ) {
		if ( isset( $attributes[ $block_key ] ) ) {
			$result[ $sc_key ] = $attributes[ $block_key ];
		}
	}

	// "No choice in this block" must not count as a choice: block attributes
	// with a default are always set, and an empty theme, language or colour
	// replaced the default from the plugin settings (which shortcodes got).
	foreach ( array( 'theme', 'lang', 'primary', 'color' ) as $key ) {
		if ( isset( $result[ $key ] ) && '' === $result[ $key ] ) {
			unset( $result[ $key ] );
		}
	}
	// The form block's compact switch is off by default: off follows the
	// plugin settings. (The button block's switch is on by default and has no
	// plugin setting, so there "off" is a choice.)
	if ( $compact_follows_settings && isset( $result['compact'] ) && false === $result['compact'] ) {
		unset( $result['compact'] );
	}

	return $result;
}

/* ------------------------------------------------------------------
 * Frontend script registration (lazy-loaded)
 * ----------------------------------------------------------------*/

add_action( 'wp_enqueue_scripts', static function (): void {
	// Native booking widget (mode="native", no iframe).
	wp_register_style(
		'platzeo-booking',
		PLATZEO_PLUGIN_URL . 'css/platzeo-booking.css',
		array(),
		PLATZEO_VERSION
	);

	wp_register_script(
		'platzeo-booking',
		PLATZEO_PLUGIN_URL . 'js/platzeo-booking.js',
		array(),
		PLATZEO_VERSION,
		true
	);

	// iframe embed handler (mode="iframe", default): postMessage resize + event bridge.
	wp_register_script(
		'platzeo-embed',
		PLATZEO_PLUGIN_URL . 'js/platzeo-embed.js',
		array(),
		PLATZEO_VERSION,
		true
	);

	wp_register_script(
		'platzeo-modal',
		PLATZEO_PLUGIN_URL . 'js/platzeo-modal.js',
		array( 'platzeo-embed' ),
		PLATZEO_VERSION,
		true
	);

	// Shared runtime config for the iframe/modal scripts (modal depends on embed,
	// so localizing on the embed handle covers both).
	wp_localize_script(
		'platzeo-embed',
		'platzeoConfig',
		array( 'apiBase' => platzeo_api_base() )
	);
} );

/* ------------------------------------------------------------------
 * Block editor assets
 * ----------------------------------------------------------------*/

add_action( 'enqueue_block_editor_assets', static function (): void {
	// Shared data for all four block editor scripts. They depend on `wp-blocks`
	// (index.asset.php of each block), so an inline script before it runs first.
	$restaurants = array();
	if ( platzeo_auth()->is_connected() ) {
		$result = platzeo_api()->get_restaurants();
		if ( ! is_wp_error( $result ) ) {
			$restaurants = $result;
		}
	}

	$saved = get_option( 'platzeo_settings', array() );

	$data = array(
		'connected'   => platzeo_auth()->is_connected(),
		'restaurants' => $restaurants,
		'defaults'    => wp_parse_args( is_array( $saved ) ? $saved : array(), platzeo_Settings::defaults() ),
		'settingsUrl' => admin_url( 'options-general.php?page=platzeo-reservations' ),
		// German source string => text in the site language (see index.js of each block).
		'i18n'        => require PLATZEO_PLUGIN_DIR . 'includes/block-strings.php',
	);

	// Add inline script to set the global before any block JS runs.
	wp_add_inline_script(
		'wp-blocks',
		'window.platzeoBlockData = ' . wp_json_encode( $data ) . ';',
		'before'
	);
} );

/* ------------------------------------------------------------------
 * Activation hook
 * ----------------------------------------------------------------*/

register_activation_hook( __FILE__, static function (): void {
	if ( false === get_option( 'platzeo_settings' ) ) {
		add_option( 'platzeo_settings', platzeo_Settings::defaults(), '', false );
		// A fresh install has nothing to migrate.
		add_option( 'platzeo_version', PLATZEO_VERSION, '', false );
	}
} );
