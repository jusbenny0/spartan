import { afterNextRender, computed, DestroyRef, Directive, ElementRef, inject, signal } from '@angular/core';
import { injectBrnSelectBase } from './brn-select.token';

// We use 8px and 15ms to create a smooth scrolling effect.
// 15ms is slightly faster than 60fps (16.6ms), ensuring a smooth animation loop.
const SCROLLBY_PIXEL = 8;

@Directive({
	selector: '[brnSelectContent]',
	exportAs: 'brnSelectContent',
	host: {
		'[attr.data-state]': '_dataState()',
		'[style.--brn-select-width.px]': '_selectWidth()',
		'(scroll)': 'handleScroll()',
	},
})
export class BrnSelectContent {
	private readonly _select = injectBrnSelectBase();

	protected readonly _selectWidth = this._select.triggerWidth;

	private readonly _elementRef = inject(ElementRef<HTMLElement>);

	private readonly _destroyRef = inject(DestroyRef);

	private readonly _scrollUp = signal(false);

	public readonly showScrollUp = this._scrollUp.asReadonly();

	private readonly _scrollDown = signal(false);

	public readonly showScrollDown = this._scrollDown.asReadonly();

	protected readonly _dataState = computed<'open' | 'closed'>(() => (this._select.isExpanded() ? 'open' : 'closed'));

	constructor() {
		afterNextRender(() => {
			this._checkScroll();
			this._observeResize();
		});
	}

	public handleScroll() {
		this._checkScroll();
	}

	private _observeResize() {
		if (typeof ResizeObserver === 'undefined') return;

		const content: HTMLElement = this._elementRef.nativeElement;
		let frame = 0;
		let revealed = false;

		// Showing a scroll button can resize the observed elements, so wait for the next frame to avoid
		// "ResizeObserver loop completed with undelivered notifications".
		const observer = new ResizeObserver(() => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				// The overlay lifts its height limit while it repositions after the first render, which can
				// reset the scroll position. Reveal the active item again, but only once per opening.
				if (!revealed) {
					revealed = true;
					this._select.keyManager.activeItem?.setActiveStyles();
				}
				this._checkScroll();
			});
		});

		observer.observe(content);

		// Once the panel has reached its maximum height, new options only resize the list.
		const list = content.querySelector('[role="listbox"]');
		if (list) observer.observe(list);

		this._destroyRef.onDestroy(() => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		});
	}

	private _checkScroll() {
		const { scrollTop, scrollHeight, clientHeight } = this._elementRef.nativeElement;

		this._scrollUp.set(scrollTop > 0);

		const maxScroll = scrollHeight - clientHeight;
		this._scrollDown.set(Math.ceil(scrollTop) < maxScroll);
	}

	public scrollBy(top: number) {
		this._elementRef.nativeElement.scrollTop += top;
	}

	public scrollDown(stop: () => void) {
		this._elementRef.nativeElement.scrollBy({
			top: SCROLLBY_PIXEL,
			behavior: 'auto',
		});

		const { scrollTop, scrollHeight, clientHeight } = this._elementRef.nativeElement;
		const maxScroll = scrollHeight - clientHeight;

		if (Math.ceil(scrollTop) >= maxScroll) {
			stop();
		}
	}

	public scrollUp(stop: () => void) {
		this._elementRef.nativeElement.scrollBy({
			top: -SCROLLBY_PIXEL,
			behavior: 'auto',
		});

		if (this._elementRef.nativeElement.scrollTop === 0) {
			stop();
		}
	}
}
