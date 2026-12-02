package vn.namluongson.datlichkhambenhv.service.impl;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.namluongson.datlichkhambenhv.domain.dtos.requests.appointmentservice.AddAppointmentServiceRequest;
import vn.namluongson.datlichkhambenhv.domain.dtos.responses.appointmentservice.AppointmentServiceResponse;
import vn.namluongson.datlichkhambenhv.domain.entities.Appointment;
import vn.namluongson.datlichkhambenhv.domain.entities.AppointmentService;
import vn.namluongson.datlichkhambenhv.domain.entities.MedicalService;
import vn.namluongson.datlichkhambenhv.domain.entities.User;
import vn.namluongson.datlichkhambenhv.domain.enums.AppointmentStatus;
import vn.namluongson.datlichkhambenhv.domain.response.ApiResponse;
import vn.namluongson.datlichkhambenhv.exception.BusinessException;
import vn.namluongson.datlichkhambenhv.repository.appointment.AppointmentRepository;
import vn.namluongson.datlichkhambenhv.repository.appointment.AppointmentServiceRepository;
import vn.namluongson.datlichkhambenhv.repository.medicalservice.MedicalServiceRepository;
import vn.namluongson.datlichkhambenhv.repository.payment.PaymentRepository;
import vn.namluongson.datlichkhambenhv.repository.user.UserRepository;
import vn.namluongson.datlichkhambenhv.service.interfaces.IAppointmentServiceService;

import java.util.List;
import java.util.Objects;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AppointmentServiceService implements IAppointmentServiceService {

    private static final Set<Integer> LOCKED_STATUSES = Set.of(AppointmentStatus.CANCELLED.getCode(), AppointmentStatus.NO_SHOW.getCode());

    private final AppointmentServiceRepository appointmentServiceRepository;
    private final AppointmentRepository appointmentRepository;
    private final MedicalServiceRepository medicalServiceRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;


    @Override
    @Transactional
    public ApiResponse addServiceToAppointment(AddAppointmentServiceRequest request, String currentUserUuid) {
        // 1. Tìm lịch khám
        Appointment appointment = findAppointment(request.getAppointmentUuid());

        // 2. Kiểm tra bác sĩ được phân công
        ensureAssignedDoctor(appointment, currentUserUuid);

        // 3. Kiểm tra lịch khám có được phép sửa dịch vụ không
        ensureServicesEditable(appointment);

        // 4. Tìm dịch vụ y tế
        MedicalService medicalService = medicalServiceRepository.findById(request.getServiceId())
                        .orElseThrow(() -> BusinessException.notFound("Không tìm thấy dịch vụ y tế"));

        // 5. Kiểm tra dịch vụ thuộc chuyên khoa của lịch khám
        if (!Objects.equals(medicalService.getDepartment().getId(), appointment.getDepartment().getId())) {
            throw BusinessException.badRequest("Dịch vụ không thuộc chuyên khoa của lịch hẹn");
        }

        // 6. Kiểm tra dịch vụ đã được thêm vào lịch khám chưa
        boolean exists = appointmentServiceRepository.existsByAppointment_IdAndMedicalService_Id(appointment.getId(), medicalService.getId());

        if (exists) {
            throw BusinessException.conflict("Dịch vụ này đã được thêm vào lịch hẹn");
        }

        // 7. Tạo dịch vụ gắn với lịch khám
        AppointmentService appointmentService = AppointmentService.builder()
                        .appointment(appointment)
                        .medicalService(medicalService)
                        .priceAtTime(medicalService.getPrice())
                        .quantity(request.getQuantity())
                        .build();

        // 8. Lưu
        AppointmentService saved = appointmentServiceRepository.save(appointmentService);

        // 9. Chuyển entity sang response
        AppointmentServiceResponse response = toResponse(saved);

        return new ApiResponse(200, "Thêm dịch vụ vào lịch hẹn thành công", response);
    }

    @Override
    @Transactional(readOnly = true)
    public ApiResponse getServicesByAppointmentUuid(String appointmentUuid, String currentUserUuid) {

        // 1. Tìm lịch hẹn
        Appointment appointment = findAppointment(appointmentUuid);

        // 2. Tìm người dùng đang đăng nhập
        User currentUser = userRepository.findByUuid(currentUserUuid);

        if (currentUser == null) {
            throw BusinessException.notFound("Không tìm thấy người dùng");
        }

        // 3. Kiểm tra quyền xem dịch vụ
        Short role = currentUser.getRole();

        boolean isStaffOrAdmin = Objects.equals(role, (short) 3) || Objects.equals(role, (short) 4);

        // STAFF và ADMIN được xem dịch vụ để lập thanh toán
        // DOCTOR phải là bác sĩ được phân công
        if (!isStaffOrAdmin) {
            ensureAssignedDoctor(appointment, currentUserUuid);
        }

        // 4. Lấy danh sách dịch vụ
        List<AppointmentService> services = appointmentServiceRepository.findByAppointment_IdOrderByIdAsc(appointment.getId());

        // 5. response
        List<AppointmentServiceResponse> response = services.stream()
                .map(this::toResponse)
                .toList();

        return new ApiResponse(200, "Lấy danh sách dịch vụ thành công", response);
    }

    @Override
    @Transactional
    public ApiResponse removeServiceFromAppointment(String appointmentUuid, Long serviceId) {
        Appointment appointment = findAppointment(appointmentUuid);

        ensureServicesEditable(appointment);

        AppointmentService appointmentService = appointmentServiceRepository.findByAppointment_IdAndMedicalService_Id(appointment.getId(), serviceId)
                        .orElseThrow(() -> BusinessException.notFound("Dịch vụ không tồn tại trong lịch hẹn"));

        appointmentServiceRepository.delete(appointmentService);

        return new ApiResponse(200, "Xóa dịch vụ khỏi lịch hẹn thành công", null);
    }

    private void ensureAssignedDoctor(Appointment appointment, String currentUserUuid) {
        if (appointment.getDoctor() == null) {
            throw BusinessException.badRequest("Lịch hẹn chưa được phân công bác sĩ");
        }

        String assignedDoctorUserUuid = appointment.getDoctor().getUser().getUuid();

        if (!Objects.equals(assignedDoctorUserUuid, currentUserUuid)) {
            throw BusinessException.forbidden("Bạn không được phân công khám lịch hẹn này");
        }
    }

    private void ensureServicesEditable(Appointment appointment) {
        if (LOCKED_STATUSES.contains(appointment.getStatus())) {
            throw BusinessException.badRequest("Lịch hẹn đã hủy hoặc không đến khám, " + "không thể sửa dịch vụ");
        }

        if (!Objects.equals(appointment.getStatus(), AppointmentStatus.CHECKED_IN.getCode())) {
            throw BusinessException.badRequest("Chỉ được sửa dịch vụ khi lịch hẹn đang khám");
        }

        if (paymentRepository.existsByAppointment_Id(appointment.getId())) {
            throw BusinessException.conflict("Lịch hẹn đã lập thanh toán, " + "không thể sửa dịch vụ");
        }
    }

    private Appointment findAppointment(String appointmentUuid) {
        return appointmentRepository.findByUuid(appointmentUuid).orElseThrow(() -> BusinessException.notFound("Không tìm thấy lịch hẹn"));
    }

    private AppointmentServiceResponse toResponse(AppointmentService appointmentService) {
        Long price = appointmentService.getPriceAtTime();

        Long quantity = appointmentService.getQuantity();

        Long totalPrice = Math.multiplyExact(price, quantity);

        return AppointmentServiceResponse.builder()
                .appointmentUuid(appointmentService.getAppointment().getUuid())
                .serviceId(appointmentService.getMedicalService().getId())
                .serviceName(appointmentService.getMedicalService().getName())
                .priceAtTime(price)
                .quantity(quantity)
                .totalPrice(totalPrice)
                .build();
    }
}