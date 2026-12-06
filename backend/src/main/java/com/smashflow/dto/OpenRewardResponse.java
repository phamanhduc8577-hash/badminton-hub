package com.smashflow.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class OpenRewardResponse {
    private LoyaltyRewardResponse reward;
    private boolean applied;
    private String message;
}
