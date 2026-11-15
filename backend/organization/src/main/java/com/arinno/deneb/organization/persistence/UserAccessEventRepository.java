package com.arinno.deneb.organization.persistence;

import com.arinno.deneb.organization.domain.UserAccessEvent;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserAccessEventRepository extends JpaRepository<UserAccessEvent, Long> {}
