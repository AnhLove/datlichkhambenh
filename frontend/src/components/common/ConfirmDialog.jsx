import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import './ConfirmDialog.css';

function ConfirmDialog({
    open,
    title = 'Xác nhận thao tác',
    message,
    confirmText = 'Xác nhận',
    cancelText = 'Hủy',
    onConfirm,
    onCancel,
}) {
    const [loading, setLoading] = useState(false);
    useEffect(() => {
        if (!open) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && !loading) {
                onCancel();
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, loading, onCancel]);

    if (!open) return null;

    const handleConfirm = async () => {
        if (loading) return;

        setLoading(true);

        try {
            await onConfirm();
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="confirm-dialog-backdrop"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !loading) {
                    onCancel();
                }
            }}
        >
            <div
                className="confirm-dialog"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-dialog-title"
                aria-describedby="confirm-dialog-message"
            >
                <div className="confirm-dialog-header">
                    <div className="confirm-dialog-icon">
                        <AlertTriangle size={22} />
                    </div>

                    <button
                        type="button"
                        className="confirm-dialog-close"
                        onClick={onCancel}
                        disabled={loading}
                        aria-label="Đóng"
                    >
                        <X size={20} />
                    </button>
                </div>

                <h2 id="confirm-dialog-title">{title}</h2>

                <p id="confirm-dialog-message">{message}</p>

                <div className="confirm-dialog-actions">
                    <button type="button" className="confirm-dialog-cancel" onClick={onCancel} disabled={loading}>
                        {cancelText}
                    </button>

                    <button type="button" className="confirm-dialog-confirm" onClick={handleConfirm} disabled={loading}>
                        {loading ? 'Đang xử lý...' : confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ConfirmDialog;
