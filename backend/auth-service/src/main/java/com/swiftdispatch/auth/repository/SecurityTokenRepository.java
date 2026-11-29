package com.swiftdispatch.auth.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.swiftdispatch.auth.entity.SecurityToken;
import com.swiftdispatch.auth.entity.TokenType;

@Repository
public interface SecurityTokenRepository extends JpaRepository<SecurityToken, Long> {

    Optional<SecurityToken> findByTokenHash(String tokenHash);

    List<SecurityToken> findByUserIdAndTokenTypeAndConsumedAtIsNull(Long userId, TokenType tokenType);

    @Modifying(clearAutomatically = true)
    @Query("UPDATE SecurityToken st SET st.consumedAt = :now WHERE st.userId = :userId AND st.tokenType = :tokenType AND st.consumedAt IS NULL")
    void invalidateActiveTokens(@Param("userId") Long userId, @Param("tokenType") TokenType tokenType, @Param("now") LocalDateTime now);
}
