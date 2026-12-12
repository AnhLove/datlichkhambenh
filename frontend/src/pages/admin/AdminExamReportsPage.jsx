import { useEffect, useState } from 'react';
import { CheckCircle2, FileEdit, FileText, Plus, RefreshCw, Search, Send, X } from 'lucide-react';

import { createExamReport, getAllExamReports, issueExamReport } from '../../services/examReportService';
import { fetchAllPages } from '../../utils/paging';
import { shortCode } from '../../utils/code';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { AdminPageHero, AdminSparkCard } from './AdminKpiCard';
import { getAvatarToneClass, getTwoLetterInitials } from './adminAvatarUtils';

import './AdminPage.css';

const STATUS_DRAFT = 1;
const STATUS_ISSUED = 2;

const EMPTY_FORM = {
    appointmentUuid: '',
    diagnosis: '',
    notes: '',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatDateTime(value) {
    if (!value) return 'Chưa phát hành';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

function validateForm(form) {
    if (!UUID_REGEX.test(form.appointmentUuid.trim())) {
        return 'Mã lịch khám phải là uuid đầy đủ (36 ký tự, ví dụ 550e8400-e29b-41d4-a716-446655440000).';
    }

    if (!form.diagnosis.trim()) {
        return 'Chẩn đoán không được để trống.';
    }

    return '';
}

function AdminExamReportsPage() {
    const [reports, setReports] = useState([]);

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [notice, setNotice] = useState('');

    const [filter, setFilter] = useState('all');
    const [keyword, setKeyword] = useState('');
    const [issuingId, setIssuingId] = useState(null);

    const [form, setForm] = useState(null);
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);

    const [reloadKey, setReloadKey] = useState(0);

    // Phiếu khám đang chờ xác nhận phát hành
    const [confirmReport, setConfirmReport] = useState(null);

    const reload = () => {
        setReloadKey((key) => key + 1);
    };

    useEffect(() => {
        let cancelled = false;

        async function loadReports() {
            try {
                const response = await fetchAllPages(getAllExamReports);

                if (cancelled) return;

                setReports(response);
                setLoadError('');
            } catch (err) {
                if (cancelled) return;

                setLoadError(err.message || 'Không thể tải danh sách phiếu khám.');
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadReports();

        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    useEffect(() => {
        if (!form) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && !saving) {
                setForm(null);
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [form, saving]);

    const handleReload = () => {
        setLoading(true);
        setNotice('');
        setLoadError('');
        reload();
    };

    const openCreate = () => {
        setFormError('');
        setForm({ ...EMPTY_FORM });
    };

    const handleSave = async (event) => {
        event.preventDefault();

        const message = validateForm(form);

        if (message) {
            setFormError(message);
            return;
        }

        setSaving(true);
        setFormError('');

        try {
            await createExamReport({
                appointmentUuid: form.appointmentUuid.trim(),
                diagnosis: form.diagnosis.trim(),
                notes: form.notes.trim(),
            });

            setForm(null);
            setNotice('Đã lập phiếu khám (bản nháp).');

            setLoadError('');
            setLoading(true);

            reload();
        } catch (err) {
            setFormError(err.message || 'Không thể lập phiếu khám.');
        } finally {
            setSaving(false);
        }
    };

    // Mở dialog xác nhận, chưa gọi API
    const handleIssue = (report) => {
        setConfirmReport(report);
    };

    // Chỉ phát hành sau khi người dùng xác nhận
    const confirmIssueReport = async () => {
        if (!confirmReport) return;

        const report = confirmReport;

        setIssuingId(report.uuid);
        setLoadError('');

        try {
            await issueExamReport(report.uuid);

            setNotice(`Đã phát hành phiếu khám #${shortCode(report.uuid)}.`);

            setConfirmReport(null);
            setLoading(true);

            reload();
        } catch (err) {
            setNotice('');

            setLoadError(err.message || 'Không thể phát hành phiếu khám.');

            setConfirmReport(null);
        } finally {
            setIssuingId(null);
        }
    };

    const normalizedKeyword = keyword.trim().toLowerCase();

    const draftCount = reports.filter((report) => Number(report.status) === STATUS_DRAFT).length;
    const issuedCount = reports.filter((report) => Number(report.status) === STATUS_ISSUED).length;

    const visibleReports = reports.filter((report) => {
        if (filter === 'draft' && Number(report.status) !== STATUS_DRAFT) {
            return false;
        }

        if (filter === 'issued' && Number(report.status) !== STATUS_ISSUED) {
            return false;
        }

        if (!normalizedKeyword) return true;

        const haystack = [
            shortCode(report.uuid),
            shortCode(report.appointmentUuid),
            report.patientName,
            report.doctorName,
            report.diagnosis,
        ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();

        return haystack.includes(normalizedKeyword);
    });

    return (
        <section className="admin-page">
            <AdminPageHero
                breadcrumb="Quản lý phiếu khám"
                icon={FileText}
                title="Quản lý phiếu khám"
                description="Xem toàn bộ phiếu khám, lập và phát hành thay bác sĩ khi cần."
                actions={
                    <button type="button" className="admin-btn admin-btn-primary" onClick={openCreate}>
                        <Plus size={16} />
                        Lập phiếu khám
                    </button>
                }
            />

            <div className="admin-spark-grid admin-spark-grid--3">
                <AdminSparkCard
                    tone="blue"
                    icon={FileText}
                    label="Tổng số phiếu khám"
                    value={reports.length.toLocaleString('vi-VN')}
                />
                <AdminSparkCard
                    tone="green"
                    icon={CheckCircle2}
                    label="Đã phát hành"
                    value={issuedCount.toLocaleString('vi-VN')}
                />
                <AdminSparkCard
                    tone="amber"
                    icon={FileEdit}
                    label="Bản nháp"
                    value={draftCount.toLocaleString('vi-VN')}
                />
            </div>

            {notice && (
                <p className="admin-alert admin-alert-success" role="status">
                    {notice}
                </p>
            )}

            {loadError && (
                <p className="admin-alert admin-alert-error" role="alert">
                    {loadError}
                </p>
            )}

            <div className="admin-filter-card">
                <div className="admin-toolbar__quick" style={{ marginLeft: 0 }}>
                    {[
                        { value: 'all', label: 'Tất cả', count: reports.length },
                        { value: 'draft', label: 'Bản nháp', count: draftCount },
                        { value: 'issued', label: 'Đã phát hành', count: issuedCount },
                    ].map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            className={`admin-quick-tab ${filter === tab.value ? 'active' : ''}`}
                            onClick={() => setFilter(tab.value)}
                        >
                            {tab.label}
                            <span className="admin-tab-count">{tab.count}</span>
                        </button>
                    ))}
                </div>

                <div className="admin-toolbar-search">
                    <Search size={15} />
                    <input
                        type="text"
                        aria-label="Tìm kiếm phiếu khám"
                        value={keyword}
                        placeholder="Tìm mã phiếu, bệnh nhân, bác sĩ hoặc chẩn đoán..."
                        onChange={(event) => setKeyword(event.target.value)}
                    />
                </div>

                <button
                    type="button"
                    className="admin-btn admin-toolbar-spacer"
                    onClick={handleReload}
                    disabled={loading}
                >
                    <RefreshCw size={15} />
                    Làm mới
                </button>
            </div>

            <div className="admin-card">
                {loading ? (
                    <p className="admin-empty">Đang tải...</p>
                ) : visibleReports.length === 0 ? (
                    <p className="admin-empty">Không có phiếu khám nào.</p>
                ) : (
                    <div className="admin-table-wrap">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th className="admin-col-index">#</th>
                                    <th>Mã phiếu</th>
                                    <th>Lịch khám</th>
                                    <th>Bệnh nhân</th>
                                    <th>Bác sĩ</th>
                                    <th>Chẩn đoán</th>
                                    <th>Trạng thái</th>
                                    <th>Ngày phát hành</th>
                                    <th className="admin-col-actions">Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {visibleReports.map((report, index) => {
                                    const isDraft = Number(report.status) === STATUS_DRAFT;

                                    return (
                                        <tr key={report.uuid}>
                                            <td className="admin-col-index">{index + 1}</td>

                                            <td>
                                                <span className="admin-id-pill">#{shortCode(report.uuid)}</span>
                                            </td>

                                            <td>
                                                <span className="admin-id-pill">
                                                    #{shortCode(report.appointmentUuid)}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="admin-identity">
                                                    <span
                                                        className={`admin-avatar-mini ${getAvatarToneClass(report.patientName)}`}
                                                        aria-hidden="true"
                                                    >
                                                        {getTwoLetterInitials(report.patientName)}
                                                    </span>
                                                    <strong>{report.patientName || '—'}</strong>
                                                </div>
                                            </td>

                                            <td>{report.doctorName || '—'}</td>

                                            <td className="admin-muted">{report.diagnosis || '—'}</td>

                                            <td>
                                                <span
                                                    className={`admin-tag ${
                                                        isDraft ? 'admin-tag-amber' : 'admin-tag-success'
                                                    }`}
                                                >
                                                    {report.statusName || (isDraft ? 'Bản nháp' : 'Đã phát hành')}
                                                </span>
                                            </td>

                                            <td className="admin-muted admin-mono">{formatDateTime(report.issuedAt)}</td>

                                            <td className="admin-col-actions">
                                                {isDraft && (
                                                    <div className="admin-row-actions">
                                                        <button
                                                            type="button"
                                                            className="admin-inline-btn"
                                                            title="Phát hành"
                                                            aria-label={`Phát hành phiếu khám ${shortCode(report.uuid)}`}
                                                            onClick={() => handleIssue(report)}
                                                            disabled={issuingId === report.uuid}
                                                        >
                                                            <Send size={13} />
                                                            Phát hành
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="admin-card__footer">
                    <span>
                        Hiển thị <strong>{visibleReports.length.toLocaleString('vi-VN')}</strong> /{' '}
                        {reports.length.toLocaleString('vi-VN')} phiếu khám
                    </span>
                </div>
            </div>

            {form && (
                <div className="admin-modal-backdrop" onMouseDown={() => !saving && setForm(null)}>
                    <form
                        className="admin-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="report-modal-title"
                        onMouseDown={(event) => event.stopPropagation()}
                        onSubmit={handleSave}
                    >
                        <div className="admin-modal__header">
                            <h2 id="report-modal-title">Lập phiếu khám</h2>

                            <button
                                type="button"
                                className="admin-icon-btn"
                                aria-label="Đóng"
                                onClick={() => setForm(null)}
                                disabled={saving}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <label className="admin-field">
                            <span>Mã lịch khám</span>

                            <input
                                type="text"
                                maxLength={36}
                                value={form.appointmentUuid}
                                autoFocus
                                placeholder="Dán uuid đầy đủ của lịch khám đã hoàn thành"
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        appointmentUuid: event.target.value,
                                    }))
                                }
                            />
                        </label>

                        <label className="admin-field">
                            <span>Chẩn đoán</span>

                            <textarea
                                rows={3}
                                value={form.diagnosis}
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        diagnosis: event.target.value,
                                    }))
                                }
                            />
                        </label>

                        <label className="admin-field">
                            <span>Ghi chú</span>

                            <textarea
                                rows={3}
                                value={form.notes}
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        notes: event.target.value,
                                    }))
                                }
                            />
                        </label>

                        {formError && (
                            <p className="admin-alert admin-alert-error" role="alert">
                                {formError}
                            </p>
                        )}

                        <div className="admin-modal__footer">
                            <button type="button" className="admin-btn" onClick={() => setForm(null)} disabled={saving}>
                                Hủy
                            </button>

                            <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                                {saving ? 'Đang lưu...' : 'Lập phiếu'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <ConfirmDialog
                open={Boolean(confirmReport)}
                title="Xác nhận phát hành phiếu khám"
                message={
                    confirmReport
                        ? `Phát hành phiếu khám #${shortCode(
                              confirmReport.uuid
                          )}? Sau khi phát hành, bệnh nhân có thể xem kết quả.`
                        : ''
                }
                confirmText="Phát hành"
                cancelText="Hủy"
                onCancel={() => setConfirmReport(null)}
                onConfirm={confirmIssueReport}
            />
        </section>
    );
}

export default AdminExamReportsPage;
