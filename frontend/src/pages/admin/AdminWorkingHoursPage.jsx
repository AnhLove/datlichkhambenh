import { useEffect, useState } from 'react';
import { CalendarCheck2, Check, Clock3, RefreshCw, Search, Stethoscope, X } from 'lucide-react';

import { searchDoctors } from '../../services/doctorService';
import { getWorkingHoursByStatus, updateWorkingHourStatus } from '../../services/workingHourService';
import { fetchAllPages } from '../../utils/paging';
import { unwrapList } from '../../utils/unwrap';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { AdminPageHero, AdminSparkCard } from './AdminKpiCard';
import { getAvatarToneClass, getTwoLetterInitials } from './adminAvatarUtils';

import './AdminPage.css';

const STATUS_PENDING = 1;
const STATUS_APPROVED = 2;
const STATUS_REJECTED = 3;

const TABS = [
    { value: STATUS_PENDING, label: 'Chờ duyệt' },
    { value: STATUS_APPROVED, label: 'Đã duyệt' },
    { value: STATUS_REJECTED, label: 'Từ chối' },
];

const DAYS = {
    1: 'Thứ 2',
    2: 'Thứ 3',
    3: 'Thứ 4',
    4: 'Thứ 5',
    5: 'Thứ 6',
    6: 'Thứ 7',
    7: 'Chủ nhật',
};

const SHIFTS = {
    1: 'Cả ngày',
    2: 'Buổi sáng',
    3: 'Buổi chiều',
    4: 'Nghỉ',
};

function AdminWorkingHoursPage() {
    const [status, setStatus] = useState(STATUS_PENDING);
    const [items, setItems] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [keyword, setKeyword] = useState('');

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [notice, setNotice] = useState('');

    const [processingId, setProcessingId] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    // Lịch làm việc đang chờ xác nhận duyệt hoặc từ chối
    const [confirmItem, setConfirmItem] = useState(null);

    const doctorByUuid = new Map(doctors.map((doctor) => [doctor.uuid, doctor]));

    const getDoctorName = (item) => item.doctorName || doctorByUuid.get(item.doctorUuid)?.fullName || '—';

    useEffect(() => {
        let cancelled = false;

        async function loadItems() {
            try {
                const [response, doctorResponse] = await Promise.all([
                    fetchAllPages((page, size) => getWorkingHoursByStatus(status, page, size)),
                    searchDoctors('', ''),
                ]);

                if (cancelled) return;

                setItems(response);
                setDoctors(unwrapList(doctorResponse));
                setLoadError('');
            } catch (err) {
                if (cancelled) return;

                setItems([]);
                setLoadError(err.message || 'Không thể tải lịch làm việc.');
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadItems();

        return () => {
            cancelled = true;
        };
    }, [status, reloadKey]);

    const handleTabChange = (value) => {
        if (value === status) return;

        setLoading(true);
        setNotice('');
        setLoadError('');
        setStatus(value);
    };

    const handleRefresh = () => {
        setLoading(true);
        setNotice('');
        setLoadError('');
        setReloadKey((key) => key + 1);
    };

    // Mở dialog xác nhận, chưa gọi API
    const handleChangeStatus = (item, nextStatus) => {
        setConfirmItem({
            item,
            nextStatus,
        });
    };

    // Gọi API sau khi người dùng xác nhận
    const confirmChangeStatus = async () => {
        if (!confirmItem) return;

        const { item, nextStatus } = confirmItem;

        setProcessingId(item.uuid);
        setLoadError('');

        try {
            await updateWorkingHourStatus(item.uuid, nextStatus);

            setNotice(nextStatus === STATUS_APPROVED ? 'Đã duyệt lịch làm việc.' : 'Đã từ chối lịch làm việc.');

            setConfirmItem(null);
            setReloadKey((key) => key + 1);
        } catch (err) {
            setNotice('');

            setLoadError(err.message || 'Không thể cập nhật trạng thái lịch làm việc.');

            setConfirmItem(null);
        } finally {
            setProcessingId(null);
        }
    };

    const confirmWillApprove = confirmItem?.nextStatus === STATUS_APPROVED;
    const normalizedKeyword = keyword.trim().toLowerCase();
    const getDepartmentName = (item) => doctorByUuid.get(item.doctorUuid)?.departmentName || '';

    const visibleItems = items.filter((item) => {
        if (!normalizedKeyword) return true;
        const docName = getDoctorName(item).toLowerCase();
        const deptName = getDepartmentName(item).toLowerCase();
        return docName.includes(normalizedKeyword) || deptName.includes(normalizedKeyword);
    });

    const uniqueDoctorCount = new Set(items.map((item) => item.doctorUuid).filter(Boolean)).size;
    const currentTabLabel = TABS.find((tab) => tab.value === status)?.label || 'Lịch làm việc';

    return (
        <section className="admin-page">
            <AdminPageHero
                breadcrumb="Duyệt lịch làm việc"
                icon={Clock3}
                title="Duyệt lịch làm việc"
                description="Bác sĩ chỉ có khung giờ trống cho bệnh nhân sau khi lịch làm việc được duyệt."
            />

            <div className="admin-spark-grid admin-spark-grid--3">
                <AdminSparkCard
                    tone={status === STATUS_PENDING ? 'amber' : status === STATUS_APPROVED ? 'green' : 'red'}
                    icon={Clock3}
                    label={`Lịch mục "${currentTabLabel}"`}
                    value={items.length.toLocaleString('vi-VN')}
                />
                <AdminSparkCard
                    tone="blue"
                    icon={CalendarCheck2}
                    label="Kết quả hiển thị"
                    value={visibleItems.length.toLocaleString('vi-VN')}
                />
                <AdminSparkCard
                    tone="teal"
                    icon={Stethoscope}
                    label="Bác sĩ liên quan"
                    value={uniqueDoctorCount.toLocaleString('vi-VN')}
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
                    {TABS.map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            className={`admin-quick-tab ${status === tab.value ? 'active' : ''}`}
                            onClick={() => handleTabChange(tab.value)}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="admin-toolbar-search">
                    <Search size={15} />
                    <input
                        type="text"
                        aria-label="Tìm bác sĩ hoặc chuyên khoa"
                        value={keyword}
                        placeholder="Tìm tên bác sĩ hoặc chuyên khoa..."
                        onChange={(event) => setKeyword(event.target.value)}
                    />
                </div>

                <button
                    type="button"
                    className="admin-btn admin-toolbar-spacer"
                    onClick={handleRefresh}
                    disabled={loading}
                >
                    <RefreshCw size={15} />
                    Làm mới
                </button>
            </div>

            <div className="admin-card">
                {loading ? (
                    <p className="admin-empty">Đang tải...</p>
                ) : visibleItems.length === 0 ? (
                    <p className="admin-empty">Không có lịch làm việc nào ở trạng thái này.</p>
                ) : (
                    <div className="admin-table-wrap">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th className="admin-col-index">#</th>
                                    <th>Bác sĩ</th>
                                    <th>Chuyên khoa</th>
                                    <th>Thứ</th>
                                    <th>Ca làm việc</th>
                                    <th className="admin-col-actions">Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {visibleItems.map((item, index) => {
                                    const doctorName = getDoctorName(item);
                                    const deptName = getDepartmentName(item);
                                    const shiftNum = Number(item.shiftType);
                                    const shiftClass =
                                        shiftNum === 4
                                            ? 'admin-tag-danger'
                                            : shiftNum === 1
                                              ? 'admin-tag-info'
                                              : 'admin-tag-success';

                                    return (
                                        <tr key={item.uuid}>
                                            <td className="admin-col-index">{index + 1}</td>

                                            <td>
                                                <div className="admin-identity">
                                                    <span
                                                        className={`admin-avatar-mini ${getAvatarToneClass(doctorName)}`}
                                                        aria-hidden="true"
                                                    >
                                                        {getTwoLetterInitials(doctorName)}
                                                    </span>
                                                    <strong>{doctorName}</strong>
                                                </div>
                                            </td>

                                            <td>
                                                <span className="admin-tag admin-tag-teal">{deptName || '—'}</span>
                                            </td>

                                            <td>{DAYS[Number(item.dayOfWeek)] || '—'}</td>

                                            <td>
                                                <span className={`admin-tag ${shiftClass}`}>
                                                    {SHIFTS[shiftNum] || '—'}
                                                </span>
                                            </td>

                                            <td className="admin-col-actions">
                                                {status === STATUS_PENDING && (
                                                    <div className="admin-row-actions">
                                                        <button
                                                            type="button"
                                                            className="admin-inline-btn admin-btn-approve"
                                                            title="Duyệt"
                                                            aria-label={`Duyệt lịch của ${doctorName}`}
                                                            onClick={() => handleChangeStatus(item, STATUS_APPROVED)}
                                                            disabled={processingId === item.uuid}
                                                        >
                                                            <Check size={14} strokeWidth={2.2} />
                                                            Duyệt
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="admin-inline-btn admin-btn-reject"
                                                            title="Từ chối"
                                                            aria-label={`Từ chối lịch của ${doctorName}`}
                                                            onClick={() => handleChangeStatus(item, STATUS_REJECTED)}
                                                            disabled={processingId === item.uuid}
                                                        >
                                                            <X size={14} strokeWidth={2.2} />
                                                            Từ chối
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
                        Hiển thị <strong>{visibleItems.length.toLocaleString('vi-VN')}</strong> /{' '}
                        {items.length.toLocaleString('vi-VN')} lịch làm việc ({uniqueDoctorCount} bác sĩ)
                    </span>
                </div>
            </div>

            <ConfirmDialog
                open={Boolean(confirmItem)}
                title={confirmWillApprove ? 'Xác nhận duyệt lịch làm việc' : 'Xác nhận từ chối lịch làm việc'}
                message={
                    confirmItem
                        ? `${confirmWillApprove ? 'Duyệt' : 'Từ chối'} lịch làm việc ${
                              DAYS[Number(confirmItem.item.dayOfWeek)] || ''
                          } của ${getDoctorName(confirmItem.item)}?`
                        : ''
                }
                confirmText={confirmWillApprove ? 'Duyệt lịch' : 'Từ chối'}
                cancelText="Hủy"
                onCancel={() => setConfirmItem(null)}
                onConfirm={confirmChangeStatus}
            />
        </section>
    );
}

export default AdminWorkingHoursPage;
