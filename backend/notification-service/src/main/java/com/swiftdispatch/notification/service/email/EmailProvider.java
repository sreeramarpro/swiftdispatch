package com.swiftdispatch.notification.service.email;

import com.swiftdispatch.notification.dto.SendEmailResponse;
import com.swiftdispatch.notification.exception.EmailDeliveryException;

public interface EmailProvider {

    SendEmailResponse sendEmail(EmailMessage message) throws EmailDeliveryException;

    String getProviderName();

    boolean isAvailable();
}
