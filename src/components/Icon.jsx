// The icons of the design. Always next to a text or inside a button with a label, so hidden from screen readers.
const PATHS = {
    back: 'M15 5l-7 7 7 7',
    share: 'M12 15V4M8 7.5L12 3.5l4 4M5 12v7h14v-7',
    down: 'M6 9l6 6 6-6',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    close: 'M6 6l12 12M18 6L6 18',
    plus: 'M12 5v14M5 12h14',
    link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5',
    search: 'M20 20l-4.5-4.5M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z',
    paste: 'M9 5H6v15h12V5h-3M9 3.5h6v3H9z',
    offline: 'M3 9.5a13 13 0 0 1 4-2.6M21 9.5a13 13 0 0 0-9-3.5M6.5 13.5a8 8 0 0 1 3-1.8M17.5 13.5a8 8 0 0 0-2.5-1.6M12 18v.1M4 3l16 18',
    pencil: 'M4 20l1-4L16.5 4.5l3 3L8 19z',
    trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13',
    external: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
    leave: 'M10 5H5v14h5M14 8l4 4-4 4M18 12H9',
    restore: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3',
    dots: 'M5 12v.1M12 12v.1M19 12v.1',
};

export function Icon({ name, size = 20, stroke = 2.2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={PATHS[name]} />
        </svg>
    );
}

export const AlertIcon = ({ size = 22 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" aria-hidden="true">
        <path d="M12 8v5M12 16.5v.1" /><circle cx="12" cy="12" r="9.5" />
    </svg>
);

export const SettingsIcon = () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" aria-hidden="true">
        <path d="M4 8h8M18 8h2M4 16h2M12 16h8" /><circle cx="15" cy="8" r="3" /><circle cx="9" cy="16" r="3" />
    </svg>
);

export const PlayIcon = () => (
    <svg width="24" height="26" viewBox="0 0 24 26" aria-hidden="true">
        <path d="M4 3.5l17 9.5-17 9.5z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </svg>
);

export const Bars = () => (
    <svg className="bars" width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="2.4"
        strokeLinecap="round" aria-hidden="true">
        <path d="M2.5 7v4" /><path d="M6.8 3v12" /><path d="M11.2 6v6" /><path d="M15.5 4.5v9" />
    </svg>
);

export const Spinner = ({ size = 20 }) => (
    <svg className="spinner" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="3" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" opacity=".25" /><path d="M12 3a9 9 0 0 1 9 9" />
    </svg>
);
