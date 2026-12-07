/* ==========================================================================
   Appointment Form Validation & WhatsApp Redirect — Joli Electricals
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("appointmentForm");
  if (!form) return;

  const locationRadios = form.querySelectorAll('input[name="locationType"]');
  const onsiteFields = document.getElementById("onsiteFields");
  const addressInput = document.getElementById("customerAddress");
  const dateInput = document.getElementById("preferredDate");
  const serviceSelect = document.getElementById("serviceType");
  const summaryError = document.getElementById("formSummaryError");
  const statusSuccess = document.getElementById("formStatusSuccess");

  const params = new URLSearchParams(window.location.search);
  const preselectedService = params.get("service");
  if (preselectedService && serviceSelect) {
    const matchingOption = Array.from(serviceSelect.options).find(
      (opt) => opt.value.toLowerCase() === preselectedService.toLowerCase()
    );
    if (matchingOption) {
      serviceSelect.value = matchingOption.value;
    }
  }

  if (dateInput) {
    dateInput.setAttribute("min", getTodayISO());
  }

  function syncLocationFields() {
    const selected = form.querySelector('input[name="locationType"]:checked');
    const isOnsite = selected && selected.value === "On-Site Visit";

    if (onsiteFields) {
      onsiteFields.hidden = !isOnsite;
    }
    if (addressInput) {
      addressInput.required = Boolean(isOnsite);
      if (!isOnsite) {
        setFieldError("addressError", addressInput, "");
      }
    }
  }

  locationRadios.forEach((radio) => {
    radio.addEventListener("change", syncLocationFields);
  });
  syncLocationFields();

  form.querySelectorAll("input, select, textarea").forEach((field) => {
    field.addEventListener("input", () => {
      clearFieldErrorByElement(field);
    });
    field.addEventListener("change", () => {
      clearFieldErrorByElement(field);
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (summaryError) {
      summaryError.hidden = true;
      summaryError.textContent = "";
    }
    if (statusSuccess) {
      statusSuccess.hidden = true;
      statusSuccess.textContent = "";
    }

    const data = collectFormData(form);
    const errors = validateAppointmentData(data);

    clearAllErrors(form);

    if (Object.keys(errors).length > 0) {
      Object.entries(errors).forEach(([fieldKey, message]) => {
        const inputEl = getInputByKey(form, fieldKey);
        const errorId = getErrorIdByKey(fieldKey);
        setFieldError(errorId, inputEl, message);
      });

      if (summaryError) {
        summaryError.hidden = false;
        summaryError.textContent =
          "Please fix the highlighted fields before sending your request on WhatsApp.";
      }

      const firstInvalid = form.querySelector(".is-invalid");
      if (firstInvalid) {
        firstInvalid.focus();
      }
      return;
    }

    const messageText = buildWhatsAppMessage(data);
    const rawNumber =
      typeof SHOP_CONFIG !== "undefined" ? SHOP_CONFIG.whatsappNumber : "918000143299";
    const cleanNumber = String(rawNumber).replace(/\D/g, "");
    const waUrl = `https://wa.me/${cleanNumber}?text=${encodeURIComponent(messageText)}`;

    if (statusSuccess) {
      statusSuccess.hidden = false;
      statusSuccess.textContent =
        "Details verified! Opening WhatsApp — please tap Send in WhatsApp to complete your booking.";
    }

    window.open(waUrl, "_blank", "noopener,noreferrer");
  });
});

function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function collectFormData(form) {
  const selectedLocation = form.querySelector('input[name="locationType"]:checked');
  return {
    name: form.customerName.value.trim(),
    mobile: form.customerMobile.value.trim(),
    serviceType: form.serviceType.value.trim(),
    itemBrand: form.itemBrand.value.trim(),
    locationType: selectedLocation ? selectedLocation.value : "Shop Visit",
    address: form.customerAddress ? form.customerAddress.value.trim() : "",
    preferredDate: form.preferredDate.value.trim(),
    timeSlot: form.timeSlot.value.trim(),
    problemDesc: form.problemDesc.value.trim()
  };
}

function validateAppointmentData(data) {
  const errors = {};

  if (!data.name || data.name.length < 2) {
    errors.name = "Please enter your full name.";
  }

  const digitsOnly = data.mobile.replace(/\D/g, "");
  const isTenDigit = /^[6-9]\d{9}$/.test(digitsOnly);
  const isWithCountryCode = /^91[6-9]\d{9}$/.test(digitsOnly);
  if (!isTenDigit && !isWithCountryCode) {
    errors.mobile = "Please enter a valid 10-digit mobile number.";
  }

  if (!data.serviceType) {
    errors.serviceType = "Please select a service type.";
  }

  if (!data.itemBrand || data.itemBrand.length < 2) {
    errors.itemBrand = "Please enter the appliance or item and brand.";
  }

  if (data.locationType === "On-Site Visit") {
    if (!data.address || data.address.length < 6) {
      errors.address =
        "Please enter your Jhalod or nearby area address for an on-site visit.";
    }
  }

  if (!data.preferredDate) {
    errors.preferredDate = "Please choose a preferred date.";
  } else if (data.preferredDate < getTodayISO()) {
    errors.preferredDate = "Preferred date cannot be in the past.";
  }

  if (!data.timeSlot) {
    errors.timeSlot = "Please select a preferred time slot.";
  }

  if (!data.problemDesc || data.problemDesc.length < 8) {
    errors.problemDesc =
      "Please describe the electrical issue briefly (at least 8 characters).";
  }

  return errors;
}

function buildWhatsAppMessage(data) {
  const shopName =
    typeof SHOP_CONFIG !== "undefined" ? SHOP_CONFIG.shopName : "Joli Electricals";

  const lines = [
    `Hello *${shopName}* (Jhalod), I would like to book an electrical repair appointment:`,
    "",
    `*Name:* ${data.name}`,
    `*Mobile:* ${data.mobile}`,
    `*Service Type:* ${data.serviceType}`,
    `*Item / Brand:* ${data.itemBrand}`,
    `*Location Type:* ${data.locationType}`
  ];

  if (data.locationType === "On-Site Visit") {
    lines.push(`*Address:* ${data.address}`);
    lines.push(`*Area Note:* Jhalod & nearby areas only`);
  }

  lines.push(
    `*Preferred Date:* ${data.preferredDate}`,
    `*Preferred Time Slot:* ${data.timeSlot}`,
    `*Problem Description:* ${data.problemDesc}`
  );

  return lines.join("\n");
}

function getInputByKey(form, key) {
  const map = {
    name: form.customerName,
    mobile: form.customerMobile,
    serviceType: form.serviceType,
    itemBrand: form.itemBrand,
    address: form.customerAddress,
    preferredDate: form.preferredDate,
    timeSlot: form.timeSlot,
    problemDesc: form.problemDesc
  };
  return map[key] || null;
}

function getErrorIdByKey(key) {
  const map = {
    name: "nameError",
    mobile: "mobileError",
    serviceType: "serviceTypeError",
    itemBrand: "itemBrandError",
    address: "addressError",
    preferredDate: "dateError",
    timeSlot: "timeSlotError",
    problemDesc: "problemError"
  };
  return map[key] || "";
}

function setFieldError(errorId, inputEl, message) {
  const errorEl = document.getElementById(errorId);
  if (errorEl) {
    errorEl.textContent = message;
  }
  if (inputEl) {
    inputEl.classList.toggle("is-invalid", Boolean(message));
  }
}

function clearFieldErrorByElement(field) {
  field.classList.remove("is-invalid");
  const keyMap = {
    customerName: "nameError",
    customerMobile: "mobileError",
    serviceType: "serviceTypeError",
    itemBrand: "itemBrandError",
    customerAddress: "addressError",
    preferredDate: "dateError",
    timeSlot: "timeSlotError",
    problemDesc: "problemError"
  };
  const errId = keyMap[field.id];
  if (errId) {
    const errEl = document.getElementById(errId);
    if (errEl) errEl.textContent = "";
  }
}

function clearAllErrors(form) {
  form.querySelectorAll(".field-error").forEach((el) => {
    el.textContent = "";
  });
  form.querySelectorAll(".is-invalid").forEach((el) => {
    el.classList.remove("is-invalid");
  });
}