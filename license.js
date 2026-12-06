document.addEventListener("DOMContentLoaded", () => {
    if (typeof lucide !== "undefined") lucide.createIcons();

    const API_BASE = "https://isp.huntjobs.co.ke/api/admin/license";

    const adminName = localStorage.getItem("adminName");
    if (!adminName) {
        window.location.href = "/register.html?view=login";
        return;
    }

    document.getElementById("navName").textContent = adminName;
    document.getElementById("navAvatar").textContent = adminName.substring(0, 2).toUpperCase();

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

    const profileBtn = document.getElementById("profileToggleBtn");
    const profileDropdown = document.getElementById("profileDropdown");
    profileBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        profileDropdown.classList.toggle("active");
    });
    document.addEventListener("click", (e) => {
        if (!e.target.closest(".profile-dropdown-container")) {
            profileDropdown.classList.remove("active");
        }
    });

    document.getElementById("logoutBtn").addEventListener("click", () => {
        localStorage.removeItem("adminName");
        window.location.href = "/register.html?view=login";
    });

    let currentItems = [];
    let currentLedger = [];
    let pendingKeys = [];

    function showToast(message, type = "success") {
        const container = document.getElementById("toastContainer");
        const toast = document.createElement("div");
        toast.className = `toast ${type}`;
        toast.innerHTML = `<i data-lucide="${type === "error" ? "alert-circle" : "check-circle"}" width="18"></i><span>${message}</span>`;
        container.appendChild(toast);
        if (typeof lucide !== "undefined") lucide.createIcons({ root: toast });
        requestAnimationFrame(() => toast.classList.add("show"));
        setTimeout(() => {
            toast.classList.remove("show");
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    }

    function formatDate(isoStr) {
        if (!isoStr) return "—";
        try {
            return new Date(isoStr).toLocaleString("en-KE", {
                month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit"
            });
        } catch {
            return isoStr;
        }
    }

    function formatCycleLabel(cycle) {
        if (cycle === "annual") return "Annual";
        if (cycle === "quarterly") return "Quarterly (3M)";
        return "Monthly";
    }

    function getServiceIcon(key) {
        if (key === "vps") return "server";
        if (key === "hosting") return "globe";
        if (key === "domain") return "at-sign";
        return "shield";
    }

    function updateSidebarCard(data) {
        const badgeEl = document.getElementById("sidebarLicBadge");
        if (badgeEl) {
            const isDanger = data.badge_state === "expired";
            const isWarn = data.badge_state === "expiring_soon";
            const dotColor = isDanger ? "#EF4444" : isWarn ? "#F59E0B" : "#10B981";
            badgeEl.style.color = isDanger ? "#F87171" : isWarn ? "#FBBF24" : "#34D399";
            badgeEl.innerHTML = `<span class="lic-live-dot" style="background:${dotColor};box-shadow:0 0 8px ${dotColor};"></span> ${data.badge_label || "LIVE"}`;
        }

        const mapIds = { vps: "sb-vps", hosting: "sb-hosting", domain: "sb-domain" };
        (data.items || []).forEach(item => {
            const el = document.getElementById(mapIds[item.service_key]);
            if (!el) return;
            if (item.status === "expired") {
                el.textContent = "Expired";
                el.className = "lic-row-val danger";
            } else if (item.status === "expiring_soon" || item.days_left <= 14) {
                el.textContent = `${item.days_left} days left`;
                el.className = "lic-row-val warn";
            } else if (item.billing_cycle === "quarterly") {
                el.textContent = "Active (3m)";
                el.className = "lic-row-val";
            } else {
                el.textContent = item.billing_cycle === "monthly" ? `${item.days_left} days left` : "Active";
                el.className = "lic-row-val";
            }
        });
    }

    function renderServices() {
        const tbody = document.getElementById("licenseServicesBody");
        const q = (document.getElementById("searchServices").value || "").trim().toLowerCase();

        const filtered = currentItems.filter(i => {
            if (!q) return true;
            return `${i.service_name} ${i.description} ${i.billing_cycle}`.toLowerCase().includes(q);
        });

        if (!filtered.length) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:24px;">No infrastructure services found.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map(item => {
            let pillClass = "pill-active";
            let label = item.billing_cycle === "monthly" ? `${item.days_left} Days Left` : "Active";
            if (item.status === "expired") {
                pillClass = "pill-expired";
                label = "Expired";
            } else if (item.status === "expiring_soon") {
                pillClass = "pill-warn";
                label = `${item.days_left} Days Left`;
            }

            const cycleText = formatCycleLabel(item.billing_cycle);
            return `
                <tr>
                    <td data-label="Service">
                        <div class="service-cell">
                            <div class="service-icon"><i data-lucide="${getServiceIcon(item.service_key)}" width="17"></i></div>
                            <div>
                                <div class="service-name">${item.service_name}</div>
                                <div class="service-desc">${item.description || ""}</div>
                            </div>
                        </div>
                    </td>
                    <td data-label="Cost" style="font-weight: 700;">KES ${Number(item.amount || 0).toLocaleString()}</td>
                    <td data-label="Cycle">${cycleText}</td>
                    <td data-label="Status"><span class="status-pill ${pillClass}"><span class="dot"></span> ${label}</span></td>
                    <td data-label="Action" style="text-align: right;">
                        <button type="button" class="btn-primary" style="padding: 8px 14px; font-size: 0.78rem;" onclick="openRenewModal(['${item.service_key}'])">
                            Renew Now <i data-lucide="arrow-right" width="14"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join("");

        if (typeof lucide !== "undefined") lucide.createIcons();
    }

    function renderLedger() {
        const tbody = document.getElementById("licenseLedgerBody");
        const q = (document.getElementById("searchServices").value || "").trim().toLowerCase();

        const filtered = currentLedger.filter(row => {
            if (!q) return true;
            return `${row.transaction_type} ${row.receipt_number || ""} ${row.reference || ""}`.toLowerCase().includes(q);
        });

        if (!filtered.length) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px;">No billing receipts recorded yet.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map(row => {
            const st = String(row.status || "pending").toLowerCase();
            const pillClass = st === "completed" ? "pill-active" : st === "failed" ? "pill-expired" : "pill-warn";
            const statusLabel = st.charAt(0).toUpperCase() + st.slice(1);
            return `
                <tr>
                    <td data-label="Date" style="white-space: nowrap;">${formatDate(row.created_at)}</td>
                    <td data-label="Type" style="font-weight: 600;">${row.transaction_type}</td>
                    <td data-label="Method">${row.payment_method || "M-Pesa"}</td>
                    <td data-label="Receipt" style="font-family: monospace; font-weight: 600;">${row.receipt_number || row.reference || "—"}</td>
                    <td data-label="Amount" style="font-weight: 700;">KES ${Number(row.amount || 0).toLocaleString()}</td>
                    <td data-label="Status"><span class="status-pill ${pillClass}"><span class="dot"></span> ${statusLabel}</span></td>
                </tr>
            `;
        }).join("");

        if (typeof lucide !== "undefined") lucide.createIcons();
    }

    function openRenewModal(keys) {
        const chosen = currentItems.filter(i => keys.includes(i.service_key));
        if (!chosen.length) {
            showToast("No services selected for renewal.", "error");
            return;
        }
        pendingKeys = chosen.map(c => c.service_key);
        const total = chosen.reduce((sum, c) => sum + Number(c.amount || 0), 0);

        document.getElementById("renewModalSummary").innerHTML = `
            ${chosen.map(c => `
                <div class="modal-summary-row">
                    <span>${c.service_name} (${formatCycleLabel(c.billing_cycle)})</span>
                    <strong>KES ${Number(c.amount || 0).toLocaleString()}</strong>
                </div>
            `).join("")}
            <div class="modal-summary-total">
                <span>Total Due</span>
                <span style="color: var(--primary);">KES ${total.toLocaleString()}</span>
            </div>
        `;
        document.getElementById("renewModal").classList.add("active");
        if (typeof lucide !== "undefined") lucide.createIcons();
    }

    function closeRenewModal() {
        pendingKeys = [];
        document.getElementById("renewModal").classList.remove("active");
    }

    window.openRenewModal = openRenewModal;

    async function loadLicenseData() {
        try {
            const res = await fetch(API_BASE);
            if (!res.ok) throw new Error("Failed to load license data");
            const data = await res.json();
            currentItems = data.items || [];
            currentLedger = data.ledger || [];
            updateSidebarCard(data);
            renderServices();
            renderLedger();
        } catch (err) {
            console.error(err);
            showToast("Could not load license & billing data.", "error");
        }
    }

    document.getElementById("btnRefreshLicense").addEventListener("click", () => {
        loadLicenseData();
        showToast("License status & receipts refreshed.");
    });

    document.getElementById("btnRenewAll").addEventListener("click", () => {
        if (!currentItems.length) return;
        openRenewModal(currentItems.map(i => i.service_key));
    });

    document.getElementById("searchServices").addEventListener("input", () => {
        renderServices();
        renderLedger();
    });

    document.getElementById("btnCancelRenew").addEventListener("click", closeRenewModal);
    document.getElementById("renewModal").addEventListener("click", (e) => {
        if (e.target.id === "renewModal") closeRenewModal();
    });

    document.getElementById("formRenewLicense").addEventListener("submit", async (e) => {
        e.preventDefault();
        const phone = document.getElementById("renewPhoneInput").value.trim();
        const btn = document.getElementById("btnConfirmRenew");
        btn.disabled = true;
        btn.innerHTML = `<i data-lucide="loader-2" width="15" class="spin"></i> Sending STK...`;
        if (typeof lucide !== "undefined") lucide.createIcons({ root: btn });

        try {
            const res = await fetch(`${API_BASE}/renew`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ service_keys: pendingKeys, phone })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.detail || "Renewal failed");

            showToast(data.message || "STK Push sent to your phone.");
            closeRenewModal();
            setTimeout(loadLicenseData, 4000);
            setTimeout(loadLicenseData, 15000);
        } catch (err) {
            showToast(err.message || "Failed to initiate renewal.", "error");
        } finally {
            btn.disabled = false;
            btn.innerHTML = `<i data-lucide="smartphone" width="15"></i> Send STK Push`;
            if (typeof lucide !== "undefined") lucide.createIcons({ root: btn });
        }
    });

    loadLicenseData();
});