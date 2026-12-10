import { ArrowRight, CalendarDays, Clock3, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

import { HOSPITAL } from '../../config/hospital';
import './HeroSection.css';

function HeroSection() {
    return (
        <section className="hero">
            <div className="container">
                <div className="hero-grid">
                    <div className="hero-content">
                        <div className="hero-intro">
                            <span className="hero-intro-dot" aria-hidden="true" />
                            <span>Bệnh viện Nam Lương Sơn · Đặt lịch trực tuyến</span>
                        </div>

                        <h1>
                            Chăm sóc tận tâm
                            <span>vì sức khỏe vẹn toàn.</span>
                        </h1>

                        <p className="hero-description">
                            Chủ động lựa chọn chuyên khoa, bác sĩ giàu kinh nghiệm và khung giờ khám phù hợp chỉ trong
                            vài bước — giảm thời gian chờ đợi tại quầy tiếp đón.
                        </p>

                        <div className="hero-actions">
                            <Link to="/appointments" className="btn-primary">
                                <CalendarDays size={18} />
                                Đặt lịch khám ngay
                                <ArrowRight size={16} />
                            </Link>

                            <Link to="/departments" className="btn-secondary">
                                Khám phá chuyên khoa
                            </Link>
                        </div>

                        <div className="hero-trust-grid">
                            <div className="hero-trust-item">
                                <Clock3 size={17} aria-hidden="true" />
                                <div>
                                    <strong>08:00 – 17:00</strong>
                                    <span>Thứ 2 – Thứ 7</span>
                                </div>
                            </div>

                            <div className="hero-trust-item">
                                <Phone size={17} aria-hidden="true" />
                                <div>
                                    <strong>{HOSPITAL.phone}</strong>
                                    <span>Hỗ trợ tiếp nhận</span>
                                </div>
                            </div>

                            <div className="hero-trust-item">
                                <ShieldCheck size={17} aria-hidden="true" />
                                <div>
                                    <strong>Hồ sơ điện tử</strong>
                                    <span>Tra cứu kết quả nhanh</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="hero-visual">
                        <img src="/images/hospital-building.jpg" alt="Cơ sở Bệnh viện Nam Lương Sơn" />

                        <div className="hero-floating-badge">
                            <span className="hero-badge-pulse" aria-hidden="true" />
                            <span>Đặt lịch online 24/7</span>
                        </div>

                        <div className="hero-image-caption">
                            <div className="hero-caption-top">
                                <span className="caption-label">BỆNH VIỆN NAM LƯƠNG SƠN</span>
                                <strong>Đồng hành cùng sức khỏe cộng đồng</strong>
                            </div>
                            <p className="hero-caption-address">
                                <MapPin size={14} aria-hidden="true" />
                                <span>{HOSPITAL.address}</span>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

export default HeroSection;
