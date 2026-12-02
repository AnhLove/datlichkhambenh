import { Building2, CalendarDays, ClipboardList, ClipboardCheck } from 'lucide-react';

import './StepsSection.css';

const steps = [
    {
        id: 1,
        title: 'Chọn chuyên khoa',
        description: 'Lựa chọn chuyên khoa phù hợp với nhu cầu khám và tư vấn sức khỏe.',
        icon: Building2,
    },
    {
        id: 2,
        title: 'Chọn lịch khám',
        description: 'Chọn ngày khám và khung giờ phù hợp với thời gian của bạn.',
        icon: CalendarDays,
    },
    {
        id: 3,
        title: 'Gửi yêu cầu đặt lịch',
        description: 'Kiểm tra thông tin và gửi yêu cầu đăng ký lịch khám.',
        icon: ClipboardList,
    },
    {
        id: 4,
        title: 'Xác nhận lịch hẹn',
        description: 'Nhân viên tiếp nhận kiểm tra lịch và phân công bác sĩ phù hợp.',
        icon: ClipboardCheck,
    },
];

function StepsSection() {
    return (
        <section className="steps-section" id="booking-guide">
            <div className="container">
                <div className="steps-heading">
                    <span className="eyebrow">QUY TRÌNH ĐẶT LỊCH</span>

                    <h2>Đặt lịch khám đơn giản trong 4 bước</h2>

                    <p>Chủ động lựa chọn chuyên khoa và thời gian khám phù hợp với bạn.</p>
                </div>

                <div className="steps-grid">
                    {steps.map((step) => {
                        const Icon = step.icon;

                        return (
                            <article className="step-item" key={step.id}>
                                <div className="step-icon-wrapper">
                                    <div className="step-icon">
                                        <Icon size={25} strokeWidth={1.8} />
                                    </div>

                                    <span className="step-number">{String(step.id).padStart(2, '0')}</span>
                                </div>

                                <h3>{step.title}</h3>

                                <p>{step.description}</p>
                            </article>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}

export default StepsSection;
