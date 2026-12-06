document.addEventListener("DOMContentLoaded", () => {
    lucide.createIcons();

    // --- AUTHENTICATION & SHELL LOGIC ---
    const adminName = localStorage.getItem("adminName");
    if (!adminName) {
        window.location.href = 'register.html?view=login';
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
        window.location.href = 'register.html?view=login';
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

    window.showToast = function(message, type = "error") {
        const container = document.getElementById("toastContainer");
        const toast = document.createElement("div");
        toast.className = `toast ${type}`;
        const icon = type === "error" ? "alert-circle" : "check-circle";
        toast.innerHTML = `<i data-lucide="${icon}" width="18"></i> <span>${message}</span>`;
        container.appendChild(toast);
        lucide.createIcons({ root: toast });
        setTimeout(() => toast.classList.add("show"), 10);
        setTimeout(() => {
            toast.classList.remove("show");
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    };

    // --- CUSTOM CONFIRM MODAL LOGIC ---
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

        lucide.createIcons({ root: confirmModal });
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

    // --- SHARED HELPERS ---
    const API_BASE = 'https://isp.huntjobs.co.ke/api/admin';

    function formatDate(dateString) {
        if (!dateString) return "N/A";
        return new Date(dateString).toLocaleDateString('en-KE', { month: 'short', day: 'numeric', year: 'numeric' });
    }

    // --- MODE SWITCHER (HOTSPOT vs PPPOE) ---
    const hotspotSection = document.getElementById('hotspotSection');
    const pppoeSection = document.getElementById('pppoeSection');
    const pppoeHeaderActions = document.getElementById('pppoeHeaderActions');
    const btnAddPppoe = document.getElementById('btnAddPppoe');
    const modeButtons = document.querySelectorAll('#customerModeSwitcher .mode-btn');
    let pppoeLoaded = false;

    modeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            modeButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const mode = btn.dataset.mode;

            if (mode === 'pppoe') {
                hotspotSection.style.display = 'none';
                pppoeSection.style.display = 'block';
                if (pppoeHeaderActions) pppoeHeaderActions.style.display = 'flex';
                if (!pppoeLoaded) {
                    pppoeLoaded = true;
                    loadPppoePackages();
                    loadPppoeUsers();
                }
            } else {
                pppoeSection.style.display = 'none';
                hotspotSection.style.display = 'block';
                if (pppoeHeaderActions) pppoeHeaderActions.style.display = 'none';
            }
        });
    });

    // ==========================================
    // 1. HOTSPOT CUSTOMERS LOGIC
    // ==========================================
    let allCustomers = [];
    let currentFilter = 'all';

    async function loadCustomers() {
        try {
            const res = await fetch(`${API_BASE}/customers`);
            if (!res.ok) throw new Error("Failed to load customers");
            allCustomers = await res.json();
            updateKPIs(allCustomers);
            renderCustomers();
        } catch (err) {
            console.error(err);
            showToast("Failed to fetch customers.", "error");
        }
    }

    function updateKPIs(data) {
        let active = 0, inactive = 0, blocked = 0;
        data.forEach(c => {
            const stat = (c.status || '').toLowerCase();
            if (stat === 'active') active++;
            else if (stat === 'blocked') blocked++;
            else inactive++;
        });

        document.getElementById('kpi-total').textContent = data.length;
        document.getElementById('kpi-active').textContent = active;
        document.getElementById('kpi-inactive').textContent = inactive;
        document.getElementById('kpi-blocked').textContent = blocked;
    }

    function renderCustomers() {
        const tbody = document.getElementById('customers-tbody');
        const searchTerm = document.getElementById('searchCustomers').value.toLowerCase();

        const filteredData = allCustomers.filter(c => {
            const stat = (c.status || 'inactive').toLowerCase();
            if (currentFilter === 'active' && stat !== 'active') return false;
            if (currentFilter === 'blocked' && stat !== 'blocked') return false;

            const phone = (c.phone || '').toLowerCase();
            const name = (c.name || '').toLowerCase();
            return phone.includes(searchTerm) || name.includes(searchTerm);
        });

        tbody.innerHTML = filteredData.map(c => {
            const stat = (c.status || 'inactive').toLowerCase();
            const statusClass = stat === 'active' ? 'status-active' : stat === 'blocked' ? 'status-blocked' : 'status-inactive';
            const macDisplay = c.mac_address ? `<span class="code-pill">${c.mac_address}</span>` : `<span style="color:var(--text-muted); font-size:0.75rem;">None</span>`;
            const serialized = encodeURIComponent(JSON.stringify(c));

            return `
                <tr>
                    <td><div style="font-weight: 500; color: var(--text-dark);">${formatDate(c.created_at)}</div></td>
                    <td style="font-weight: 600;">${c.phone}</td>
                    <td>${c.name || '<span style="color:var(--text-muted); font-size:0.75rem;">Unknown</span>'}</td>
                    <td>${macDisplay}</td>
                    <td><span class="status-pill ${statusClass}"><div class="dot"></div> ${stat.toUpperCase()}</span></td>
                    <td style="text-align: right;">
                        <button class="action-btn" onclick="openCustomerModal('${serialized}')" title="Edit Profile">
                            <i data-lucide="edit-2" width="16"></i>
                        </button>
                        <button class="action-btn delete" onclick="deleteCustomer('${c.id}')" title="Delete">
                            <i data-lucide="trash-2" width="16"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        lucide.createIcons();
    }

    // Hotspot Customer Modal
    const customerModal = document.getElementById('customerModal');
    const form = document.getElementById('customerForm');

    window.openCustomerModal = function(encodedData) {
        const cust = JSON.parse(decodeURIComponent(encodedData));
        document.getElementById('custId').value = cust.id;
        document.getElementById('custPhone').value = cust.phone;
        document.getElementById('custName').value = cust.name || '';
        document.getElementById('custMac').value = cust.mac_address || '';
        document.getElementById('custStatus').value = (cust.status || 'inactive').toLowerCase();

        customerModal.classList.add('active');
    };

    document.getElementById('closeModalBtn').addEventListener('click', () => customerModal.classList.remove('active'));
    document.getElementById('cancelModalBtn').addEventListener('click', () => customerModal.classList.remove('active'));

    document.getElementById('btnClearMac').addEventListener('click', () => {
        document.getElementById('custMac').value = '';
        showToast("MAC cleared locally. Click 'Save Profile' to apply.", "success");
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const saveBtn = document.getElementById('saveCustomerBtn');
        saveBtn.textContent = "Saving...";
        saveBtn.disabled = true;

        const id = document.getElementById('custId').value;
        const payload = {
            name: document.getElementById('custName').value,
            mac_address: document.getElementById('custMac').value || null,
            status: document.getElementById('custStatus').value
        };

        try {
            const res = await fetch(`${API_BASE}/customers/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error("Failed to save customer");

            customerModal.classList.remove('active');
            showToast("Customer profile updated!", "success");
            loadCustomers();
        } catch (err) {
            console.error(err);
            showToast("Failed to update profile.", "error");
        } finally {
            saveBtn.textContent = "Save Profile";
            saveBtn.disabled = false;
        }
    });

    window.deleteCustomer = function(id) {
        showCustomConfirm(
            "Delete Customer",
            "Are you sure? This will remove them from the CRM. This action cannot be undone.",
            "Yes, Delete",
            "#EF4444",
            "trash-2",
            "#EF4444",
            "#FEF2F2",
            async () => {
                try {
                    const res = await fetch(`${API_BASE}/customers/${id}`, { method: 'DELETE' });
                    if (!res.ok) throw new Error("Failed to delete");
                    showToast("Customer deleted successfully.", "success");
                    loadCustomers();
                } catch (err) {
                    showToast("Failed to delete customer.", "error");
                }
            }
        );
    };

    const hotspotFilterBtns = document.querySelectorAll('#hotspotFilterTabs .filter-btn');
    hotspotFilterBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            hotspotFilterBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentFilter = e.target.getAttribute('data-filter');
            renderCustomers();
        });
    });
    document.getElementById('searchCustomers').addEventListener('input', renderCustomers);

    // ==========================================
    // 2. PPPOE SUBSCRIBERS LOGIC
    // ==========================================
    let allPppoeUsers = [];
    let pppoeFilter = 'all';
    let pppoePackagesList = [];

    function setPppoePackageSelection(pkgId) {
        const hiddenInput = document.getElementById('pppoePackage');
        const labelEl = document.getElementById('pppoePackageLabel');
        const menuEl = document.getElementById('pppoePackageMenu');
        const pkg = pppoePackagesList.find(p => String(p.id) === String(pkgId));

        if (pkg) {
            hiddenInput.value = pkg.id;
            labelEl.textContent = `${pkg.name} — KSh ${Number(pkg.price).toLocaleString()} (${pkg.rate_limit || 'Unlimited'})`;
            labelEl.classList.remove('placeholder');
        } else {
            hiddenInput.value = '';
            labelEl.textContent = 'Select PPPoE package...';
            labelEl.classList.add('placeholder');
        }

        if (menuEl) {
            menuEl.querySelectorAll('.custom-select-option').forEach(opt => {
                opt.classList.toggle('selected', opt.dataset.id === String(pkgId));
            });
        }
    }

    const pppoeDropdown = document.getElementById('pppoePackageDropdown');
    const pppoeTrigger = document.getElementById('pppoePackageTrigger');
    if (pppoeTrigger && pppoeDropdown) {
        pppoeTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            pppoeDropdown.classList.toggle('open');
        });
        document.addEventListener('click', (e) => {
            if (!pppoeDropdown.contains(e.target)) {
                pppoeDropdown.classList.remove('open');
            }
        });
    }

    async function loadPppoePackages() {
        const menuEl = document.getElementById('pppoePackageMenu');
        try {
            const res = await fetch(`${API_BASE}/packages?type=PPPOE`);
            if (!res.ok) return;
            pppoePackagesList = await res.json();

            if (!pppoePackagesList.length) {
                menuEl.innerHTML = `
                    <div class="custom-select-empty">
                        No PPPoE packages created yet.<br>
                        <a href="packages.html">Create a PPPoE Package &rarr;</a>
                    </div>`;
                return;
            }

            menuEl.innerHTML = pppoePackagesList.map(p => `
                <button type="button" class="custom-select-option" data-id="${p.id}">
                    <div>
                        <div class="custom-select-opt-name">${p.name}</div>
                        <div class="custom-select-opt-meta">Speed: ${p.rate_limit || 'Unlimited'}</div>
                    </div>
                    <div class="custom-select-opt-price">KSh ${Number(p.price).toLocaleString()}</div>
                </button>
            `).join('');

            menuEl.querySelectorAll('.custom-select-option').forEach(opt => {
                opt.addEventListener('click', () => {
                    setPppoePackageSelection(opt.dataset.id);
                    pppoeDropdown.classList.remove('open');
                });
            });
        } catch (err) {
            console.error(err);
        }
    }

    async function loadPppoeUsers() {
        try {
            const res = await fetch(`${API_BASE}/pppoe`);
            if (!res.ok) throw new Error("Failed to load PPPoE users");
            allPppoeUsers = await res.json();
            updatePppoeKPIs(allPppoeUsers);
            renderPppoeUsers();
        } catch (err) {
            console.error(err);
            showToast("Failed to fetch PPPoE subscribers.", "error");
        }
    }

    function updatePppoeKPIs(data) {
        const now = Date.now();
        const threeDays = 3 * 24 * 60 * 60 * 1000;
        let online = 0, expiring = 0, expired = 0;

        data.forEach(u => {
            if (u.is_online) online++;
            const stat = (u.status || '').toLowerCase();
            if (stat === 'expired' || stat === 'suspended') {
                expired++;
            } else if (u.expires_at) {
                const diff = new Date(u.expires_at).getTime() - now;
                if (diff > 0 && diff <= threeDays) expiring++;
            }
        });

        document.getElementById('pppoe-kpi-total').textContent = data.length;
        document.getElementById('pppoe-kpi-online').textContent = online;
        document.getElementById('pppoe-kpi-expiring').textContent = expiring;
        document.getElementById('pppoe-kpi-expired').textContent = expired;
    }

    function renderPppoeUsers() {
        const tbody = document.getElementById('pppoe-tbody');
        const term = (document.getElementById('searchPppoe')?.value || '').trim().toLowerCase();

        const filtered = allPppoeUsers.filter(u => {
            const stat = (u.status || 'active').toLowerCase();
            if (pppoeFilter === 'online' && !u.is_online) return false;
            if (pppoeFilter === 'active' && stat !== 'active') return false;
            if (pppoeFilter === 'expired' && stat !== 'expired') return false;
            if (pppoeFilter === 'suspended' && stat !== 'suspended') return false;
            if (term) {
                return (
                    (u.username || '').toLowerCase().includes(term) ||
                    (u.full_name || '').toLowerCase().includes(term) ||
                    (u.phone || '').toLowerCase().includes(term) ||
                    (u.location || '').toLowerCase().includes(term)
                );
            }
            return true;
        });

        if (!filtered.length) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 36px; color: var(--text-muted);">No PPPoE subscribers found. Click <strong>+ Add PPPoE User</strong> to create one.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map(u => {
            const stat = (u.status || 'active').toLowerCase();
            const serialized = encodeURIComponent(JSON.stringify(u));
            let badgeClass = 'status-active', badgeLabel = 'ACTIVE';
            if (u.is_online) { badgeClass = 'status-active'; badgeLabel = 'ONLINE'; }
            else if (stat === 'suspended') { badgeClass = 'status-blocked'; badgeLabel = 'SUSPENDED'; }
            else if (stat === 'expired') { badgeClass = 'status-warning'; badgeLabel = 'EXPIRED'; }
            else { badgeClass = 'status-inactive'; badgeLabel = 'OFFLINE'; }

            return `
                <tr>
                    <td>
                        <span class="code-pill">${u.username}</span>
                        ${u.active_ip ? `<div style="font-size:0.7rem;color:var(--primary);margin-top:4px;">IP: ${u.active_ip}</div>` : (u.static_ip ? `<div style="font-size:0.7rem;color:var(--text-muted);margin-top:4px;">Static: ${u.static_ip}</div>` : '')}
                    </td>
                    <td>
                        <div style="font-weight: 600;">${u.full_name}</div>
                        <div style="font-size: 0.72rem; color: var(--text-muted);">${u.phone || 'No phone'}${u.location ? ` • ${u.location}` : ''}</div>
                    </td>
                    <td>
                        <div style="font-weight: 600;">${u.package_name}</div>
                        <div style="font-size: 0.72rem; color: var(--text-muted);">${u.rate_limit || '--'}</div>
                    </td>
                    <td>${formatDate(u.expires_at)}</td>
                    <td><span class="status-pill ${badgeClass}"><div class="dot"></div> ${badgeLabel}</span></td>
                    <td style="text-align: right;">
                        <button class="action-btn renew" onclick="renewPppoeUser('${u.id}', '${u.username}')" title="Renew Plan">
                            <i data-lucide="refresh-cw" width="16"></i>
                        </button>
                        <button class="action-btn" onclick="openPppoeModal('${serialized}')" title="Edit Subscriber">
                            <i data-lucide="edit-2" width="16"></i>
                        </button>
                        <button class="action-btn delete" onclick="deletePppoeUser('${u.id}', '${u.username}')" title="Delete Subscriber">
                            <i data-lucide="trash-2" width="16"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        lucide.createIcons();
    }

    // Create / Edit PPPoE Modal
    const pppoeModal = document.getElementById('pppoeModal');
    const pppoeForm = document.getElementById('pppoeForm');

    window.openPppoeModal = function(encodedData = null) {
        pppoeForm.reset();
        if (pppoeDropdown) pppoeDropdown.classList.remove('open');
        const usernameInput = document.getElementById('pppoeUsername');
        const statusWrap = document.getElementById('pppoeStatusWrap');
        const saveBtn = document.getElementById('savePppoeBtn');
        saveBtn.disabled = false;

        if (encodedData) {
            const u = JSON.parse(decodeURIComponent(encodedData));
            document.getElementById('pppoeModalTitle').textContent = `Edit PPPoE: ${u.username}`;
            document.getElementById('pppoeId').value = u.id;
            document.getElementById('pppoeName').value = u.full_name || '';
            document.getElementById('pppoePhone').value = u.phone || '';
            document.getElementById('pppoeLocation').value = u.location || '';
            usernameInput.value = u.username || '';
            usernameInput.readOnly = true;
            document.getElementById('pppoePassword').value = u.password || '';
            setPppoePackageSelection(u.package_id || '');
            document.getElementById('pppoeStaticIp').value = u.static_ip || '';
            document.getElementById('pppoeStatus').value = u.status === 'suspended' ? 'suspended' : 'active';
            statusWrap.style.display = 'flex';
            saveBtn.textContent = 'Save Changes';
        } else {
            document.getElementById('pppoeModalTitle').textContent = 'Add PPPoE Subscriber';
            document.getElementById('pppoeId').value = '';
            usernameInput.readOnly = false;
            setPppoePackageSelection('');
            statusWrap.style.display = 'none';
            saveBtn.textContent = 'Create & Sync';
        }
        pppoeModal.classList.add('active');
    };

    btnAddPppoe.addEventListener('click', () => openPppoeModal());
    document.getElementById('closePppoeModalBtn').addEventListener('click', () => pppoeModal.classList.remove('active'));
    document.getElementById('cancelPppoeModalBtn').addEventListener('click', () => pppoeModal.classList.remove('active'));

    pppoeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!document.getElementById('pppoePackage').value) {
            showToast("Please select a PPPoE package.", "error");
            return;
        }

        const id = document.getElementById('pppoeId').value;
        const saveBtn = document.getElementById('savePppoeBtn');
        saveBtn.textContent = id ? "Saving..." : "Creating...";
        saveBtn.disabled = true;

        const payload = {
            full_name: document.getElementById('pppoeName').value.trim(),
            phone: document.getElementById('pppoePhone').value.trim(),
            location: document.getElementById('pppoeLocation').value.trim(),
            username: document.getElementById('pppoeUsername').value.trim(),
            password: document.getElementById('pppoePassword').value.trim(),
            package_id: document.getElementById('pppoePackage').value,
            static_ip: document.getElementById('pppoeStaticIp').value.trim() || null,
            status: id ? document.getElementById('pppoeStatus').value : 'active'
        };

        try {
            const url = id ? `${API_BASE}/pppoe/${id}` : `${API_BASE}/pppoe`;
            const method = id ? 'PATCH' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.detail || "Failed to save PPPoE subscriber");

            pppoeModal.classList.remove('active');
            showToast(id ? "PPPoE subscriber updated & synced to RADIUS!" : "PPPoE subscriber created & synced to RADIUS!", "success");
            loadPppoeUsers();
        } catch (err) {
            showToast(err.message, "error");
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = id ? "Save Changes" : "Create & Sync";
        }
    });

    window.renewPppoeUser = function(id, username) {
        showCustomConfirm(
            `Renew ${username}`,
            `Extend ${username}'s PPPoE subscription by one billing cycle and keep them active on FreeRADIUS?`,
            "Yes, Renew",
            "#00B37E",
            "refresh-cw",
            "#00B37E",
            "#E6F7F2",
            async () => {
                try {
                    const res = await fetch(`${API_BASE}/pppoe/${id}/renew`, { method: 'POST' });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data.detail || "Failed to renew subscriber");
                    showToast(`${username} renewed until ${formatDate(data.expires_at)}!`, "success");
                    loadPppoeUsers();
                } catch (err) {
                    showToast(err.message, "error");
                }
            }
        );
    };

    window.deletePppoeUser = function(id, username) {
        showCustomConfirm(
            "Delete PPPoE Subscriber",
            `Remove ${username} from FreeRADIUS and disconnect their home router immediately?`,
            "Yes, Delete",
            "#EF4444",
            "trash-2",
            "#EF4444",
            "#FEF2F2",
            async () => {
                try {
                    const res = await fetch(`${API_BASE}/pppoe/${id}`, { method: 'DELETE' });
                    if (!res.ok) throw new Error("Failed to delete PPPoE user");
                    showToast(`${username} removed and disconnected.`, "success");
                    loadPppoeUsers();
                } catch (err) {
                    showToast(err.message, "error");
                }
            }
        );
    };

    const pppoeFilterBtns = document.querySelectorAll('#pppoeFilterTabs .filter-btn');
    pppoeFilterBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            pppoeFilterBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            pppoeFilter = e.target.getAttribute('data-filter');
            renderPppoeUsers();
        });
    });
    document.getElementById('searchPppoe')?.addEventListener('input', renderPppoeUsers);

    // Init
    loadCustomers();
});