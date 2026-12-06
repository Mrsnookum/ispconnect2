document.addEventListener("DOMContentLoaded", () => {
    if (typeof lucide !== "undefined") lucide.createIcons();

    // --- AUTHENTICATION & SHELL LOGIC ---
    const adminName = localStorage.getItem("adminName");
    if (!adminName) {
        window.location.href = "/register.html?view=login";
        return;
    }

    document.getElementById("navName").textContent = adminName;
    document.getElementById("navAvatar").textContent = adminName.substring(0, 2).toUpperCase();

    const profileToggleBtn = document.getElementById("profileToggleBtn");
    const profileDropdown = document.getElementById("profileDropdown");

    profileToggleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        profileDropdown.classList.toggle("active");
    });

    document.addEventListener("click", (e) => {
        if (!profileToggleBtn.contains(e.target) && !profileDropdown.contains(e.target)) {
            profileDropdown.classList.remove("active");
        }
    });

    document.getElementById("logoutBtn").addEventListener("click", () => {
        localStorage.removeItem("adminName");
        window.location.href = "/register.html?view=login";
    });

    const sidebar = document.getElementById("sidebar");
    const mobileOverlay = document.getElementById("mobileOverlay");
    const mobileToggle = document.getElementById("mobileToggle");

    function toggleSidebar() {
        sidebar.classList.toggle("open");
        mobileOverlay.classList.toggle("active");
    }

    mobileToggle.addEventListener("click", toggleSidebar);
    mobileOverlay.addEventListener("click", toggleSidebar);

    window.showToast = function (message, type = "success") {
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
    };

    // --- STATE ---
    const API_BASE = "https://isp.huntjobs.co.ke/api/admin";
    let allPayments = [];
    let currentFilter = "all";

    let allWalletEntries = [];
    let currentWalletFilter = "all";
    let currentFeeTiers = [];
    let minFeeTopupKes = 50;

    function formatDate(dateString) {
        if (!dateString) return "N/A";
        try {
            return new Date(dateString).toLocaleString("en-KE", {
                month: "short", day: "numeric",
                hour: "2-digit", minute: "2-digit"
            });
        } catch {
            return dateString;
        }
    }

    function formatKes(val) {
        return `KES ${Number(val || 0).toLocaleString("en-KE", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    }

    // --- TARIFF SCHEDULE MODAL ---
    const tariffModal = document.getElementById("tariffModal");
    const tariffTableBody = document.getElementById("tariffTableBody");

    function renderTariffTable() {
        if (!tariffTableBody) return;
        if (!currentFeeTiers.length) {
            tariffTableBody.innerHTML = `<tr><td colspan="2" style="text-align: center; color: var(--text-muted); padding: 16px;">Tariff schedule unavailable.</td></tr>`;
            return;
        }
        tariffTableBody.innerHTML = currentFeeTiers.map((tier) => {
            const minTxt = `KES ${Number(tier.min || 0).toLocaleString()}`;
            const rangeTxt = tier.max == null
                ? `${minTxt}+`
                : `${minTxt} – KES ${Number(tier.max).toLocaleString()}`;
            return `
                <tr>
                    <td style="font-weight: 500;">${rangeTxt}</td>
                    <td class="tariff-fee">KES ${Number(tier.fee || 0).toLocaleString()}</td>
                </tr>
            `;
        }).join("");
    }

    function openTariffModal() {
        renderTariffTable();
        if (tariffModal) tariffModal.classList.add("active");
    }

    function closeTariffModal() {
        if (tariffModal) tariffModal.classList.remove("active");
    }

    document.getElementById("btnViewTariffs")?.addEventListener("click", openTariffModal);
    document.getElementById("btnCloseTariff")?.addEventListener("click", closeTariffModal);
    tariffModal?.addEventListener("click", (e) => {
        if (e.target === tariffModal) closeTariffModal();
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeTariffModal();
    });

    // --- TRANSACTION FEE WALLET ---
    const feeAmountInput = document.getElementById("feeTopupAmount");
    const feePresetButtons = document.querySelectorAll("#feePresetButtons .preset-btn");

    feePresetButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            feePresetButtons.forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            if (feeAmountInput) feeAmountInput.value = btn.dataset.amount;
        });
    });

    if (feeAmountInput) {
        feeAmountInput.addEventListener("input", () => {
            const val = feeAmountInput.value.trim();
            feePresetButtons.forEach((b) => {
                b.classList.toggle("active", b.dataset.amount === val);
            });
        });
    }

    async function loadFeeWallet() {
        const tbody = document.getElementById("feeWalletLedgerBody");
        try {
            const res = await fetch(`${API_BASE}/fee-wallet`);
            if (!res.ok) throw new Error("Failed to load fee wallet");
            const data = await res.json();

            const balance = Number(data.balance || 0);
            const totalDeducted = Number(data.total_deducted || 0);
            const rateLabel = data.fee_rate_label || "Tiered (From KES 1)";
            const lowThreshold = Number(data.low_balance_threshold ?? 50);
            const graceLimit = Number(data.grace_limit ?? -50);
            minFeeTopupKes = Number(data.min_topup || 50);
            currentFeeTiers = Array.isArray(data.fee_tiers) ? data.fee_tiers : [];

            const balanceEl = document.getElementById("feeWalletBalanceDisplay");
            const statusSubEl = document.getElementById("feeWalletStatusSub");
            const rateEl = document.getElementById("feeWalletRateDisplay");
            const badgeEl = document.getElementById("feeRateBadge");
            const deductedEl = document.getElementById("feeTotalDeductedDisplay");
            const alertBanner = document.getElementById("lowFeeWalletBanner");
            const alertText = document.getElementById("lowFeeWalletText");

            if (balanceEl) {
                balanceEl.textContent = formatKes(balance);
                balanceEl.style.color = balance <= 0 ? "var(--red)" : "#047857";
            }
            if (rateEl) rateEl.textContent = rateLabel;
            if (badgeEl) {
                badgeEl.innerHTML = `<i data-lucide="layers" width="13"></i> ${rateLabel}`;
                if (typeof lucide !== "undefined") lucide.createIcons({ root: badgeEl });
            }
            if (deductedEl) deductedEl.textContent = formatKes(totalDeducted);

            if (alertBanner && alertText && statusSubEl) {
                if (balance <= graceLimit) {
                    alertBanner.classList.add("show", "danger");
                    alertText.textContent = `Transaction Fee Wallet depleted (${formatKes(balance)}). Customer M-Pesa checkouts are paused until you top up.`;
                    statusSubEl.textContent = "Paused • Top up to resume checkouts";
                } else if (balance < lowThreshold) {
                    alertBanner.classList.add("show");
                    alertBanner.classList.remove("danger");
                    alertText.textContent = `Transaction Fee Wallet is low (${formatKes(balance)}). Top up via M-Pesa to avoid checkout interruptions.`;
                    statusSubEl.textContent = "Low balance • Top up soon";
                } else {
                    alertBanner.classList.remove("show", "danger");
                    statusSubEl.textContent = "Active for M-Pesa checkouts";
                }
            }

            allWalletEntries = data.ledger || [];
            renderWalletLedger();
        } catch (err) {
            console.error("Fee wallet load error:", err);
            if (tbody) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--red); padding: 20px;">Failed to load fee wallet activity.</td></tr>`;
            }
        }
    }

    function renderWalletLedger() {
        const tbody = document.getElementById("feeWalletLedgerBody");
        if (!tbody) return;

        const filtered = allWalletEntries.filter((row) => {
            const entryType = String(row.entry_type || (row.service_key === "fee_deduction" ? "fee" : "topup")).toLowerCase();
            if (currentWalletFilter === "topup" && entryType !== "topup") return false;
            if (currentWalletFilter === "fee" && entryType !== "fee") return false;
            return true;
        });

        if (!filtered.length) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">No fee wallet activity recorded yet.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map((row) => {
            const entryType = String(row.entry_type || (row.service_key === "fee_deduction" ? "fee" : "topup")).toLowerCase();
            const isFee = entryType === "fee";
            const st = String(row.status || "pending").toLowerCase();
            const statusClass = st === "completed" ? "status-success" : st === "failed" ? "status-failed" : "status-pending";
            const amountVal = Math.abs(Number(row.amount || 0));
            const amountHtml = isFee
                ? `<span class="amount-debit">- ${formatKes(amountVal)}</span>`
                : `<span class="amount-credit">+ ${formatKes(amountVal)}</span>`;

            return `
                <tr>
                    <td data-label="Date" style="font-weight: 500;">${formatDate(row.created_at)}</td>
                    <td data-label="Description" style="font-weight: 600;">${row.transaction_type || (isFee ? "Transaction Fee Cut" : "Fee Wallet Top-Up")}</td>
                    <td data-label="Receipt / Ref"><span class="code-pill">${row.receipt_number || row.reference || "—"}</span></td>
                    <td data-label="Amount">${amountHtml}</td>
                    <td data-label="Status"><span class="status-pill ${statusClass}">${st.toUpperCase()}</span></td>
                </tr>
            `;
        }).join("");
    }

    const walletFilterBtns = document.querySelectorAll("#walletFilterTabs .filter-btn");
    walletFilterBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            walletFilterBtns.forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            currentWalletFilter = btn.getAttribute("data-wfilter") || "all";
            renderWalletLedger();
        });
    });

    const formFeeTopup = document.getElementById("formFeeWalletTopup");
    if (formFeeTopup) {
        formFeeTopup.addEventListener("submit", async (e) => {
            e.preventDefault();
            const amount = parseFloat(feeAmountInput.value || "0");
            const phone = document.getElementById("feeTopupPhone").value.trim();

            if (isNaN(amount) || amount < minFeeTopupKes) {
                showToast(`Minimum top-up is KES ${minFeeTopupKes}.`, "error");
                return;
            }
            if (!phone) {
                showToast("Enter an M-Pesa phone number.", "error");
                return;
            }

            const btn = document.getElementById("btnTopupFeeWallet");
            const originalHtml = `<i data-lucide="smartphone" width="16"></i> Top Up via M-Pesa`;
            btn.disabled = true;
            btn.innerHTML = `<i data-lucide="loader-2" width="16" class="spin"></i> Sending STK...`;
            if (typeof lucide !== "undefined") lucide.createIcons({ root: btn });

            try {
                const res = await fetch(`${API_BASE}/fee-wallet/topup`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ amount, phone })
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(data.detail || "Failed to send STK Push");

                showToast(data.message || "STK Push sent to your phone.");
                loadFeeWallet();
                setTimeout(loadFeeWallet, 5000);
                setTimeout(loadFeeWallet, 15000);
            } catch (err) {
                showToast(err.message || "Could not initiate wallet top-up.", "error");
            } finally {
                btn.disabled = false;
                btn.innerHTML = originalHtml;
                if (typeof lucide !== "undefined") lucide.createIcons({ root: btn });
            }
        });
    }

    // --- CUSTOMER PAYMENTS LEDGER ---
    async function loadPayments() {
        try {
            const res = await fetch(`${API_BASE}/payments-ledger`);
            if (!res.ok) throw new Error("Failed to load payments");
            allPayments = await res.json();

            updateKPIs(allPayments);
            renderPayments();
        } catch (err) {
            console.error(err);
            showToast("Failed to fetch payments from database.", "error");
        }
    }

    function updateKPIs(data) {
        let revenue = 0;
        let completed = 0;
        let failed = 0;
        let smsSent = 0;

        data.forEach((p) => {
            const stat = String(p.status || "").toLowerCase();
            if (stat === "completed") {
                revenue += Number(p.amount || 0);
                completed++;
            } else {
                failed++;
            }
            if (p.sms_sent) smsSent++;
        });

        document.getElementById("kpi-revenue").textContent = `KES ${revenue.toLocaleString()}`;
        document.getElementById("kpi-transactions").textContent = data.length.toLocaleString();
        const completedSub = document.getElementById("kpi-completed-sub");
        if (completedSub) completedSub.textContent = `${completed.toLocaleString()} completed`;
        document.getElementById("kpi-failed").textContent = failed.toLocaleString();

        const smsPercent = completed > 0 ? Math.round((smsSent / completed) * 100) : 0;
        document.getElementById("kpi-sms").textContent = `${smsPercent}%`;
    }

    function renderPayments() {
        const tbody = document.getElementById("payments-tbody");
        const searchTerm = (document.getElementById("searchPayments").value || "").toLowerCase();

        const filteredData = allPayments.filter((p) => {
            const stat = String(p.status || "").toLowerCase();
            if (currentFilter === "completed" && stat !== "completed") return false;
            if (currentFilter === "failed" && stat === "completed") return false;

            const mpesa = (p.mpesa_receipt_number || "").toLowerCase();
            const phone = (p.phone || "").toLowerCase();
            const voucher = (p.voucher_code || "").toLowerCase();

            return mpesa.includes(searchTerm) || phone.includes(searchTerm) || voucher.includes(searchTerm);
        });

        if (filteredData.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 24px;">No matching transactions found.</td></tr>`;
            return;
        }

        tbody.innerHTML = filteredData.map((p) => {
            const stat = String(p.status || "").toLowerCase();
            const statusClass = stat === "completed" ? "status-success" : stat === "pending" ? "status-pending" : "status-failed";

            const mpesaDisplay = p.mpesa_receipt_number
                ? `<span class="code-pill">${p.mpesa_receipt_number}</span>`
                : `<span style="color:var(--text-muted); font-size:0.75rem;">Pending</span>`;
            const voucherDisplay = p.voucher_code
                ? `<span class="code-pill" style="color:var(--primary); border-color:var(--primary-light); background:var(--primary-light);">${p.voucher_code}</span>`
                : `<span style="color:var(--text-muted); font-size:0.75rem;">None</span>`;

            return `
                <tr>
                    <td data-label="Date" style="font-weight: 500;">${formatDate(p.created_at)}</td>
                    <td data-label="Phone" style="font-weight: 600;">${p.phone || "Unknown"}</td>
                    <td data-label="M-Pesa">${mpesaDisplay}</td>
                    <td data-label="Voucher">${voucherDisplay}</td>
                    <td data-label="Amount" style="font-weight: 600;">KES ${Number(p.amount || 0).toLocaleString()}</td>
                    <td data-label="Status"><span class="status-pill ${statusClass}">${stat.toUpperCase()}</span></td>
                    <td data-label="Actions" style="text-align: right;">
                        <button class="action-btn" onclick="copyText('${p.voucher_code || ""}')" title="Copy Voucher">
                            <i data-lucide="copy" width="15"></i>
                        </button>
                        <button class="action-btn" onclick="resendSMS('${p.id}')" title="Resend SMS">
                            <i data-lucide="message-square" width="15"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join("");

        if (typeof lucide !== "undefined") lucide.createIcons();
    }

    // Table Actions
    window.copyText = function (text) {
        if (!text) {
            showToast("No voucher code available to copy.", "error");
            return;
        }
        navigator.clipboard.writeText(text).then(() => {
            showToast(`Voucher ${text} copied to clipboard!`, "success");
        });
    };

    window.resendSMS = function (id) {
        showToast("SMS resend triggered. Feature coming soon!", "success");
    };

    // Scoped Payments Filter Tabs, Search & Refresh
    const paymentFilterBtns = document.querySelectorAll(".filter-btn[data-filter]");
    paymentFilterBtns.forEach((btn) => {
        btn.addEventListener("click", (e) => {
            paymentFilterBtns.forEach((b) => b.classList.remove("active"));
            e.currentTarget.classList.add("active");
            currentFilter = e.currentTarget.getAttribute("data-filter");
            renderPayments();
        });
    });

    document.getElementById("searchPayments").addEventListener("input", renderPayments);

    document.getElementById("btnRefreshAll")?.addEventListener("click", () => {
        loadFeeWallet();
        loadPayments();
        showToast("Fee wallet & payments ledger refreshed.", "success");
    });

    // Initial Load
    loadFeeWallet();
    loadPayments();
});