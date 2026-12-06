document.addEventListener("DOMContentLoaded", () => {
    if (typeof lucide !== "undefined") lucide.createIcons();

    const API_BASE = "https://isp.huntjobs.co.ke/api/admin/sms";

    // --- AUTHENTICATION & SHELL ---
    const adminName = localStorage.getItem("adminName");
    if (!adminName) {
        window.location.href = "/register.html?view=login";
        return;
    }

    document.getElementById("navAvatar").textContent = adminName.substring(0, 2).toUpperCase();
    document.getElementById("navName").textContent = adminName;

    const sidebar = document.getElementById("sidebar");
    const mobileOverlay = document.getElementById("mobileOverlay");

    document.getElementById("mobileToggle").addEventListener("click", () => {
        sidebar.classList.toggle("open");
        mobileOverlay.classList.toggle("active");
    });
    mobileOverlay.addEventListener("click", () => {
        sidebar.classList.remove("open");
        mobileOverlay.classList.remove("active");
    });

    const profileToggleBtn = document.getElementById("profileToggleBtn");
    const profileDropdown = document.getElementById("profileDropdown");
    if (profileToggleBtn && profileDropdown) {
        profileToggleBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            profileDropdown.classList.toggle("active");
        });
        document.addEventListener("click", (e) => {
            if (!e.target.closest(".profile-dropdown-container")) {
                profileDropdown.classList.remove("active");
            }
        });
    }

    document.getElementById("logoutBtn").addEventListener("click", () => {
        localStorage.removeItem("adminName");
        window.location.href = "/register.html?view=login";
    });

    let ratePerSms = 0.85;
    let minTopupKes = 50;

    function showToast(message, type = "success") {
        const container = document.getElementById("toastContainer");
        const toast = document.createElement("div");
        toast.className = `toast ${type}`;
        const icon = type === "error" ? "alert-circle" : "check-circle";
        toast.innerHTML = `<i data-lucide="${icon}" width="18"></i> <span>${message}</span>`;
        container.appendChild(toast);
        if (typeof lucide !== "undefined") lucide.createIcons({ root: toast });
        requestAnimationFrame(() => toast.classList.add("show"));
        setTimeout(() => {
            toast.classList.remove("show");
            setTimeout(() => toast.remove(), 300);
        }, 3800);
    }

    function formatDate(isoStr) {
        if (!isoStr) return "—";
        try {
            return new Date(isoStr).toLocaleString("en-KE", {
                month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
            });
        } catch {
            return isoStr;
        }
    }

    // --- PRESET AMOUNT BUTTONS & LIVE UNIT CONVERTER ---
    const amountInput = document.getElementById("topupAmount");
    const estimatedUnitsText = document.getElementById("estimatedUnitsText");
    const presetButtons = document.querySelectorAll(".preset-btn");

    function updateEstimatedUnits() {
        const val = parseFloat(amountInput.value || "0");
        const units = val > 0 ? Math.floor(val / ratePerSms) : 0;
        estimatedUnitsText.textContent = `~${units.toLocaleString()} SMS units`;
    }

    presetButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            presetButtons.forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            amountInput.value = btn.dataset.amount;
            updateEstimatedUnits();
        });
    });

    amountInput.addEventListener("input", () => {
        const currentVal = amountInput.value.trim();
        presetButtons.forEach((b) => {
            b.classList.toggle("active", b.dataset.amount === currentVal);
        });
        updateEstimatedUnits();
    });

    // --- LOAD WALLET & TOP-UPS ---
    async function loadWallet() {
        const topupsBody = document.getElementById("smsTopupsBody");
        try {
            const res = await fetch(`${API_BASE}/wallet`);
            if (!res.ok) throw new Error("Failed to fetch SMS wallet");
            const data = await res.json();

            const balance = Number(data.balance || 0);
            ratePerSms = Number(data.rate_per_sms || 0.85);
            minTopupKes = Number(data.min_topup || 50);
            const units = Number(data.remaining_units || 0);
            const senderId = data.sender_id || "TALK-SASA";

            document.getElementById("smsBalanceDisplay").textContent =
                `KES ${balance.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            document.getElementById("smsUnitsDisplay").textContent = `${units.toLocaleString()} SMS`;
            document.getElementById("senderIdDisplay").textContent = senderId;

            const lowBanner = document.getElementById("lowBalanceBanner");
            if (lowBanner) {
                lowBanner.classList.toggle("show", balance < 20);
            }

            updateEstimatedUnits();

            const topups = data.topups || [];
            if (!topups.length) {
                topupsBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">No SMS wallet top-ups recorded yet.</td></tr>`;
                return;
            }

            topupsBody.innerHTML = topups.map((row) => {
                const st = String(row.status || "pending").toLowerCase();
                const pillClass = st === "completed" ? "status-sent" : st === "failed" ? "status-failed" : "status-pending";
                return `
                    <tr>
                        <td data-label="Date" style="white-space: nowrap;">${formatDate(row.created_at)}</td>
                        <td data-label="Description" style="font-weight: 600;">${row.transaction_type || "SMS Wallet Top-Up"}</td>
                        <td data-label="Receipt / Ref" style="font-family: monospace; font-weight: 600;">${row.receipt_number || row.reference || "—"}</td>
                        <td data-label="Amount" style="font-weight: 700;">KES ${Number(row.amount || 0).toLocaleString()}</td>
                        <td data-label="Status"><span class="status-pill ${pillClass}">${st.toUpperCase()}</span></td>
                    </tr>
                `;
            }).join("");
        } catch (err) {
            console.error("SMS wallet load error:", err);
            topupsBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--red); padding: 20px;">Failed to load SMS wallet history.</td></tr>`;
        }
    }

    // --- LOAD DELIVERY LEDGER ---
    async function loadLedger() {
        const tbody = document.getElementById("smsLedgerBody");
        try {
            const res = await fetch(`${API_BASE}/ledger`);
            if (!res.ok) throw new Error();
            const data = await res.json();

            let sentCount = 0;
            let failedCount = 0;
            data.forEach((log) => {
                const statusStr = String(log.status || "").toLowerCase();
                if (statusStr.includes("sent") || statusStr.includes("success")) sentCount++;
                else failedCount++;
            });

            document.getElementById("sentCountDisplay").textContent = sentCount.toLocaleString();
            document.getElementById("failedCountSub").textContent = `${failedCount.toLocaleString()} failed (last ${data.length})`;

            if (!data.length) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 24px;">No SMS dispatches recorded yet.</td></tr>`;
                return;
            }

            tbody.innerHTML = data.map((log) => {
                const statusStr = String(log.status || "");
                const isSent = statusStr.toLowerCase().includes("sent") || statusStr.toLowerCase().includes("success");
                const costVal = Number(log.cost || 0);
                const costText = costVal > 0 ? `KES ${costVal.toFixed(2)}` : "KES 0.00";
                const safeTitle = statusStr.replace(/"/g, "&quot;");
                const statusHtml = `<span class="status-pill ${isSent ? "status-sent" : "status-failed"}" title="${safeTitle}">${isSent ? "SENT" : "FAILED"}</span>`;

                return `
                    <tr>
                        <td data-label="Time" style="white-space: nowrap; font-weight: 500;">${formatDate(log.created_at)}</td>
                        <td data-label="Recipient" style="font-family: monospace; font-weight: 600;">${log.phone || "—"}</td>
                        <td data-label="Message" class="msg-cell">${log.message || ""}</td>
                        <td data-label="Cost" style="white-space: nowrap; font-weight: 600;">${costText}</td>
                        <td data-label="Status">${statusHtml}</td>
                    </tr>
                `;
            }).join("");
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--red); padding: 24px;">Failed to load SMS ledger.</td></tr>`;
        }
    }

    // --- INITIATE M-PESA SMS TOP-UP ---
    document.getElementById("formSmsTopup").addEventListener("submit", async (e) => {
        e.preventDefault();
        const amount = parseFloat(amountInput.value || "0");
        const phone = document.getElementById("topupPhone").value.trim();

        if (isNaN(amount) || amount < minTopupKes) {
            showToast(`Minimum top-up is KES ${minTopupKes}.`, "error");
            return;
        }
        if (!phone) {
            showToast("Enter an M-Pesa phone number.", "error");
            return;
        }

        const btn = document.getElementById("btnTopupSms");
        const originalHtml = `<i data-lucide="smartphone" width="16"></i> Top Up via M-Pesa`;
        btn.disabled = true;
        btn.innerHTML = `<i data-lucide="loader-2" width="16" class="spin"></i> Sending STK...`;
        if (typeof lucide !== "undefined") lucide.createIcons({ root: btn });

        try {
            const res = await fetch(`${API_BASE}/topup`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ amount, phone })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.detail || "Failed to send STK Push");

            showToast(data.message || "STK Push sent to your phone.");
            loadWallet();
            setTimeout(loadWallet, 5000);
            setTimeout(loadWallet, 15000);
        } catch (err) {
            showToast(err.message || "Could not initiate SMS top-up.", "error");
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
            if (typeof lucide !== "undefined") lucide.createIcons({ root: btn });
        }
    });

    // --- REFRESH ---
    document.getElementById("btnRefreshAll").addEventListener("click", () => {
        loadWallet();
        loadLedger();
        showToast("SMS wallet & ledger refreshed.");
    });

    updateEstimatedUnits();
    loadWallet();
    loadLedger();
});