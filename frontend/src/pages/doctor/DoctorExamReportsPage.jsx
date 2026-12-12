import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ClipboardList,
    CalendarDays,
    RefreshCw,
    AlertCircle,
    FileText,
    CheckCircle2,
    Search,
    Send,
} from 'lucide-react';

import { getMyDoctorExamReports, issueExamReport } from '../../services/examReportService';
import { fetchAllPages } from '../../utils/paging';
import { shortCode } from '../../utils/code';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { DoctorPageHero, DoctorSparkCard } from './DoctorUi';
import { getAvatarToneClass, getTwoLetterInitials } from '../admin/adminAvatarUtils';

import '../../styles/staff-portal.css';
import './DoctorPortalTheme.css';
import './DoctorExamReportsPage.css';

function formatDateTime(value) {
    if (!value) return 'Chưa phát hành';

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

function DoctorExamReportsPage() {
    const [reports, setReports] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [filter, setFilter] = useState('all');
    const [keyword, setKeyword] = useState('');
    const [issuingId, setIssuingId] = useState(null);
    const [confirmReport, setConfirmReport] = useState(null);
    const [actionError, setActionError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    useEffect(() => {
        let cancelled = false;

        async function loadReports() {
            try {
                const response = await fetchAllPages(getMyDoctorExamReports);

                if (cancelled) return;

                setReports(response);
                setError('');
            } catch (err) {
                if (cancelled) return;

                setError(err?.message || 'Không thể tải danh sách báo cáo khám.');
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        }

        loadReports();

        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    const handleReload = () => {
        setIsLoading(true);
        setError('');
        setReloadKey((key) => key + 1);
    };

    // Mở dialog xác nhận, chưa gọi API phát hành
    const handleIssue = (report) => {
        if (!report?.uuid) {
            setActionError('Không tìm thấy mã báo cáo.');
            return;
        }

        setActionError('');
        setSuccessMessage('');
        setConfirmReport(report);
    };

    // Chỉ phát hành khi bác sĩ xác nhận
    const confirmIssueReport = async () => {
        if (!confirmReport?.uuid) return;

        const report = confirmReport;

        try {
            setIssuingId(report.uuid);
            setActionError('');
            setSuccessMessage('');

            await issueExamReport(report.uuid);

            setConfirmReport(null);

            setSuccessMessage(`Đã phát hành báo cáo #${shortCode(report.uuid)}. Bệnh nhân có thể xem kết quả khám.`);

            setIsLoading(true);
            setReloadKey((key) => key + 1);
        } catch (err) {
            setActionError(err?.message || 'Không thể phát hành báo cáo.');
        } finally {
            setIssuingId(null);
        }
    };

    const draftCount = reports.filter((report) => Number(report.status) === 1).length;

    const issuedCount = reports.filter((report) => Number(report.status) === 2).length;

    const normalizedKeyword = keyword.trim().toLowerCase();
    const visibleReports = reports.filter((report) => {
        if (filter === 'draft' && Number(report.status) !== 1) return false;
        if (filter === 'issued' && Number(report.status) !== 2) return false;
        if (!normalizedKeyword) return true;
        const haystack = [
            shortCode(report.uuid),
            shortCode(report.appointmentUuid),
            report.patientName,
            report.diagnosis,
            report.notes,
        ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        return haystack.includes(normalizedKeyword);
    });

    return (
        <main className="doctor-reports-page">
            <DoctorPageHero
                breadcrumb="Báo cáo khám"
                icon={ClipboardList}
                title="Báo cáo khám của tôi"
                description="Quản lý bản nháp và các báo cáo khám đã phát hành cho bệnh nhân."
                actions={
                    <button
                        type="button"
                        className="doctor-secondary-button"
                        onClick={handleReload}
                        disabled={isLoading}
                    >
                        <RefreshCw size={15} className={isLoading ? 'doctor-spin' : ''} />
                        Làm mới
                    </button>
                }
            />

            <section className="doc-spark-grid doc-spark-grid--3">
                <DoctorSparkCard
                    tone="blue"
                    icon={FileText}
                    label="Tổng báo cáo"
                    value={reports.length.toLocaleString('vi-VN')}
                />
                <DoctorSparkCard
                    tone="amber"
                    icon={ClipboardList}
                    label="Bản nháp"
                    value={draftCount.toLocaleString('vi-VN')}
                />
                <DoctorSparkCard
                    tone="green"
                    icon={CheckCircle2}
                    label="Đã phát hành"
                    value={issuedCount.toLocaleString('vi-VN')}
                />
            </section>

            {successMessage && (
                <p className="doctor-feedback doctor-feedback-success" role="status">
                    <CheckCircle2 size={18} />
                    {successMessage}
                </p>
            )}

            {actionError && (
                <p className="doctor-feedback doctor-feedback-error" role="alert">
                    <AlertCircle size={18} />
                    {actionError}
                </p>
            )}

            <section className="doc-filter-card">
                <div className="doc-filter-row">
                    <div className="doc-segmented-tabs">
                        {[
                            { value: 'all', label: 'Tất cả', count: reports.length },
                            { value: 'draft', label: 'Bản nháp', count: draftCount },
                            { value: 'issued', label: 'Đã phát hành', count: issuedCount },
                        ].map((tabItem) => (
                            <button
                                key={tabItem.value}
                                type="button"
                                className={`doc-segmented-tab ${filter === tabItem.value ? 'active' : ''}`}
                                onClick={() => setFilter(tabItem.value)}
                            >
                                <span>{tabItem.label}</span>
                                <span className="doc-tab-badge">{tabItem.count}</span>
                            </button>
                        ))}
                    </div>

                    <div className="doc-search-box">
                        <Search size={16} />
                        <input
                            type="text"
                            value={keyword}
                            onChange={(event) => setKeyword(event.target.value)}
                            placeholder="Tìm mã báo cáo, mã lịch, tên bệnh nhân hoặc chẩn đoán..."
                            aria-label="Tìm báo cáo khám"
                        />
                    </div>
                </div>
            </section>

            <section className="doc-card">
                <div className="doc-card__head">
                    <span className="doc-card__title">
                        <FileText size={17} />
                        Danh sách báo cáo khám
                    </span>
                    <span style={{ color: '#64748b', fontSize: 12.5 }}>{visibleReports.length} báo cáo</span>
                </div>

                <div className="doc-card__body">
                    {isLoading ? (
                        <div className="doctor-state" role="status">
                            <span className="doctor-spinner" />
                            <h3>Đang tải báo cáo</h3>
                            <p>Vui lòng đợi trong giây lát.</p>
                        </div>
                    ) : error ? (
                        <div className="doctor-state doctor-state-error">
                            <AlertCircle size={30} />
                            <h3>Không thể tải báo cáo</h3>
                            <p>{error}</p>

                            <button type="button" className="doctor-primary-button" onClick={handleReload}>
                                Thử lại
                            </button>
                        </div>
                    ) : visibleReports.length === 0 ? (
                        <div className="doctor-state">
                            <ClipboardList size={34} />
                            <h3>Không có báo cáo khám phù hợp</h3>
                            <p>
                                {reports.length === 0
                                    ? 'Bạn có thể tạo báo cáo từ một lịch khám đã hoàn thành.'
                                    : 'Thử đổi trạng thái lọc hoặc từ khóa tìm kiếm.'}
                            </p>

                            {reports.length === 0 && (
                                <Link
                                    to="/doctor/appointments"
                                    className="doctor-primary-button"
                                    style={{ textDecoration: 'none' }}
                                >
                                    Đến lịch khám của tôi
                                </Link>
                            )}
                        </div>
                    ) : (
                        <div className="doctor-report-list">
                            {visibleReports.map((report) => {
                                const isIssued = Number(report.status) === 2;

                                const isDraft = Number(report.status) === 1;

                                return (
                                    <article className="doctor-report-card" key={report.uuid}>
                                        <div className="doctor-report-card-heading">
                                            <div className="doctor-report-title">
                                                <span
                                                    className={`doc-avatar-mini ${getAvatarToneClass(report.patientName)}`}
                                                    aria-hidden="true"
                                                >
                                                    {getTwoLetterInitials(report.patientName)}
                                                </span>

                                                <div>
                                                    <h3>{report.patientName || 'Chưa có thông tin'}</h3>

                                                    <p>
                                                        Báo cáo #{shortCode(report.uuid)} · Lịch #
                                                        {shortCode(report.appointmentUuid)}
                                                    </p>
                                                </div>
                                            </div>

                                            <span className={`doctor-report-status ${isIssued ? 'issued' : 'draft'}`}>
                                                {isIssued ? <CheckCircle2 size={15} /> : <ClipboardList size={15} />}

                                                {report.statusName || (isIssued ? 'Đã phát hành' : 'Bản nháp')}
                                            </span>
                                        </div>

                                        <div className="doctor-report-meta">
                                            <div>
                                                <CalendarDays size={17} />

                                                <span>
                                                    <small>Ngày phát hành</small>

                                                    <strong>{formatDateTime(report.issuedAt)}</strong>
                                                </span>
                                            </div>

                                            <div>
                                                <FileText size={17} />

                                                <span>
                                                    <small>Mã lịch khám</small>

                                                    <strong>#{shortCode(report.appointmentUuid)}</strong>
                                                </span>
                                            </div>
                                        </div>

                                        <div className="doctor-report-content">
                                            <section>
                                                <h4>Chẩn đoán</h4>
                                                <p>{report.diagnosis || 'Chưa có chẩn đoán'}</p>
                                            </section>

                                            <section>
                                                <h4>Ghi chú</h4>
                                                <p>{report.notes || 'Không có ghi chú'}</p>
                                            </section>
                                        </div>

                                        {isDraft && (
                                            <div className="doctor-report-actions">
                                                <button
                                                    type="button"
                                                    className="doc-pill-btn doc-pill-btn--primary"
                                                    onClick={() => handleIssue(report)}
                                                    disabled={issuingId === report.uuid}
                                                >
                                                    <Send size={14} />

                                                    {issuingId === report.uuid ? 'Đang phát hành...' : 'Phát hành báo cáo'}
                                                </button>
                                            </div>
                                        )}
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>

            <ConfirmDialog
                open={Boolean(confirmReport)}
                title="Xác nhận phát hành báo cáo"
                message={
                    confirmReport
                        ? `Bạn có chắc chắn muốn phát hành báo cáo khám #${shortCode(confirmReport.uuid)}? Sau khi phát hành, bệnh nhân có thể xem kết quả.`
                        : ''
                }
                confirmText="Phát hành"
                cancelText="Hủy"
                onCancel={() => setConfirmReport(null)}
                onConfirm={confirmIssueReport}
            />
        </main>
    );
}

export default DoctorExamReportsPage;
