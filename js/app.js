const $ = (id) => document.getElementById(id);
let activeChallengeId = "";
let resendTimer = null;

function baseUrl() {
  return $("apiBase").value.trim().replace(/\/+$/, "");
}
function notice(id, msg, type = "") {
  const el = $(id);
  el.textContent = msg;
  el.className = `notice ${type}`.trim();
}
function display(status, body, ms) {
  $("httpStatus").textContent = status ? `HTTP ${status}` : "Network error";
  $("httpStatus").className = status >= 200 && status < 300 ? "ok" : "bad";
  $("responseTime").textContent = ms == null ? "" : `${ms} ms`;
  $("responseBody").textContent =
    typeof body === "string" ? body : JSON.stringify(body, null, 2);
}
async function callApi(path, payload, method = "POST") {
  const start = performance.now();
  try {
    const response = await fetch(`${baseUrl()}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    const raw = await response.text();
    let body;
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      body = raw;
    }
    display(response.status, body, Math.round(performance.now() - start));
    return { ok: response.ok, status: response.status, body };
  } catch (e) {
    display(
      null,
      {
        error: e.message,
        hint: "Check that the backend is running and CORS allows this page.",
      },
      Math.round(performance.now() - start),
    );
    throw e;
  }
}
function countdown(seconds) {
  clearInterval(resendTimer);
  let left = Math.max(0, Number(seconds) || 0);
  $("resendButton").disabled = true;
  const tick = () => {
    $("resendCountdown").textContent = left
      ? `Resend available in ${left} seconds.`
      : "You can request another OTP.";
    if (left <= 0) {
      clearInterval(resendTimer);
      $("resendButton").disabled = !activeChallengeId;
      return;
    }
    left--;
  };
  tick();
  resendTimer = setInterval(tick, 1000);
}
$("requestForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("requestButton").disabled = true;
  try {
    const r = await callApi("/otp/request", {
      insuranceNumber: $("insuranceNumber").value.trim(),
      mobile: $("mobile").value.trim(),
    });
    const d = r.body?.data;
    if (r.ok && d?.challengeId) {
      activeChallengeId = d.challengeId;
      $("challengeDisplay").textContent = activeChallengeId;
      $("copyChallenge").disabled = false;
      $("verifyButton").disabled = false;
      $("verifyState").textContent = "OTP sent";
      $("requestState").textContent = "OTP sent";
      $("resultCard").hidden = true;
      $("otp").value = "";
      notice(
        "requestNotice",
        `OTP sent to ${d.mobileMasked || "your registered mobile number"}. Check the SMS.`,
        "success",
      );
      notice(
        "verifyNotice",
        "Enter the latest OTP. A successful resend invalidates the previous OTP.",
      );
      countdown(d.resendAfter ?? 30);
    } else
      notice(
        "requestNotice",
        r.body?.message || "OTP request rejected.",
        "error",
      );
  } catch {
    notice(
      "requestNotice",
      "Unable to reach the API. Check connection settings.",
      "error",
    );
  } finally {
    $("requestButton").disabled = false;
  }
});
$("verifyForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const otp = $("otp").value.trim();
  if (!activeChallengeId || !/^\d{6}$/.test(otp)) {
    notice("verifyNotice", "Enter the exactly six-digit OTP.", "error");
    return;
  }
  $("verifyButton").disabled = true;
  try {
    const r = await callApi("/otp/verify", {
      challengeId: activeChallengeId,
      otp,
    });
    if (r.ok && r.body?.data?.verified === true) {
      const beneficiaryName = r.body.data.beneficiaryName?.trim();

      $("verifyState").textContent = "Verified";
      $("resultCard").hidden = false;

      $("resultText").textContent = beneficiaryName
        ? `Welcome, ${beneficiaryName}! Your ESI beneficiary verification was successful.`
        : r.body.data.message || "Your verification was successful.";

      notice("verifyNotice", "Your verification is complete.", "success");

      activeChallengeId = "";
      $("challengeDisplay").textContent = "Verification completed";
      $("copyChallenge").disabled = true;
      $("resendButton").disabled = true;
      clearInterval(resendTimer);
      $("resendCountdown").textContent = "This challenge has been completed.";
    } else {
      notice(
        "verifyNotice",
        r.body?.message || "OTP verification failed.",
        "error",
      );
      $("verifyButton").disabled = false;
    }
  } catch {
    notice(
      "verifyNotice",
      "Unable to reach the API. Check connection settings.",
      "error",
    );
    $("verifyButton").disabled = false;
  }
});
$("resendButton").addEventListener("click", async () => {
  if (!activeChallengeId) return;
  $("resendButton").disabled = true;
  try {
    const r = await callApi("/otp/resend", { challengeId: activeChallengeId });
    if (r.ok) {
      $("otp").value = "";
      $("verifyState").textContent = "New OTP sent";
      notice(
        "verifyNotice",
        "A new OTP was sent. Use the latest OTP. The previous OTP is no longer valid.",
        "success",
      );
      countdown(r.body?.data?.resendAfter ?? 60);
    } else {
      notice(
        "verifyNotice",
        r.body?.message || "Resend request rejected.",
        "error",
      );
      const wait = Number(r.body?.retryAfter ?? 0);
      if (wait > 0) countdown(wait);
      else $("resendButton").disabled = false;
    }
  } catch {
    notice(
      "verifyNotice",
      "Unable to reach the API. Check connection settings.",
      "error",
    );
    $("resendButton").disabled = false;
  }
});
$("copyChallenge").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(activeChallengeId);
    $("copyChallenge").textContent = "Copied";
    setTimeout(() => ($("copyChallenge").textContent = "Copy ID"), 1300);
  } catch {
    notice("verifyNotice", "Copy the challenge ID manually.", "error");
  }
});
$("healthButton").addEventListener("click", async () => {
  $("healthStatus").textContent = "Checking...";
  try {
    const r = await callApi("/health", null, "GET");
    $("healthStatus").textContent = r.ok ? "API reachable" : `HTTP ${r.status}`;
  } catch {
    $("healthStatus").textContent = "Connection failed";
  }
});
$("clearLog").addEventListener("click", () => {
  $("httpStatus").textContent = "No request yet";
  $("httpStatus").className = "";
  $("responseTime").textContent = "";
  $("responseBody").textContent = "API responses will appear here.";
});
