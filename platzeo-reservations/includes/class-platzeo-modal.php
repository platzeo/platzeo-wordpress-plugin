<?php
/**
 * Modal overlay for the platzeo booking button.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class platzeo_Modal
 *
 * Outputs a single modal shell per page via the wp_footer hook and
 * enqueues the companion JS that handles open/close/focus-trap.
 */
class platzeo_Modal {

	/**
	 * Whether the modal markup has already been queued for output.
	 *
	 * @var bool
	 */
	private bool $enqueued = false;

	/**
	 * Ensure the modal shell will be rendered in the footer.
	 *
	 * Safe to call multiple times - only the first call has any effect.
	 *
	 * @return void
	 */
	public function enqueue(): void {

		if ( $this->enqueued ) {
			return;
		}

		$this->enqueued = true;

		add_action( 'wp_footer', array( $this, 'render_footer' ) );

		wp_enqueue_script( 'platzeo-modal' );
	}

	/**
	 * Render the modal HTML and inline CSS in the page footer.
	 *
	 * Hooked to `wp_footer`.
	 *
	 * @return void
	 */
	public function render_footer(): void {
		?>
		<style id="platzeo-modal-css">
			.platzeo-modal {
				position: fixed;
				inset: 0;
				z-index: 999999;
				display: none;
				align-items: center;
				justify-content: center;
				padding: 16px;
				box-sizing: border-box;
			}
			.platzeo-modal[style*="display:flex"],
			.platzeo-modal[style*="display: flex"] {
				display: flex !important;
			}
			.platzeo-modal__backdrop {
				position: absolute;
				inset: 0;
				background: rgba(0, 0, 0, 0.6);
			}
			.platzeo-modal__content {
				position: relative;
				width: 100%;
				max-width: 560px;
				max-height: 90vh;
				max-height: 90dvh;
				background: #fff;
				border-radius: 12px;
				overflow: hidden;
				display: flex;
				flex-direction: column;
				box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
			}
			/* The close button has a row of its own, so it never covers the form. */
			.platzeo-modal .platzeo-modal__close {
				-webkit-appearance: none;
				appearance: none;
				flex: 0 0 auto;
				align-self: flex-end;
				width: 44px;
				height: 44px;
				min-height: 0;
				margin: 4px 4px 0 0;
				padding: 0;
				border: none;
				background: transparent;
				box-shadow: none;
				border-radius: 50%;
				font-family: inherit;
				font-size: 26px;
				font-weight: 400;
				line-height: 1;
				cursor: pointer;
				display: flex;
				align-items: center;
				justify-content: center;
				color: #1d2327;
				transition: background 0.15s;
			}
			.platzeo-modal .platzeo-modal__close:hover {
				background: rgba(0, 0, 0, 0.08);
			}
			.platzeo-modal .platzeo-modal__close:focus-visible {
				outline: 2px solid #1d2327;
				outline-offset: -4px;
			}
			.platzeo-modal__iframe-container {
				flex: 1 1 auto;
				min-height: 0;
				overflow-y: auto;
				overscroll-behavior: contain;
				-webkit-overflow-scrolling: touch;
			}
			/* Catch the focus that leaves the form's frame (platzeo-modal.js). */
			.platzeo-modal__focus-guard {
				position: absolute;
				width: 1px;
				height: 1px;
				overflow: hidden;
				clip: rect(0 0 0 0);
				white-space: nowrap;
			}
			.platzeo-modal__iframe-container iframe {
				width: 100%;
				min-height: 480px;
				border: none;
				display: block;
				background: transparent;
			}

			/* Responsive: full-screen on small viewports. */
			@media (max-width: 560px) {
				.platzeo-modal {
					padding: 0;
				}
				.platzeo-modal__content {
					max-width: 100%;
					max-height: 100%;
					height: 100%;
					border-radius: 0;
				}
			}
		</style>

		<div class="platzeo-modal" id="platzeo-modal" role="dialog" aria-modal="true" aria-label="<?php echo esc_attr__( 'Reservierung', 'platzeo-reservations' ); ?>" style="display:none;">
			<div class="platzeo-modal__backdrop"></div>
			<div class="platzeo-modal__content">
				<button type="button" class="platzeo-modal__close" aria-label="<?php echo esc_attr__( 'Schließen', 'platzeo-reservations' ); ?>">&times;</button>
				<div class="platzeo-modal__iframe-container" data-platzeo-id="platzeo-modal"></div>
			</div>
		</div>
		<?php
	}
}
