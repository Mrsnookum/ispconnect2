document.addEventListener("DOMContentLoaded", () => {
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    // Works on localhost, 127.0.0.1, and GitHub Pages — auto-switches to client's own domain on their VPS
    const isDevOrGithub =
        window.location.hostname.includes('github.io') ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname === 'localhost';

    const API_BASE = isDevOrGithub
        ? "https://isp.huntjobs.co.ke"
        : window.location.origin;

    let winboxHost = "212.95.56.131";

    // --- AUTHENTICATION & UI ---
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

    // --- STANDARD TEMPLATE LOGIC ---
    const mobileToggle = document.getElementById('mobileToggle');
    const sidebar = document.getElementById('sidebar');
    const mobileOverlay = document.getElementById('mobileOverlay');
    const profileToggleBtn = document.getElementById('profileToggleBtn');
    const profileDropdown = document.getElementById('profileDropdown');

    if (mobileToggle && sidebar && mobileOverlay) {
        mobileToggle.addEventListener('click', () => {
            sidebar.classList.add('open');
            mobileOverlay.classList.add('active');
        });
    }

    if (mobileOverlay && sidebar) {
        mobileOverlay.addEventListener('click', () => {
            sidebar.classList.remove('open');
            mobileOverlay.classList.remove('active');
        });
    }

    if (profileToggleBtn && profileDropdown) {
        profileToggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            profileDropdown.classList.toggle('active');
        });
        document.addEventListener('click', () => {
            if (profileDropdown) profileDropdown.classList.remove('active');
        });
    }

    document.getElementById("logoutBtn")?.addEventListener("click", () => {
        localStorage.removeItem("adminName");
        localStorage.removeItem("isp_token");
        localStorage.removeItem("companyName");
        window.location.href = 'index.html';
    });

    function checkAuthError(res) {
        if (res.status === 401 || res.status === 403) {
            localStorage.removeItem("adminName");
            localStorage.removeItem("isp_token");
            window.location.href = 'index.html';
            return true;
        }
        return false;
    }

    // --- CUSTOM TOAST SYSTEM ---
    function showToast(message, type = 'success') {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const iconName = type === 'success' ? 'check-circle' : 'alert-circle';
        const iconColor = type === 'success' ? 'var(--primary)' : '#EF4444';

        toast.innerHTML = `
            <i data-lucide="${iconName}" width="18" style="color: ${iconColor}"></i>
            <span>${message}</span>
        `;
        container.appendChild(toast);
        if (typeof lucide !== 'undefined') lucide.createIcons({ root: toast });

        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // --- HEALTH TELEMETRY HELPERS ---
    function getHealthClass(val) {
        const num = Number(val);
        if (num >= 85) return 'health-crit';
        if (num >= 70) return 'health-warn';
        return 'health-good';
    }

    function renderHealthCell(r) {
        if (r.status === 'Offline') {
            const meta = r.board_name ? `<div class="health-meta">${r.board_name} • Offline</div>` : '';
            return `<div style="color: var(--text-muted); font-size: 0.75rem;">No live telemetry${meta}</div>`;
        }

        const hasCpu = r.cpu_load !== null && r.cpu_load !== undefined;
        const hasMem = r.memory_used_pct !== null && r.memory_used_pct !== undefined;

        if (!hasCpu && !hasMem) {
            return `<span style="color: var(--text-muted); font-size: 0.75rem;">Not enabled</span>`;
        }

        const cpu = hasCpu ? Math.min(100, Math.max(0, Number(r.cpu_load))) : 0;
        const mem = hasMem ? Math.min(100, Math.max(0, Number(r.memory_used_pct))) : 0;
        const metaParts = [];
        if (r.uptime) metaParts.push(`Up: ${r.uptime}`);
        if (r.board_name) metaParts.push(r.board_name);

        return `
            <div class="health-cell">
                <div class="health-bar-row">
                    <span class="h-lbl">CPU</span>
                    <div class="health-track"><div class="health-fill ${getHealthClass(cpu)}" style="width: ${cpu}%;"></div></div>
                    <span class="health-pct">${hasCpu ? cpu + '%' : '--'}</span>
                </div>
                <div class="health-bar-row">
                    <span class="h-lbl">RAM</span>
                    <div class="health-track"><div class="health-fill ${getHealthClass(mem)}" style="width: ${mem}%;"></div></div>
                    <span class="health-pct">${hasMem ? mem + '%' : '--'}</span>
                </div>
                ${metaParts.length ? `<div class="health-meta">${metaParts.join(' • ')}</div>` : ''}
            </div>
        `;
    }

    // --- DASHBOARD DATA & LIVE FILTERING LOGIC ---
    let allRouters = [];
    let currentFilter = 'All';
    let currentSearch = '';

    function renderRouters(filterType = currentFilter) {
        currentFilter = filterType;
        const tbody = document.getElementById('routers-tbody') || document.querySelector('table tbody');
        if (!tbody) return;

        let filtered = allRouters;
        if (filterType === 'Online') filtered = filtered.filter(r => r.status === 'Online');
        if (filterType === 'Offline') filtered = filtered.filter(r => r.status === 'Offline');
        if (filterType === 'Onboarding') filtered = filtered.filter(r => r.provisioning_status === 'Awaiting_Services');

        if (currentSearch) {
            const q = currentSearch.toLowerCase();
            filtered = filtered.filter(r =>
                (r.name || '').toLowerCase().includes(q) ||
                (r.identity || '').toLowerCase().includes(q) ||
                (r.ip_address || '').toLowerCase().includes(q)
            );
        }

        if (filtered.length === 0) {
            const emptyText = filterType === 'All' ? 'routers' : filterType.toLowerCase() + ' routers';
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 48px 20px; color: var(--text-muted);">
                        <i data-lucide="hard-drive" width="40" style="margin-bottom: 12px; opacity: 0.5;"></i>
                        <p style="margin: 0; font-size: 0.9rem;">No ${emptyText} found.</p>
                    </td>
                </tr>`;
        } else {
            tbody.innerHTML = filtered.map(r => `
                <tr>
                    <td>${new Date(r.created_at).toLocaleDateString()}</td>
                    <td><strong>${r.name || r.identity}</strong></td>
                    <td>${r.identity}</td>
                    <td>${r.ip_address || 'Unknown'}</td>
                    <td>${renderHealthCell(r)}</td>
                    <td><span class="badge" style="padding: 4px 8px; border-radius: 12px; font-size: 0.75rem; background: ${r.status === 'Online' ? 'var(--primary-light)' : '#FEE2E2'}; color: ${r.status === 'Online' ? 'var(--primary)' : '#EF4444'};">${r.status}</span></td>
                    <td style="text-align: right;"><button class="btn btn-sm action-btn btn-manage-router" data-id="${r.id}" style="padding: 4px 10px; border: 1px solid #E2E8F0; background: transparent; border-radius: 6px; cursor: pointer; color: var(--text-dark); font-weight: 500; transition: all 0.2s;" onmouseover="this.style.background='#F1F5F9'" onmouseout="this.style.background='transparent'">Manage</button></td>
                </tr>
            `).join('');

            tbody.querySelectorAll('.btn-manage-router').forEach(btn => {
                btn.addEventListener('click', () => openManageModal(btn.dataset.id));
            });
        }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    document.getElementById('searchRouters')?.addEventListener('input', (e) => {
        currentSearch = e.target.value.trim();
        renderRouters(currentFilter);
    });

    // --- MANAGE ROUTER MODAL LOGIC ---
    let activeRouter = null;
    let deleteConfirmArmed = false;

    function openManageModal(routerId) {
        activeRouter = allRouters.find(r => r.id === routerId);
        if (!activeRouter) return;
        deleteConfirmArmed = false;

        document.getElementById('manageModalTitle').textContent = activeRouter.name || activeRouter.identity;
        const statusEl = document.getElementById('m-status');
        statusEl.textContent = activeRouter.status || 'Unknown';
        statusEl.style.color = activeRouter.status === 'Online' ? 'var(--primary)' : '#EF4444';
        document.getElementById('m-lastseen').textContent = activeRouter.last_seen_at
            ? new Date(activeRouter.last_seen_at).toLocaleString('en-KE', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
            : 'Never';
        document.getElementById('m-wgip').textContent = activeRouter.wg_ip || 'Not assigned';
        document.getElementById('m-wanip').textContent = activeRouter.ip_address || 'Unknown';
        document.getElementById('m-input-name').value = activeRouter.name || activeRouter.identity || '';
        document.getElementById('m-input-location').value = activeRouter.location || '';

        // Populate Live Health Telemetry
        const hasCpu = activeRouter.cpu_load !== null && activeRouter.cpu_load !== undefined;
        const hasMem = activeRouter.memory_used_pct !== null && activeRouter.memory_used_pct !== undefined;
        const cpu = hasCpu ? Math.min(100, Math.max(0, Number(activeRouter.cpu_load))) : 0;
        const mem = hasMem ? Math.min(100, Math.max(0, Number(activeRouter.memory_used_pct))) : 0;

        const healthMeta = document.getElementById('m-health-meta');
        if (healthMeta) {
            const model = activeRouter.board_name || 'Unknown';
            const ver = activeRouter.routeros_version && activeRouter.routeros_version !== 'Unknown' ? ` (v${activeRouter.routeros_version})` : '';
            const up = activeRouter.uptime || '--';
            healthMeta.textContent = `Model: ${model}${ver} • Uptime: ${up}`;
        }

        const cpuBar = document.getElementById('m-cpu-bar');
        const cpuVal = document.getElementById('m-cpu-val');
        const memBar = document.getElementById('m-mem-bar');
        const memVal = document.getElementById('m-mem-val');
        if (cpuBar && cpuVal) {
            cpuBar.style.width = `${hasCpu ? cpu : 0}%`;
            cpuBar.className = `health-fill ${getHealthClass(cpu)}`;
            cpuVal.textContent = hasCpu ? `${cpu}%` : '--';
        }
        if (memBar && memVal) {
            memBar.style.width = `${hasMem ? mem : 0}%`;
            memBar.className = `health-fill ${getHealthClass(mem)}`;
            memVal.textContent = hasMem ? `${mem}%` : '--';
        }

        const healthScriptBox = document.getElementById('healthScriptBox');
        if (healthScriptBox) healthScriptBox.style.display = 'none';

        const toggle = document.getElementById('toggleRemoteWinbox');
        const addrBox = document.getElementById('winboxAddrBox');
        const addrText = document.getElementById('winboxAddrText');
        const pppoeBox = document.getElementById('pppoeScriptBox');
        const delBtn = document.getElementById('btnDeleteRouter');
        if (delBtn) delBtn.innerHTML = `<i data-lucide="trash-2" width="14"></i> Unlink Router`;
        if (pppoeBox) pppoeBox.style.display = 'none';

        toggle.checked = !!activeRouter.remote_access_enabled;
        if (activeRouter.remote_access_enabled && activeRouter.remote_port) {
            addrText.textContent = `${winboxHost}:${activeRouter.remote_port}`;
            addrBox.style.display = 'flex';
        } else {
            addrBox.style.display = 'none';
        }

        document.getElementById('manageModal').classList.add('active');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    document.getElementById('btnCloseManage')?.addEventListener('click', () => {
        document.getElementById('manageModal').classList.remove('active');
    });

    document.getElementById('btnGenerateHealthScript')?.addEventListener('click', async () => {
        if (!activeRouter) return;
        const btn = document.getElementById('btnGenerateHealthScript');
        btn.disabled = true;
        btn.textContent = 'Loading...';
        try {
            const res = await fetch(`${API_BASE}/api/provision/routers/${activeRouter.id}/health-script`, {
                headers: authHeaders()
            });
            if (checkAuthError(res)) return;
            const data = await res.json();
            if (!res.ok) throw new Error(data.detail || 'Failed to generate telemetry script');
            document.getElementById('healthScriptText').textContent = data.script;
            document.getElementById('healthScriptBox').style.display = 'flex';
            if (typeof lucide !== 'undefined') lucide.createIcons();
            showToast('Health telemetry command ready — paste in WinBox Terminal');
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Enable Telemetry';
        }
    });

    document.getElementById('btnCopyHealthScript')?.addEventListener('click', () => {
        const script = document.getElementById('healthScriptText').textContent;
        if (!script) return;
        navigator.clipboard.writeText(script).then(() => showToast('Health telemetry script copied!'));
    });

    document.getElementById('toggleRemoteWinbox')?.addEventListener('change', async (e) => {
        if (!activeRouter) return;
        const enabled = e.target.checked;
        e.target.disabled = true;
        try {
            const res = await fetch(`${API_BASE}/api/provision/routers/${activeRouter.id}/remote-access`, {
                method: 'POST',
                headers: authHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ enabled })
            });
            if (checkAuthError(res)) return;
            const data = await res.json();
            if (!res.ok) throw new Error(data.detail || 'Failed to toggle remote access');

            activeRouter.remote_access_enabled = data.enabled;
            const addrBox = document.getElementById('winboxAddrBox');
            document.getElementById('winboxAddrText').textContent = data.winbox_address;
            addrBox.style.display = data.enabled ? 'flex' : 'none';
            showToast(data.enabled ? `Remote WinBox enabled (${data.winbox_address})` : 'Remote WinBox disabled');
        } catch (err) {
            e.target.checked = !enabled;
            showToast(err.message, 'error');
        } finally {
            e.target.disabled = false;
        }
    });

    document.getElementById('btnCopyWinbox')?.addEventListener('click', () => {
        const addr = document.getElementById('winboxAddrText').textContent;
        navigator.clipboard.writeText(addr).then(() => showToast(`Copied ${addr}`));
    });

    document.getElementById('btnGeneratePppoeScript')?.addEventListener('click', async () => {
        if (!activeRouter) return;
        const btn = document.getElementById('btnGeneratePppoeScript');
        const iface = (document.getElementById('m-pppoe-iface')?.value || 'ispconnect-bridge').trim();
        btn.disabled = true;
        btn.textContent = 'Loading...';
        try {
            const res = await fetch(`${API_BASE}/api/provision/routers/${activeRouter.id}/pppoe-script?interface=${encodeURIComponent(iface)}`, {
                headers: authHeaders()
            });
            if (checkAuthError(res)) return;
            const data = await res.json();
            if (!res.ok) throw new Error(data.detail || 'Failed to generate PPPoE script');
            document.getElementById('pppoeScriptText').textContent = data.script;
            document.getElementById('pppoeScriptBox').style.display = 'flex';
            if (typeof lucide !== 'undefined') lucide.createIcons();
            showToast('PPPoE WinBox script ready to copy');
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Get Script';
        }
    });

    document.getElementById('btnCopyPppoeScript')?.addEventListener('click', () => {
        const script = document.getElementById('pppoeScriptText').textContent;
        if (!script) return;
        navigator.clipboard.writeText(script).then(() => showToast('PPPoE script copied to clipboard!'));
    });

    document.getElementById('formManageRouter')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!activeRouter) return;
        const btn = document.getElementById('btnSaveRouter');
        btn.disabled = true;
        btn.textContent = 'Saving...';
        try {
            const res = await fetch(`${API_BASE}/api/provision/routers/${activeRouter.id}`, {
                method: 'PATCH',
                headers: authHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({
                    name: document.getElementById('m-input-name').value.trim(),
                    location: document.getElementById('m-input-location').value.trim()
                })
            });
            if (checkAuthError(res)) return;
            if (!res.ok) throw new Error('Failed to update router');
            showToast('Router details saved');
            document.getElementById('manageModal').classList.remove('active');
            loadDashboardRouters();
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Save Changes';
        }
    });

    document.getElementById('btnDeleteRouter')?.addEventListener('click', async () => {
        if (!activeRouter) return;
        const btn = document.getElementById('btnDeleteRouter');
        if (!deleteConfirmArmed) {
            deleteConfirmArmed = true;
            btn.innerHTML = `<i data-lucide="alert-triangle" width="14"></i> Click again to confirm`;
            if (typeof lucide !== 'undefined') lucide.createIcons();
            return;
        }
        try {
            const res = await fetch(`${API_BASE}/api/provision/routers/${activeRouter.id}`, {
                method: 'DELETE',
                headers: authHeaders()
            });
            if (checkAuthError(res)) return;
            if (!res.ok) throw new Error('Failed to unlink router');
            showToast('Router unlinked');
            document.getElementById('manageModal').classList.remove('active');
            loadDashboardRouters();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });

    const filterTabs = document.querySelectorAll('.filter-tabs .filter-btn');
    filterTabs.forEach(btn => {
        btn.addEventListener('click', () => {
            filterTabs.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderRouters(btn.getAttribute('data-filter'));
        });
    });

    document.querySelectorAll('.metric-card').forEach(card => {
        card.addEventListener('click', () => {
            const filter = card.getAttribute('data-filter');
            const targetTab = document.querySelector(`.filter-tabs .filter-btn[data-filter="${filter}"]`);
            if (targetTab) targetTab.click();
        });
    });

    async function loadDashboardRouters() {
        try {
            const response = await fetch(`${API_BASE}/api/provision/routers`, {
                headers: authHeaders({ "ngrok-skip-browser-warning": "true" })
            });

            if (checkAuthError(response)) return;
            const result = await response.json();

            if (result.status === "success") {
                if (result.winbox_host) winboxHost = result.winbox_host;
                const now = new Date();

                result.data.forEach(r => {
                    if (r.last_seen_at) {
                        const lastSeen = new Date(r.last_seen_at);
                        const diffMinutes = (now - lastSeen) / (1000 * 60);
                        if (diffMinutes > 3) {
                            r.status = 'Offline';
                        }
                    }
                });

                allRouters = result.data;

                const totalCount = allRouters.length;
                const onlineCount = allRouters.filter(r => r.status === 'Online').length;
                const offlineCount = allRouters.filter(r => r.status === 'Offline').length;
                const onboardingCount = allRouters.filter(r => r.provisioning_status === 'Awaiting_Services').length;

                if (document.getElementById('stat-total')) document.getElementById('stat-total').innerText = totalCount;
                if (document.getElementById('stat-online')) document.getElementById('stat-online').innerText = onlineCount;
                if (document.getElementById('stat-offline')) document.getElementById('stat-offline').innerText = offlineCount;
                if (document.getElementById('stat-onboarding')) document.getElementById('stat-onboarding').innerText = onboardingCount;

                const tabAll = document.querySelector('.filter-tabs .filter-btn[data-filter="All"]');
                const tabOnline = document.querySelector('.filter-tabs .filter-btn[data-filter="Online"]');
                const tabOffline = document.querySelector('.filter-tabs .filter-btn[data-filter="Offline"]');
                const tabOnboarding = document.querySelector('.filter-tabs .filter-btn[data-filter="Onboarding"]');

                if (tabAll) tabAll.innerText = `All (${totalCount})`;
                if (tabOnline) tabOnline.innerText = `Online (${onlineCount})`;
                if (tabOffline) tabOffline.innerText = `Offline (${offlineCount})`;
                if (tabOnboarding) tabOnboarding.innerText = `Onboarding (${onboardingCount})`;

                renderRouters(currentFilter);
            }
        } catch (err) {
            console.error("Failed to load dashboard routers:", err);
        }
    }

    loadDashboardRouters();
    setInterval(loadDashboardRouters, 60000);

    // --- WIZARD LOGIC ---
    let activeProvisioningToken = null;
    let pollingInterval;

    const dashboardView = document.getElementById('routers-dashboard-view');
    const wizardView = document.getElementById('onboarding-wizard-view');
    const step1 = document.getElementById('wizard-step-1');
    const step2 = document.getElementById('wizard-step-2');
    const step3 = document.getElementById('wizard-step-3');

    const step3Form = document.getElementById('wizard-step-3-form');
    const step3Terminal = document.getElementById('wizard-step-3-terminal');

    const ind1 = document.getElementById('step-1-indicator');
    const ind2 = document.getElementById('step-2-indicator');
    const ind3 = document.getElementById('step-3-indicator');

    document.getElementById('btn-link-mikrotik')?.addEventListener('click', () => {
        if (dashboardView) dashboardView.style.display = 'none';
        if (wizardView) wizardView.style.display = 'block';
        resetWizard();
    });

    document.getElementById('btn-cancel-onboarding')?.addEventListener('click', () => {
        if (wizardView) wizardView.style.display = 'none';
        if (dashboardView) dashboardView.style.display = 'block';
        resetWizard();
    });

    document.getElementById('btn-next-step-1')?.addEventListener('click', () => {
        step1.style.display = 'none';
        step2.style.display = 'block';
        ind2.classList.add('active');
    });

    document.getElementById('btn-back-step-2')?.addEventListener('click', () => {
        step2.style.display = 'none';
        step1.style.display = 'block';
        ind2.classList.remove('active');
    });

    document.getElementById('btn-next-step-2')?.addEventListener('click', () => {
        step2.style.display = 'none';
        step3.style.display = 'block';
        ind3.classList.add('active');
    });

    document.getElementById('btn-back-step-3')?.addEventListener('click', () => {
        step3.style.display = 'none';
        step2.style.display = 'block';
        ind3.classList.remove('active');
    });

    // Step 3: Generate Script & Provision
    const btnGenerateScript = document.getElementById('btn-generate-script');
    if (btnGenerateScript) {
        btnGenerateScript.addEventListener('click', async () => {
            const identityInput = document.getElementById('mikrotik-identity');
            const identity = identityInput ? identityInput.value.trim() : '';

            if (!identity) {
                showToast("Please enter a MikroTik Identity.", "error");
                if (identityInput) identityInput.focus();
                return;
            }

            const originalBtnText = btnGenerateScript.innerHTML;
            btnGenerateScript.disabled = true;
            btnGenerateScript.innerHTML = `<div class="spinner" style="width:16px;height:16px;border-width:2px;border-top-color:#fff;display:inline-block;vertical-align:middle;margin-right:8px;"></div> Generating...`;

            try {
                const response = await fetch(`${API_BASE}/api/provision/init`, {
                    method: 'POST',
                    headers: authHeaders({ 'Content-Type': 'application/json' }),
                    body: JSON.stringify({
                        identity: identity,
                        backend_url: API_BASE
                    })
                });

                if (checkAuthError(response)) return;
                if (!response.ok) throw new Error("Failed to initialize provisioning session");

                const data = await response.json();
                activeProvisioningToken = data.token;

                if (step3Form) step3Form.style.display = 'none';
                if (step3Terminal) step3Terminal.style.display = 'block';

                const provisioningCommandText = document.getElementById('provisioning-command-text');
                if (provisioningCommandText) {
                    provisioningCommandText.innerText = data.command;
                }

                showToast("Provisioning command generated.");
                startPollingBackend(data.token);

            } catch (err) {
                console.error(err);
                showToast("Failed to connect to backend server.", "error");
            } finally {
                btnGenerateScript.disabled = false;
                btnGenerateScript.innerHTML = originalBtnText;
            }
        });
    }

    // --- UNIVERSAL COPY BUTTON LOGIC ---
    document.querySelectorAll('.btn-copy').forEach(btn => {
        if (btn.id === 'btnCopyWinbox' || btn.id === 'btnCopyPppoeScript' || btn.id === 'btnCopyHealthScript') return;
        btn.removeAttribute('onclick');
        btn.addEventListener('click', () => {
            let textToCopy = "";
            const dataCommand = btn.getAttribute('data-command');

            if (dataCommand) {
                textToCopy = dataCommand;
            } else if (btn.id === 'btn-copy-command') {
                const textElem = document.getElementById('provisioning-command-text');
                if (textElem) textToCopy = textElem.innerText;
            } else {
                const prevElem = btn.previousElementSibling;
                if (prevElem && prevElem.tagName === 'CODE') {
                    textToCopy = prevElem.innerText;
                }
            }

            if (!textToCopy) return;

            navigator.clipboard.writeText(textToCopy).then(() => {
                btn.innerHTML = `<i data-lucide="check" width="20" color="var(--primary)"></i>`;
                if (typeof lucide !== 'undefined') lucide.createIcons({ root: btn });

                showToast("Command copied to clipboard!");

                setTimeout(() => {
                    btn.innerHTML = `<i data-lucide="copy" width="20"></i>`;
                    if (typeof lucide !== 'undefined') lucide.createIcons({ root: btn });
                }, 2000);
            }).catch(err => {
                console.error("Clipboard copy failed:", err);
                showToast("Failed to copy command.", "error");
            });
        });
    });

    function startPollingBackend(token) {
        clearInterval(pollingInterval);
        const pollingText = document.getElementById('polling-text');
        if (pollingText) pollingText.innerText = "Waiting for router to connect...";

        pollingInterval = setInterval(async () => {
            try {
                const response = await fetch(`${API_BASE}/api/provision/status/${token}`, {
                    headers: authHeaders({ "ngrok-skip-browser-warning": "true" })
                });
                if (checkAuthError(response)) return;
                if (!response.ok) return;

                const data = await response.json();
                if (data.status === "connected") {
                    clearInterval(pollingInterval);
                    showToast("Router successfully provisioned and ready!");

                    if (wizardView) wizardView.style.display = 'none';
                    if (dashboardView) dashboardView.style.display = 'block';

                    loadDashboardRouters();
                    resetWizard();
                }
            } catch (err) {
                console.error("Status check failed:", err);
            }
        }, 2000);
    }

    function resetWizard() {
        clearInterval(pollingInterval);
        activeProvisioningToken = null;

        if (step1) step1.style.display = 'block';
        if (step2) step2.style.display = 'none';
        if (step3) step3.style.display = 'none';

        if (step3Form) step3Form.style.display = 'block';
        if (step3Terminal) step3Terminal.style.display = 'none';

        if (ind1) ind1.classList.add('active');
        if (ind2) ind2.classList.remove('active');
        if (ind3) ind3.classList.remove('active');

        const identityInput = document.getElementById('mikrotik-identity');
        if (identityInput) identityInput.value = '';
    }
});