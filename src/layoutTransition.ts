import { flushSync } from 'react-dom';

type ViewTransition = { finished: Promise<void> };
type DocWithVT = Document & { startViewTransition?: (update: () => void) => ViewTransition };

/**
 * Run a React state update that changes the page layout (the details panel
 * opening or closing) as a view transition: the panel slides in or out, and
 * the icon cards glide to their new grid positions instead of jumping.
 * Falls back to a plain update without the API or with reduced motion.
 */
export function animateLayout(update: () => void) {
    const doc = document as DocWithVT;
    if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        update();
        return;
    }

    // Only cards on screen get their own transition: a named card that is
    // scrolled out of view would be drawn over the header while it moves.
    // Cards are tagged before and after the update, so a card that only comes
    // into view (or only leaves it) fades instead of ghosting with the page.
    // On phones the panel is a sheet over the page, so nothing moves.
    const panel = document.querySelector('.details-panel');
    const overlay = !!panel && getComputedStyle(panel).position === 'fixed';
    const named: HTMLElement[] = [];
    const tagVisible = () => {
        if (overlay) return;
        const area = document.querySelector('.scroll-area')?.getBoundingClientRect();
        if (!area) return;
        for (const el of document.querySelectorAll<HTMLElement>('.grid-container .icon-card')) {
            if (el.style.viewTransitionName) continue;
            const r = el.getBoundingClientRect();
            if (r.bottom > area.top && r.top < area.bottom) {
                el.style.viewTransitionName = `vmk-card-${named.length}`;
                named.push(el);
            }
        }
    };
    tagVisible();

    const root = document.documentElement;
    root.classList.add('layout-transition');
    const done = () => {
        root.classList.remove('layout-transition');
        named.forEach(el => { el.style.viewTransitionName = ''; });
    };

    try {
        doc.startViewTransition(() => {
            flushSync(update);
            tagVisible();
        }).finished.finally(done);
    } catch {
        done();
        update();
    }
}
