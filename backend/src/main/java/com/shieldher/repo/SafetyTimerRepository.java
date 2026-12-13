package com.shieldher.repo;
import com.shieldher.model.SafetyTimer;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
public interface SafetyTimerRepository extends JpaRepository<SafetyTimer, UUID> {
    List<SafetyTimer> findAllByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<SafetyTimer> findByIdAndUserId(UUID id, UUID userId);
}
