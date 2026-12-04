type AppToast = (typeof import('@/components/ui/sonner'))['toast'];
type SonnerToast = (typeof import('sonner'))['toast'];

function report(error: unknown) {
    console.error('[toast] Could not load the toast library', error);
}

/**
 * Shows one of the site's toasts (`components/ui/sonner`), loading the toast library with the
 * first one, so that it stays out of every page's first load (Q-11). For code that the layout
 * loads on every page; elsewhere, import the toast directly.
 */
export function withAppToast(show: (toast: AppToast) => void): void {
    void import('@/components/ui/sonner').then(({ toast }) => show(toast)).catch(report);
}

/** Like `withAppToast`, for code that uses Sonner's own `toast`. */
export function withSonnerToast(show: (toast: SonnerToast) => void): void {
    void import('sonner').then(({ toast }) => show(toast)).catch(report);
}
