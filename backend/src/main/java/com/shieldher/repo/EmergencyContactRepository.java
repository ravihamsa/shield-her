package com.shieldher.repo;
import com.shieldher.model.EmergencyContact;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
public interface EmergencyContactRepository extends JpaRepository<EmergencyContact, UUID> {
    List<EmergencyContact> findAllByUserIdOrderByCreatedAtAsc(UUID userId);
    Optional<EmergencyContact> findByIdAndUserId(UUID id, UUID userId);
}
