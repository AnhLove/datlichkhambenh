import { useEffect, useMemo, useState } from 'react';
import {
    CreditCard,
    ReceiptText,
    RefreshCw,
    Search,
    X,
    AlertCircle,
} from 'lucide-react';

import { getMyPayments } from '../../services/paymentService';
import { fetchAllPages } from '../../utils/paging';
import './MyPaymentsPage.css';

function formatDate(value) {
    if (!value) return 'Chưa có thông tin';

    const date = new Date(`${value}T00:00:00`);

    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(date);
}

function formatDateTime(value) {
    if (!value) return 'Chưa thanh toán';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

function formatAmount(value) {
    if (value === null || value === undefined || value === '') {
        return 'Chưa có thông tin';
    }

    const amount = Number(value);

    if (!Number.isFinite(amount)) return 'Chưa có thông tin';

    return `${new Intl.NumberFormat('vi-VN').format(amount)} VNĐ`;
}

function getMethodLabel(method) {
    const labels = {
        1: 'Tiền mặt',
        2: 'Chuyển khoản',
        3: 'Thẻ',
        4: 'VNPay',
    };

    return labels[Number(method)] ?? 'Chưa xác định';
}

function getPaymentStatus(status) {
    const labels = {
        1: { label: 'Chờ thanh toán', className: 'pending' },
        2: { label: 'Đã thanh toán', className: 'paid' },
        3: { label: 'Thanh toán thất bại', className: 'failed' },
    };

    return (
        labels[Number(status)] || {
            label: 'Chưa xác định',
            className: 'unknown',
        }
    );
}

function normalizeSearchText(value) {
    return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function getTransactionCode(payment) {
    return (
        payment.transactionCode ||
        payment.transactionId ||
        payment.transaction_code ||
        payment.uuid ||
        ''
    );
}

function formatCompactCode(code) {
    if (!code) return '';
    if (code.length <= 18) return code;
    return `${code.slice(0, 10)}…${code.slice(-6)}`;
}

function MyPaymentsPage() {
    const [payments, setPayments] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    useEffect(() => {
        let cancelled = false;

        fetchAllPages(getMyPayments)
            .then((items) => {
                if (cancelled) return;

                setPayments(items);
                setError('');
            })
            .catch((err) => {
                if (cancelled) return;

                setError(err?.message || 'Không thể tải lịch sử thanh toán. Vui lòng thử lại.');
            })
            .finally(() => {
                if (!cancelled) {
                    setIsLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    const handleRetry = () => {
        setError('');
        setIsLoading(true);
        setReloadKey((key) => key + 1);
    };

    const totalPayments = payments.length;

    const totalPaid = payments.reduce((total, payment) => {
        return total + (Number(payment.status) === 2 ? Number(payment.amount) || 0 : 0);
    }, 0);

    const filteredPayments = useMemo(() => {
        const keyword = normalizeSearchText(searchQuery);

        return payments.filter((payment) => {
            if (statusFilter !== 'all' && String(payment.status) !== statusFilter) {
                return false;
            }

            if (!keyword) return true;

            const searchable = normalizeSearchText(
                [
                    getTransactionCode(payment),
                    payment.doctorName,
                    getMethodLabel(payment.method),
                    formatDate(payment.appointmentDate),
                    formatDateTime(payment.paidAt),
                    formatAmount(payment.amount),
                    getPaymentStatus(payment.status).label,
                ]
                    .filter(Boolean)
                    .join(' ')
            );

            return searchable.includes(keyword);
        });
    }, [payments, searchQuery, statusFilter]);

    const hasActiveFilter = Boolean(searchQuery.trim()) || statusFilter !== 'all';

    return (
        <div className="my-payments-page">
            <section className="my-payments-hero">
                <div className="my-payments-hero-content">
                    <span className="my-payments-eyebrow">
                        <ReceiptText size={16} />
                        QUẢN LÝ THANH TOÁN
                    </span>

                    <h1>Lịch sử thanh toán</h1>

                    <p>Theo dõi các khoản thanh toán liên quan đến lịch khám của bạn tại Bệnh viện Nam Lương Sơn.</p>
                </div>

                <div className="my-payments-hero-icon" aria-hidden="true">
                    <CreditCard size={70} strokeWidth={1.3} />
                </div>
            </section>

            <section className="payment-summary" aria-label="Tổng quan thanh toán">
                <article className="payment-summary-card">
                    <p>Tổng khoản thanh toán</p>
                    <strong>{totalPayments}</strong>
                </article>

                <article className="payment-summary-card">
                    <p>Tổng tiền đã thanh toán</p>
                    <strong className="payment-summary-amount">{formatAmount(totalPaid)}</strong>
                </article>
            </section>

            <section className="payment-list-section">
                <div className="payment-list-heading">
                    <div>
                        <h2>Các khoản thanh toán</h2>
                        <p>
                            {hasActiveFilter
                                ? `Hiển thị ${filteredPayments.length} / ${payments.length} giao dịch`
                                : `${payments.length} giao dịch được ghi nhận`}
                        </p>
                    </div>

                    <button type="button" className="payment-refresh-button" onClick={handleRetry} disabled={isLoading}>
                        <RefreshCw size={15} className={isLoading ? 'payment-refresh-spinning' : ''} />
                        Làm mới
                    </button>
                </div>

                {!isLoading && !error && payments.length > 0 && (
                    <div className="payment-toolbar">
                        <div className="payment-search-box">
                            <Search size={16} aria-hidden="true" />
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                placeholder="Tìm theo mã giao dịch, bác sĩ, phương thức, ngày..."
                                aria-label="Tìm kiếm giao dịch thanh toán"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    className="payment-search-clear"
                                    aria-label="Xóa từ khóa tìm kiếm"
                                    onClick={() => setSearchQuery('')}
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>

                        <select
                            className="payment-filter-select"
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value)}
                            aria-label="Lọc theo trạng thái thanh toán"
                        >
                            <option value="all">Tất cả trạng thái</option>
                            <option value="2">Đã thanh toán</option>
                            <option value="1">Chờ thanh toán</option>
                            <option value="3">Thanh toán thất bại</option>
                        </select>
                    </div>
                )}

                {isLoading ? (
                    <div className="payment-state" role="status" aria-live="polite">
                        <span className="payment-spinner" />
                        <h3>Đang tải lịch sử thanh toán</h3>
                        <p>Vui lòng đợi trong giây lát...</p>
                    </div>
                ) : error ? (
                    <div className="payment-state payment-error-state">
                        <span className="payment-state-icon">
                            <AlertCircle size={30} />
                        </span>
                        <h3>Không thể tải lịch sử thanh toán</h3>
                        <p>{error}</p>
                        <button type="button" className="payment-primary-button" onClick={handleRetry}>
                            <RefreshCw size={16} />
                            Thử lại
                        </button>
                    </div>
                ) : payments.length === 0 ? (
                    <div className="payment-state">
                        <span className="payment-state-icon">
                            <CreditCard size={32} />
                        </span>
                        <h3>Chưa có khoản thanh toán nào</h3>
                        <p>Các khoản thanh toán liên quan đến lịch khám của bạn sẽ hiển thị tại đây khi có dữ liệu.</p>
                    </div>
                ) : filteredPayments.length === 0 ? (
                    <div className="payment-state payment-empty-filter">
                        <span className="payment-state-icon">
                            <Search size={26} />
                        </span>
                        <h3>Không tìm thấy giao dịch phù hợp</h3>
                        <p>Thử thay đổi từ khóa tìm kiếm hoặc chọn trạng thái khác.</p>
                        <button
                            type="button"
                            className="payment-refresh-button"
                            onClick={() => {
                                setSearchQuery('');
                                setStatusFilter('all');
                            }}
                        >
                            Xóa bộ lọc
                        </button>
                    </div>
                ) : (
                    <div className="payment-table-wrap">
                        <table className="payment-table">
                            <thead>
                                <tr>
                                    <th>Giao dịch</th>
                                    <th>Bác sĩ & Ngày khám</th>
                                    <th>Trạng thái</th>
                                    <th className="payment-th-right">Số tiền</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredPayments.map((payment, index) => {
                                    const status = getPaymentStatus(payment.status);
                                    const rawCode = getTransactionCode(payment);

                                    return (
                                        <tr
                                            key={
                                                rawCode ||
                                                payment.appointmentUuid ||
                                                `${payment.appointmentDate}-${payment.amount}-${index}`
                                            }
                                        >
                                            <td data-label="Giao dịch">
                                                <div className="payment-cell-primary">
                                                    {rawCode ? (
                                                        <span className="payment-tx-code" title={rawCode}>
                                                            {formatCompactCode(rawCode)}
                                                        </span>
                                                    ) : (
                                                        <span className="payment-tx-direct">Thanh toán trực tiếp</span>
                                                    )}
                                                    <span className="payment-tx-method">
                                                        {getMethodLabel(payment.method)} · {formatDateTime(payment.paidAt)}
                                                    </span>
                                                </div>
                                            </td>
                                            <td data-label="Bác sĩ & Ngày khám">
                                                <div className="payment-cell-primary">
                                                    <strong>{payment.doctorName || 'Chưa có thông tin'}</strong>
                                                    <span className="payment-tx-sub">
                                                        Khám ngày {formatDate(payment.appointmentDate)}
                                                    </span>
                                                </div>
                                            </td>
                                            <td data-label="Trạng thái">
                                                <span className={`payment-status payment-status-${status.className}`}>
                                                    {status.label}
                                                </span>
                                            </td>
                                            <td data-label="Số tiền" className="payment-cell-amount">
                                                {formatAmount(payment.amount)}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
}

export default MyPaymentsPage;
