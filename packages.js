document.addEventListener("DOMContentLoaded", () => {
    // 1. Initialize Icons
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    // Works on localhost, 127.0.0.1, and GitHub Pages — auto-switches to client's own domain on their VPS
    const isDevOrGithub =
        window.location.hostname.includes('github.io') ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname === 'localhost';

    const ROOT_API = isDevOrGithub
        ? "https://isp.huntjobs.co.ke"
        : window.location.origin;

    const API_BASE = `${ROOT_API}/api/admin`;
    const PROVISION_API = `${ROOT_API}/api/provision`;

    // --- 2. AUTHENTICATION & SHELL LOGIC ---
    const adminName = localStorage.getItem("adminName") || "Admin";
    const ispToken = localStorage.getItem("isp_token") || "";
    const companyName = localStorage.getItem("companyName");

    function authHeaders(extra = {}) {
        const headers = { ...extra };
        if (ispToken) {
            headers["Authorization"] = `Bearer ${ispToken}`;
        }
        return headers;
    }

    const navNameEl = document.getElementById("navName");
    const navAvatarEl = document.getElementById("navAvatar");
    if (navNameEl) navNameEl.textContent = adminName;
    if (navAvatarEl) navAvatarEl.textContent = adminName.substring(0, 2).toUpperCase();

    if (companyName) {
        const sidebarLogo = document.getElementById("sidebar-logo-text");
        const navCompany = document.getElementById("navCompany");
        if (sidebarLogo) sidebarLogo.textContent = companyName;
        if (navCompany) navCompany.textContent = companyName;
    }

    const profileToggleBtn = document.getElementById("profileToggleBtn");
    const profileDropdown = document.getElementById("profileDropdown");

    if (profileToggleBtn && profileDropdown) {
        profileToggleBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            profileDropdown.classList.toggle("active");
        });

        document.addEventListener("click", (e) => {
            if (!profileToggleBtn.contains(e.target) && !profileDropdown.contains(e.target)) {
                profileDropdown.classList.remove("active");
            }
        });
    }

    document.getElementById("logoutBtn")?.addEventListener("click", () => {
        localStorage.removeItem("adminName");
        localStorage.removeItem("isp_token");
        localStorage.removeItem("companyName");
        window.location.href = 'index.html';
    });

    const sidebar = document.getElementById("sidebar");
    const mobileOverlay = document.getElementById("mobileOverlay");
    const mobileToggle = document.getElementById("mobileToggle");

    function toggleSidebar() {
        sidebar?.classList.toggle("open");
        mobileOverlay?.classList.toggle("active");
    }

    mobileToggle?.addEventListener("click", toggleSidebar);
    mobileOverlay?.addEventListener("click", toggleSidebar);

    function checkAuthError(res) {
        if (res.status === 401 || res.status === 403) {
            localStorage.removeItem("adminName");
            localStorage.removeItem("isp_token");
            window.location.href = 'index.html';
            return true;
        }
        return false;
    }

    window.showToast = function(message, type = "error") {
        const container = document.getElementById("toastContainer");
        if (!container) return;
        const toast = document.createElement("div");
        toast.className = `toast ${type}`;
        const icon = type === "error" ? "alert-circle" : "check-circle";
        toast.innerHTML = `<i data-lucide="${icon}" width="18"></i> <span>${message}</span>`;
        container.appendChild(toast);
        if (typeof lucide !== 'undefined') lucide.createIcons({ root: toast });
        setTimeout(() => toast.classList.add("show"), 10);
        setTimeout(() => {
            toast.classList.remove("show");
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    };

    // --- 3. CUSTOM CONFIRM MODAL LOGIC ---
    const confirmModal = document.getElementById('confirmModal');
    let pendingConfirmCallback = null;

    function showCustomConfirm(title, message, btnText, btnColor, iconName, iconColor, bgLightColor, callback) {
        document.getElementById('confirmTitle').textContent = title;
        document.getElementById('confirmMessage').textContent = message;

        const acceptBtn = document.getElementById('acceptConfirmBtn');
        acceptBtn.textContent = btnText;
        acceptBtn.style.background = btnColor;

        const icon = document.getElementById('confirmIcon');
        icon.setAttribute('data-lucide', iconName);
        icon.style.color = iconColor;

        document.getElementById('confirmIconBg').style.background = bgLightColor;

        if (typeof lucide !== 'undefined') lucide.createIcons({ root: confirmModal });

        pendingConfirmCallback = callback;
        confirmModal.classList.add('active');
    }

    document.getElementById('cancelConfirmBtn').addEventListener('click', () => {
        confirmModal.classList.remove('active');
        pendingConfirmCallback = null;
    });

    document.getElementById('acceptConfirmBtn').addEventListener('click', () => {
        confirmModal.classList.remove('active');
        if (pendingConfirmCallback) pendingConfirmCallback();
    });

    // --- 4. PACKAGES PAGE LOGIC ---
    let currentPackages = [];
    let availableRouters = [];
    let activeTypeFilter = 'ALL';

    // --- CUSTOM ROUTER DROPDOWN ---
    const routerCustomSelect = document.getElementById('routerCustomSelect');
    const routerSelectTrigger = document.getElementById('routerSelectTrigger');
    const routerSelectLabel = document.getElementById('routerSelectLabel');
    const routerSelectMenu = document.getElementById('routerSelectMenu');
    const pkgRouterIdInput = document.getElementById('pkgRouterId');

    function setSelectedRouter(routerId = '') {
        const cleanId = routerId || '';
        if (pkgRouterIdInput) pkgRouterIdInput.value = cleanId;

        const matched = availableRouters.find(r => r.id === cleanId);
        if (routerSelectLabel) {
            routerSelectLabel.textContent = matched
                ? (matched.name || matched.identity)
                : 'All Routers (Global)';
        }

        if (routerSelectTrigger) {
            const leftIcon = routerSelectTrigger.querySelector('.trigger-left i, .trigger-left svg');
            if (leftIcon) {
                const iconEl = document.createElement('i');
                iconEl.setAttribute('data-lucide', matched ? 'hard-drive' : 'globe');
                iconEl.setAttribute('width', '15');
                iconEl.setAttribute('color', 'var(--blue)');
                leftIcon.replaceWith(iconEl);
                if (typeof lucide !== 'undefined') lucide.createIcons({ root: routerSelectTrigger });
            }
        }

        if (routerSelectMenu) {
            routerSelectMenu.querySelectorAll('.custom-select-option').forEach(opt => {
                opt.classList.toggle('selected', (opt.dataset.value || '') === cleanId);
            });
        }
    }

    function renderRouterOptions() {
        if (!routerSelectMenu) return;
        const currentVal = pkgRouterIdInput ? pkgRouterIdInput.value : '';

        const items = [
            `
            <button type="button" class="custom-select-option ${!currentVal ? 'selected' : ''}" data-value="">
                <span>All Routers (Global)</span>
                <span class="opt-sub">Shown everywhere</span>
            </button>
            `,
            ...availableRouters.map(r => {
                const label = r.name || r.identity || 'Unnamed Router';
                const sub = r.location && r.location !== 'Unassigned' ? r.location : (r.identity || '');
                const isSel = currentVal === r.id ? 'selected' : '';
                return `
                    <button type="button" class="custom-select-option ${isSel}" data-value="${r.id}">
                        <span>${label}</span>
                        <span class="opt-sub">${sub}</span>
                    </button>
                `;
            })
        ];

        routerSelectMenu.innerHTML = items.join('');
        routerSelectMenu.querySelectorAll('.custom-select-option').forEach(opt => {
            opt.addEventListener('click', () => {
                setSelectedRouter(opt.dataset.value || '');
                routerCustomSelect?.classList.remove('open');
                routerSelectTrigger?.setAttribute('aria-expanded', 'false');
            });
        });
    }

    if (routerSelectTrigger && routerCustomSelect) {
        routerSelectTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = routerCustomSelect.classList.toggle('open');
            routerSelectTrigger.setAttribute('aria-expanded', String(isOpen));
        });

        document.addEventListener('click', (e) => {
            if (!routerCustomSelect.contains(e.target)) {
                routerCustomSelect.classList.remove('open');
                routerSelectTrigger.setAttribute('aria-expanded', 'false');
            }
        });
    }

    async function loadRouters() {
        try {
            const res = await fetch(`${PROVISION_API}/routers`, {
                headers: authHeaders()
            });
            if (checkAuthError(res)) return;
            if (!res.ok) return;
            const result = await res.json();
            if (result.status === 'success' && Array.isArray(result.data)) {
                availableRouters = result.data;
                renderRouterOptions();
            }
        } catch (err) {
            console.error("Failed to load routers:", err);
        }
    }

    // Formatters
    function formatDuration(seconds) {
        if (!seconds) return "Unlimited";
        const minutes = seconds / 60;
        if (minutes < 60) return `${Math.round(minutes)} Minutes`;
        const hours = minutes / 60;
        if (hours < 24) return `${Math.round(hours)} Hour${hours > 1 ? 's' : ''}`;
        const days = hours / 24;
        return `${Math.round(days)} Day${days > 1 ? 's' : ''}`;
    }

    function formatSpeed(kbps) {
        if (!kbps || kbps === 0) return "Unlimited";
        if (kbps >= 1024) return `${parseFloat((kbps / 1024).toFixed(1))}M`;
        return `${kbps}K`;
    }

    function parseRatePartToMbps(part) {
        if (!part) return '';
        const clean = part.trim().toLowerCase();
        const num = parseFloat(clean);
        if (isNaN(num)) return '';
        if (clean.endsWith('m')) return parseFloat(num.toFixed(2));
        if (clean.endsWith('k')) return parseFloat((num / 1024).toFixed(2));
        return parseFloat((num / 1048576).toFixed(2));
    }

    function formatRateLimitDisplay(rateStr) {
        if (!rateStr || !rateStr.includes('/')) return rateStr || '';
        const [up, down] = rateStr.split('/');
        const upMbps = parseRatePartToMbps(up);
        const downMbps = parseRatePartToMbps(down);
        if (upMbps === '' || downMbps === '') return rateStr;
        return `${formatSpeed(Math.round(upMbps * 1024))}/${formatSpeed(Math.round(downMbps * 1024))}`;
    }

    // FUP Toggle & Smart Auto-Fill
    const fupCheckbox = document.getElementById('pkgFupEnabled');
    const fupContainer = document.getElementById('fupFieldsContainer');
    const fupLimitInput = document.getElementById('pkgFupLimitGb');
    const fupResetSelect = document.getElementById('pkgFupResetPolicy');
    const fupDownloadInput = document.getElementById('pkgFupDownload');
    const fupUploadInput = document.getElementById('pkgFupUpload');
    const popularCheckbox = document.getElementById('pkgPopular');
    const popularToggleWrap = document.getElementById('popularToggleWrap');
    const pkgTypeSelect = document.getElementById('pkgType');

    function syncTypeModalUI() {
        const isPppoe = (pkgTypeSelect.value || 'HOTSPOT').toUpperCase() === 'PPPOE';
        if (popularToggleWrap) popularToggleWrap.style.display = isPppoe ? 'none' : 'block';
        if (isPppoe && popularCheckbox) popularCheckbox.checked = false;

        const durationInput = document.getElementById('pkgDuration');
        const pkgIdInput = document.getElementById('pkgId');
        if (isPppoe && !pkgIdInput.value && !durationInput.value) {
            durationInput.value = 43200;
        }
    }

    pkgTypeSelect?.addEventListener('change', syncTypeModalUI);

    function toggleFupFields(enabled, autoFill = false) {
        fupContainer.style.display = enabled ? 'grid' : 'none';
        fupLimitInput.required = enabled;
        fupDownloadInput.required = enabled;
        fupUploadInput.required = enabled;

        if (enabled && autoFill) {
            const normalDown = parseFloat(document.getElementById('pkgDownload').value);
            const normalUp = parseFloat(document.getElementById('pkgUpload').value);
            const durationMins = parseInt(document.getElementById('pkgDuration').value, 10) || 0;

            if (!fupDownloadInput.value && !isNaN(normalDown) && normalDown > 0) {
                fupDownloadInput.value = Math.max(0.5, parseFloat((normalDown * 0.5).toFixed(1)));
            }
            if (!fupUploadInput.value && !isNaN(normalUp) && normalUp > 0) {
                fupUploadInput.value = Math.max(0.5, parseFloat((normalUp * 0.5).toFixed(1)));
            }
            if (!fupLimitInput.value) {
                if (durationMins >= 10080) fupLimitInput.value = 5;
                else if (durationMins >= 1440) fupLimitInput.value = 2;
                else fupLimitInput.value = 1;
            }
            fupResetSelect.value = durationMins >= 1440 ? 'daily' : 'session';
        }
    }

    fupCheckbox?.addEventListener('change', (e) => {
        toggleFupFields(e.target.checked, true);
    });

    // Package Modal Control
    const packageModal = document.getElementById('packageModal');
    const form = document.getElementById('packageForm');

    window.openModal = function(pkg = null) {
        form.reset();
        routerCustomSelect?.classList.remove('open');
        if (pkg) {
            document.getElementById('modalTitle').textContent = 'Edit Package';
            document.getElementById('pkgId').value = pkg.id;
            document.getElementById('pkgName').value = pkg.name;
            document.getElementById('pkgType').value = (pkg.type || 'HOTSPOT').toUpperCase();
            document.getElementById('pkgStatus').value = String(pkg.is_active);
            document.getElementById('pkgPrice').value = pkg.price;
            document.getElementById('pkgDuration').value = pkg.duration_seconds / 60;
            document.getElementById('pkgDownload').value = pkg.speed_download_kbps ? parseFloat((pkg.speed_download_kbps / 1024).toFixed(2)) : '';
            document.getElementById('pkgUpload').value = pkg.speed_upload_kbps ? parseFloat((pkg.speed_upload_kbps / 1024).toFixed(2)) : '';
            document.getElementById('pkgDevices').value = pkg.devices;
            if (popularCheckbox) popularCheckbox.checked = Boolean(pkg.is_popular);
            setSelectedRouter(pkg.router_id || '');

            const hasFup = Boolean(pkg.fup_enabled);
            fupCheckbox.checked = hasFup;
            if (hasFup) {
                fupLimitInput.value = pkg.fup_limit_mb ? parseFloat((pkg.fup_limit_mb / 1024).toFixed(2)) : '';
                fupResetSelect.value = pkg.fup_reset_policy || 'daily';
                if (pkg.fup_rate_limit && pkg.fup_rate_limit.includes('/')) {
                    const [upPart, downPart] = pkg.fup_rate_limit.split('/');
                    fupUploadInput.value = parseRatePartToMbps(upPart);
                    fupDownloadInput.value = parseRatePartToMbps(downPart);
                }
            }
            toggleFupFields(hasFup, false);
        } else {
            document.getElementById('modalTitle').textContent = 'Create a package';
            document.getElementById('pkgId').value = '';
            document.getElementById('pkgType').value = activeTypeFilter === 'PPPOE' ? 'PPPOE' : 'HOTSPOT';
            if (popularCheckbox) popularCheckbox.checked = false;
            setSelectedRouter('');
            fupCheckbox.checked = false;
            toggleFupFields(false, false);
        }
        syncTypeModalUI();
        packageModal.classList.add('active');
    };

    window.closeModal = function() {
        packageModal.classList.remove('active');
        routerCustomSelect?.classList.remove('open');
    };

    document.getElementById('btnNewPackage').addEventListener('click', () => openModal());
    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('cancelModalBtn').addEventListener('click', closeModal);

    // Filter + Search Pipeline
    function applyFiltersAndRender() {
        const term = (document.getElementById('searchPackages')?.value || '').trim().toLowerCase();
        const filtered = currentPackages.filter(p => {
            const pType = (p.type || 'HOTSPOT').toUpperCase();
            if (activeTypeFilter !== 'ALL' && pType !== activeTypeFilter) return false;
            if (term) {
                const speedStr = `${formatSpeed(p.speed_upload_kbps)}/${formatSpeed(p.speed_download_kbps)}`.toLowerCase();
                const routerStr = (p.router_name || 'all routers global').toLowerCase();
                return (
                    (p.name || '').toLowerCase().includes(term) ||
                    String(p.price || '').includes(term) ||
                    speedStr.includes(term) ||
                    routerStr.includes(term)
                );
            }
            return true;
        });
        renderPackages(filtered);
    }

    // Wire up All / Hotspot / PPPoE filter tabs
    const filterButtons = document.querySelectorAll('#packageFilterTabs .filter-btn');
    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeTypeFilter = (btn.dataset.filter || 'ALL').toUpperCase();
            applyFiltersAndRender();
        });
    });

    // Fetch and Render
    async function loadPackages() {
        try {
            const res = await fetch(`${API_BASE}/packages`, {
                headers: authHeaders()
            });

            if (checkAuthError(res)) return;
            if (!res.ok) throw new Error("Failed to load packages");

            currentPackages = await res.json();
            applyFiltersAndRender();
        } catch (err) {
            console.error(err);
            showToast("Failed to fetch packages from database.", "error");
        }
    }

    function renderPackages(data) {
        const tbody = document.getElementById('packages-tbody');
        let activeCount = 0;

        if (!data || data.length === 0) {
            const label = activeTypeFilter === 'PPPOE' ? 'PPPoE' : activeTypeFilter === 'HOTSPOT' ? 'Hotspot' : '';
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 32px; color: var(--text-muted);">No ${label} packages found. Click <strong>+ New package</strong> to create one.</td></tr>`;
        } else {
            tbody.innerHTML = data.map(p => {
                if (p.is_active) activeCount++;

                const pType = (p.type || 'HOTSPOT').toUpperCase();
                const isPppoe = pType === 'PPPOE';
                const typeBadgeStyle = isPppoe
                    ? 'background: #F3E8FF; color: #7C3AED;'
                    : 'background: #E2E8F0; color: var(--text-muted);';

                const statusClass = p.is_active ? 'status-success' : 'status-failed';
                const statusText = p.is_active ? 'LIVE' : 'HIDDEN';
                const speedString = `${formatSpeed(p.speed_upload_kbps)}/${formatSpeed(p.speed_download_kbps)}`;
                const durationString = formatDuration(p.duration_seconds);
                const serialized = encodeURIComponent(JSON.stringify(p));
                const isPopular = !isPppoe && Boolean(p.is_popular);
                const popularBadgeHtml = isPopular ? `<span class="popular-pill">★ Most Popular</span>` : '';
                const popularBtnHtml = isPppoe ? '' : `
                    <button class="action-btn popular ${isPopular ? 'active' : ''}" onclick="togglePackagePopular('${p.id}', ${isPopular})" title="${isPopular ? 'Remove Most Popular' : 'Set as Most Popular'}">
                        <i data-lucide="star" width="16"></i>
                    </button>
                `;

                const matchedRouter = p.router_id ? availableRouters.find(r => r.id === p.router_id) : null;
                const routerLabel = p.router_name || (matchedRouter ? (matchedRouter.name || matchedRouter.identity) : null);
                const routerBadgeHtml = routerLabel
                    ? `<span class="router-pill"><i data-lucide="hard-drive" width="11"></i> ${routerLabel}</span>`
                    : `<span class="router-pill global"><i data-lucide="globe" width="11"></i> All Routers</span>`;

                let fupBadgeHtml = '';
                if (p.fup_enabled && p.fup_limit_mb && p.fup_rate_limit) {
                    const capGb = parseFloat((p.fup_limit_mb / 1024).toFixed(1));
                    const fupSpeed = formatRateLimitDisplay(p.fup_rate_limit);
                    const policyLabel = p.fup_reset_policy === 'session' ? 'plan' : 'day';
                    fupBadgeHtml = `<div><span class="fup-pill">FUP: ${capGb}GB/${policyLabel} → ${fupSpeed}</span></div>`;
                }

                return `
                    <tr>
                        <td>
                            <div style="font-weight: 600; color: var(--text-dark);">${p.name}${popularBadgeHtml}</div>
                            <div style="font-size: 0.7rem; color: var(--text-muted);">${durationString}</div>
                            <div>${routerBadgeHtml}</div>
                        </td>
                        <td><span style="${typeBadgeStyle} padding: 4px 8px; border-radius: 4px; font-size: 0.7rem; font-weight: 600;">${pType}</span></td>
                        <td style="font-weight: 500;">KSh ${p.price.toLocaleString()}</td>
                        <td style="color: var(--text-muted); font-size: 0.75rem;">
                            <div>${speedString}</div>
                            ${fupBadgeHtml}
                        </td>
                        <td><span class="status-pill ${statusClass}"><div class="dot"></div> ${statusText}</span></td>
                        <td style="text-align: right;">
                            ${popularBtnHtml}
                            <button class="action-btn" onclick="editPackage('${serialized}')" title="Edit"><i data-lucide="edit-2" width="16"></i></button>
                            <button class="action-btn" onclick="togglePackageStatus('${p.id}', ${p.is_active})" title="${p.is_active ? 'Hide' : 'Publish'}">
                                <i data-lucide="${p.is_active ? 'eye-off' : 'eye'}" width="16"></i>
                            </button>
                            <button class="action-btn delete" onclick="deletePackage('${p.id}')" title="Delete"><i data-lucide="trash-2" width="16"></i></button>
                        </td>
                    </tr>
                `;
            }).join('');
        }

        document.getElementById('kpi-all').textContent = data.length;
        document.getElementById('kpi-active').textContent = activeCount;
        document.getElementById('kpi-hidden').textContent = data.length - activeCount;
        document.getElementById('kpi-subs').textContent = "0";

        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    // Table Actions using the Custom Confirm Modal
    window.editPackage = function(encodedData) {
        const pkg = JSON.parse(decodeURIComponent(encodedData));
        openModal(pkg);
    };

    window.togglePackagePopular = async function(id, currentPopular) {
        const newPopular = !currentPopular;
        try {
            const res = await fetch(`${API_BASE}/packages/${id}/popular?is_popular=${newPopular}`, {
                method: 'PATCH',
                headers: authHeaders()
            });
            if (checkAuthError(res)) return;
            if (!res.ok) throw new Error("Failed to update popular badge");

            showToast(newPopular ? "Marked as Most Popular on your portal." : "Removed Most Popular badge.", "success");
            loadPackages();
        } catch (err) {
            showToast("Failed to update Most Popular status.", "error");
        }
    };

    window.togglePackageStatus = function(id, currentStatus) {
        const newStatus = !currentStatus;
        const actionWord = currentStatus ? "Hide" : "Publish";
        const iconColor = currentStatus ? "#F59E0B" : "#00B37E";
        const bgLightColor = currentStatus ? "#FEF3C7" : "#E6F7F2";

        showCustomConfirm(
            `${actionWord} Package`,
            `Are you sure you want to ${actionWord.toLowerCase()} this package?`,
            `Yes, ${actionWord}`,
            iconColor,
            currentStatus ? 'eye-off' : 'eye',
            iconColor,
            bgLightColor,
            async () => {
                try {
                    const res = await fetch(`${API_BASE}/packages/${id}/status?is_active=${newStatus}`, {
                        method: 'PATCH',
                        headers: authHeaders()
                    });

                    if (checkAuthError(res)) return;
                    if (!res.ok) throw new Error("Failed to update status");

                    showToast(`Package status updated.`, "success");
                    loadPackages();
                } catch (err) {
                    showToast("Failed to update package status.", "error");
                }
            }
        );
    };

    window.deletePackage = function(id) {
        showCustomConfirm(
            "Delete Package",
            "Are you sure you want to delete this package? This action cannot be undone.",
            "Yes, Delete",
            "#EF4444",
            "trash-2",
            "#EF4444",
            "#FEF2F2",
            async () => {
                try {
                    const res = await fetch(`${API_BASE}/packages/${id}`, {
                        method: 'DELETE',
                        headers: authHeaders()
                    });

                    if (checkAuthError(res)) return;
                    if (!res.ok) throw new Error("Failed to delete");

                    showToast("Package deleted successfully.", "success");
                    loadPackages();
                } catch (err) {
                    showToast("Failed to delete package.", "error");
                }
            }
        );
    };

    // Form Submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const saveBtn = document.getElementById('savePackageBtn');
        if (saveBtn) {
            saveBtn.textContent = "Saving...";
            saveBtn.disabled = true;
        }

        const fupEnabled = fupCheckbox.checked;
        const pkgType = (document.getElementById('pkgType').value || 'HOTSPOT').toUpperCase();
        const selectedRouterId = pkgRouterIdInput ? (pkgRouterIdInput.value || null) : null;

        const payload = {
            id: document.getElementById('pkgId').value || null,
            name: document.getElementById('pkgName').value,
            type: pkgType,
            price: parseFloat(document.getElementById('pkgPrice').value),
            duration_seconds: parseInt(document.getElementById('pkgDuration').value, 10) * 60,
            speed_download_kbps: Math.round(parseFloat(document.getElementById('pkgDownload').value) * 1024),
            speed_upload_kbps: Math.round(parseFloat(document.getElementById('pkgUpload').value) * 1024),
            devices: parseInt(document.getElementById('pkgDevices').value, 10),
            is_active: document.getElementById('pkgStatus').value === 'true',
            is_popular: pkgType === 'HOTSPOT' && popularCheckbox ? popularCheckbox.checked : false,
            router_id: selectedRouterId,
            fup_enabled: fupEnabled,
            fup_limit_mb: fupEnabled ? Math.round(parseFloat(fupLimitInput.value) * 1024) : null,
            fup_speed_download_kbps: fupEnabled ? Math.round(parseFloat(fupDownloadInput.value) * 1024) : null,
            fup_speed_upload_kbps: fupEnabled ? Math.round(parseFloat(fupUploadInput.value) * 1024) : null,
            fup_reset_policy: fupEnabled ? fupResetSelect.value : 'daily'
        };

        try {
            const res = await fetch(`${API_BASE}/packages`, {
                method: 'POST',
                headers: authHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(payload)
            });

            if (checkAuthError(res)) return;
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.detail || "Failed to save package");
            }

            closeModal();
            showToast("Package saved successfully!", "success");
            loadPackages();

        } catch (err) {
            console.error(err);
            showToast(err.message || "Failed to save package to database.", "error");
        } finally {
            if (saveBtn) {
                saveBtn.textContent = "Save Package";
                saveBtn.disabled = false;
            }
        }
    });

    // Real-time Search
    document.getElementById('searchPackages')?.addEventListener('input', applyFiltersAndRender);

    // Load initial data
    loadRouters();
    loadPackages();
});