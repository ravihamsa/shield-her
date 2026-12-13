package com.shieldher.repo;
import com.shieldher.model.IncidentEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
public interface IncidentEventRepository extends JpaRepository<IncidentEvent, UUID> {
    List<IncidentEvent> findAllByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<IncidentEvent> findByIdAndUserId(UUID id, UUID userId);
}
