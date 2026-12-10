import { useEffect, useMemo, useState } from 'react';
import {
    ClipboardList,
    RefreshCw,
    Search,
    X,
    AlertCircle,
    FileText,
    CheckCircle2,
} from 'lucide-react';

import { getMyExamReports } from '../../services/examReportService';
import { fetchAllPages } from '../../utils/paging';
import { shortCode } from '../../utils/code';
import './MyExamReportsPage.css';

function formatDateTime(value) {
    if (!value) return 'Chưa có thông tin';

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

function normalizeSearchText(value) {
    return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function MyExamReportsPage() {
    const [reports, setReports] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        let cancelled = false;

        async function loadReports() {
            try {
                const response = await fetchAllPages(getMyExamReports);

                if (cancelled) return;

                setReports(response);
                setError('');
            } catch (err) {
                if (cancelled) return;

                setError(err?.message || 'Không thể tải kết quả khám. Vui lòng thử lại.');
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        }

        loadReports();

        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    const handleRetry = () => {
        setError('');
        setReloadKey((key) => key + 1);
    };

    const filteredReports = useMemo(() => {
        const keyword = normalizeSearchText(searchQuery);
        if (!keyword) return reports;

        return reports.filter((report) => {
            const searchable = normalizeSearchText(
                [
                    shortCode(report.uuid),
                    shortCode(report.appointmentUuid),
                    report.doctorName,
                    report.patientName,
                    report.diagnosis,
                    report.notes,
                    formatDateTime(report.issuedAt),
                ]
                    .filter(Boolean)
                    .join(' ')
            );

            return searchable.includes(keyword);
        });
    }, [reports, searchQuery]);

    const hasSearch = Boolean(searchQuery.trim());

    return (
        <div className="exam-reports-page">
            <section className="exam-reports-hero">
                <div className="exam-reports-hero-content">
                    <span className="exam-reports-eyebrow">
                        <ClipboardList size={16} />
                        HỒ SƠ SỨC KHỎE
                    </span>

                    <h1>Kết quả khám của tôi</h1>

                    <p>Theo dõi kết quả khám bệnh, chẩn đoán và những ghi chú từ bác sĩ tại Bệnh viện Nam Lương Sơn.</p>
                </div>

                <div className="exam-reports-hero-icon" aria-hidden="true">
                    <FileText size={68} strokeWidth={1.3} />
                </div>
            </section>

            <section className="exam-reports-section">
                <div className="exam-reports-heading">
                    <div>
                        <h2>Danh sách kết quả khám</h2>
                        <p>
                            {hasSearch
                                ? `Tìm thấy ${filteredReports.length} / ${reports.length} phiếu khám`
                                : `${reports.length} phiếu khám đã được bác sĩ phát hành`}
                        </p>
                    </div>

                    <button type="button" className="exam-reports-refresh" onClick={handleRetry} disabled={isLoading}>
                        <RefreshCw size={15} className={isLoading ? 'exam-reports-spinning' : ''} />
                        Làm mới
                    </button>
                </div>

                {!isLoading && !error && reports.length > 0 && (
                    <div className="exam-reports-toolbar">
                        <div className="exam-reports-search-box">
                            <Search size={16} aria-hidden="true" />
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                placeholder="Tìm theo mã phiếu, bác sĩ, chẩn đoán, ghi chú..."
                                aria-label="Tìm kiếm kết quả khám"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    className="exam-reports-search-clear"
                                    aria-label="Xóa từ khóa tìm kiếm"
                                    onClick={() => setSearchQuery('')}
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {isLoading ? (
                    <div className="exam-reports-state" role="status">
                        <span className="exam-reports-spinner" />
                        <h3>Đang tải kết quả khám</h3>
                        <p>Vui lòng đợi trong giây lát...</p>
                    </div>
                ) : error ? (
                    <div className="exam-reports-state exam-reports-error">
                        <AlertCircle size={32} />
                        <h3>Không thể tải kết quả khám</h3>
                        <p>{error}</p>

                        <button type="button" className="exam-reports-primary-button" onClick={handleRetry}>
                            <RefreshCw size={16} />
                            Thử lại
                        </button>
                    </div>
                ) : reports.length === 0 ? (
                    <div className="exam-reports-state">
                        <span className="exam-reports-empty-icon">
                            <ClipboardList size={34} />
                        </span>

                        <h3>Chưa có kết quả khám</h3>

                        <p>Kết quả sẽ xuất hiện tại đây sau khi bác sĩ hoàn tất và phát hành phiếu khám.</p>
                    </div>
                ) : filteredReports.length === 0 ? (
                    <div className="exam-reports-state exam-reports-empty-filter">
                        <span className="exam-reports-empty-icon">
                            <Search size={26} />
                        </span>
                        <h3>Không tìm thấy phiếu khám phù hợp</h3>
                        <p>Hãy thử tìm với từ khóa khác hoặc xóa bộ lọc hiện tại.</p>
                        <button
                            type="button"
                            className="exam-reports-refresh"
                            onClick={() => setSearchQuery('')}
                        >
                            Xóa tìm kiếm
                        </button>
                    </div>
                ) : (
                    <div className="exam-reports-list">
                        {filteredReports.map((report) => (
                            <article className="exam-report-card" key={report.uuid}>
                                <div className="exam-report-card-header">
                                    <div className="exam-report-title">
                                        <h3>Phiếu khám #{shortCode(report.uuid)}</h3>
                                        <span className="exam-report-code">Mã lịch: {shortCode(report.appointmentUuid)}</span>
                                    </div>

                                    <span className="exam-report-issued">
                                        <CheckCircle2 size={14} />
                                        Đã phát hành
                                    </span>
                                </div>

                                <div className="exam-report-meta">
                                    <span>
                                        Bác sĩ: <strong>{report.doctorName || 'Chưa có thông tin'}</strong>
                                    </span>
                                    <span className="exam-report-sep" aria-hidden="true">
                                        ·
                                    </span>
                                    <span>Phát hành: {formatDateTime(report.issuedAt)}</span>
                                    <span className="exam-report-sep" aria-hidden="true">
                                        ·
                                    </span>
                                    <span>Bệnh nhân: {report.patientName || 'Chưa có thông tin'}</span>
                                </div>

                                <div className="exam-report-content">
                                    <div className="exam-report-field">
                                        <h4>Chẩn đoán</h4>
                                        <p>{report.diagnosis || 'Chưa có thông tin'}</p>
                                    </div>

                                    <div className="exam-report-field">
                                        <h4>Ghi chú của bác sĩ</h4>
                                        <p>{report.notes || 'Không có ghi chú'}</p>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

export default MyExamReportsPage;

