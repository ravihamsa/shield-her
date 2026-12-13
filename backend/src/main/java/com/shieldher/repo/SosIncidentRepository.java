package com.shieldher.repo;
import com.shieldher.model.SosIncident;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;
public interface SosIncidentRepository extends JpaRepository<SosIncident, UUID> {
    List<SosIncident> findAllByUserIdOrderByCreatedAtDesc(UUID userId);
}
