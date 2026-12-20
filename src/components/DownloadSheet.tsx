import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export interface DownloadOption {
    id: string;
    /** Material Symbols name. */
    icon: string;
    label: string;
    /** File name or short description, shown under the label. */
    detail: string;
    onSelect: () => void;
}

interface Props {
    open: boolean;
    title: string;
    options: DownloadOption[];
    onClose: () => void;
}

/** Modal bottom sheet listing the download formats for an icon. */
export default function DownloadSheet({ open, title, options, onClose }: Props) {
    const firstRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!open) return;
        const prev = document.activeElement as HTMLElement | null;
        firstRef.current?.focus();
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
        window.addEventListener('keydown', onKey, true);
        return () => { window.removeEventListener('keydown', onKey, true); prev?.focus?.(); };
    }, [open, onClose]);

    if (!open) return null;

    return createPortal(
        <div className="sheet-scrim" onClick={onClose}>
            <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
                <div className="sheet-handle" aria-hidden="true" />
                <h2 className="sheet-title">{title}</h2>
                <ul className="sheet-list">
                    {options.map((o, i) => (
                        <li key={o.id}>
                            <button
                                ref={i === 0 ? firstRef : undefined}
                                className="sheet-item"
                                onClick={() => { o.onSelect(); onClose(); }}
                            >
                                <span className="material-symbols-rounded sheet-item-icon">{o.icon}</span>
                                <span className="sheet-item-text">
                                    <span className="sheet-item-label">{o.label}</span>
                                    <span className="sheet-item-detail">{o.detail}</span>
                                </span>
                                <span className="material-symbols-rounded sheet-item-trailing">download</span>
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        </div>,
        document.body,
    );
}
