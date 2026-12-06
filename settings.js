document.addEventListener("DOMContentLoaded", () => {
    if (typeof lucide !== 'undefined') lucide.createIcons();

    const API_BASE = 'https://isp.huntjobs.co.ke/api/admin/settings';

    // --- AUTHENTICATION & SHELL ---
    const adminName = localStorage.getItem("adminName");
    if (!adminName) {
        window.location.href = '/register.html?view=login';
        return;
    }

    document.getElementById("navName").textContent = adminName;
    document.getElementById("navAvatar").textContent = adminName.substring(0, 2).toUpperCase();

    document.getElementById("profileToggleBtn").addEventListener("click", (e) => {
        e.stopPropagation();
        document.getElementById("profileDropdown").classList.toggle("active");
    });
    document.addEventListener("click", (e) => {
        if (!e.target.closest('.profile-dropdown-container')) {
            document.getElementById("profileDropdown").classList.remove("active");
        }
    });
    document.getElementById("logoutBtn").addEventListener("click", () => {
        localStorage.removeItem("adminName");
        window.location.href = '/register.html?view=login';
    });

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

    function showToast(message, type = "success") {
        const container = document.getElementById("toastContainer");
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
        }, 3500);
    }

    // --- TAB SWITCHING ---
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabPanes.forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(btn.dataset.target).classList.add('active');
        });
    });

    // --- TEMPLATE PICKER & LIVE PREVIEW ---
    const primaryInput = document.getElementById('brandPrimary');
    const secondaryInput = document.getElementById('brandSecondary');
    const logoInput = document.getElementById('brandLogo');
    const bgInput = document.getElementById('brandBg');
    const welcomeInput = document.getElementById('brandWelcome');
    const templateInput = document.getElementById('portalTemplate');
    const templateCards = document.querySelectorAll('#templateGrid .template-card');
    const btnLivePreview = document.getElementById('btnLivePreview');

    function selectTemplateCard(tpl) {
        const valid = ['classic', 'modern_grid', 'dark_cyber'].includes(tpl) ? tpl : 'classic';
        templateInput.value = valid;
        templateCards.forEach(card => {
            card.classList.toggle('active', card.dataset.template === valid);
        });
    }

    function updateColorHex() {
        const p = primaryInput.value || '#00B37E';
        const s = secondaryInput.value || '#007BFF';
        document.getElementById('brandPrimaryHex').textContent = p.toUpperCase();
        document.getElementById('brandSecondaryHex').textContent = s.toUpperCase();
    }

    templateCards.forEach(card => {
        card.addEventListener('click', () => {
            selectTemplateCard(card.dataset.template);
        });
    });

    primaryInput.addEventListener('input', updateColorHex);
    secondaryInput.addEventListener('input', updateColorHex);

    if (btnLivePreview) {
        btnLivePreview.addEventListener('click', () => {
            const params = new URLSearchParams({
                preview: '1',
                template: templateInput.value || 'classic',
                primary: primaryInput.value || '#00B37E',
                secondary: secondaryInput.value || '#007BFF'
            });
            const welcome = welcomeInput.value.trim();
            if (welcome) params.set('welcome', welcome);
            window.open(`portal.html?${params.toString()}`, '_blank', 'noopener');
        });
    }

    // --- PAYHERO HELPERS ---
    document.getElementById('togglePhKey').addEventListener('click', (e) => {
        const input = document.getElementById('phApiKey');
        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        e.currentTarget.innerHTML = isHidden
            ? '<i data-lucide="eye-off" width="15"></i> Hide'
            : '<i data-lucide="eye" width="15"></i> Show';
        if (typeof lucide !== 'undefined') lucide.createIcons({ root: e.currentTarget });
    });

    document.getElementById('copyWebhookBtn').addEventListener('click', () => {
        const url = document.getElementById('webhookUrl').value;
        navigator.clipboard.writeText(url).then(() => {
            showToast("Webhook URL copied to clipboard.", "success");
        }).catch(() => {
            showToast("Could not copy Webhook URL.", "error");
        });
    });

    // --- LOAD SETTINGS ---
    async function loadSettings() {
        try {
            const res = await fetch(API_BASE);
            if (!res.ok) return;
            const data = await res.json();

            if (data.brand_primary) primaryInput.value = data.brand_primary;
            if (data.brand_secondary) secondaryInput.value = data.brand_secondary;
            if (data.brand_logo) logoInput.value = data.brand_logo;
            if (data.brand_bg) bgInput.value = data.brand_bg;
            if (data.brand_welcome) welcomeInput.value = data.brand_welcome;
            selectTemplateCard(data.portal_template || 'classic');
            updateColorHex();

            if (data.payhero_api_key) document.getElementById('phApiKey').value = data.payhero_api_key;
            if (data.payhero_channel_id) document.getElementById('phChannel').value = data.payhero_channel_id;

            if (data.isp_name) document.getElementById('bizName').value = data.isp_name;
            if (data.support_contact) document.getElementById('bizContact').value = data.support_contact;
        } catch (err) {
            console.error("Failed to load settings", err);
            showToast("Failed to load saved settings.", "error");
        }
    }

    // --- SAVE SETTINGS ---
    async function saveSettings(category, payload, btnId, originalText, onSuccess) {
        const btn = document.getElementById(btnId);
        btn.disabled = true;
        btn.innerHTML = `<i data-lucide="loader-2" width="16" class="spin"></i> Saving...`;
        if (typeof lucide !== 'undefined') lucide.createIcons({ root: btn });

        try {
            const res = await fetch(`${API_BASE}/${category}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const resData = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(resData.detail || "Failed to update settings");

            showToast(resData.message || "Settings updated successfully.", "success");
            if (onSuccess) onSuccess();
        } catch (err) {
            showToast(err.message || "Failed to update settings.", "error");
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalText;
            if (typeof lucide !== 'undefined') lucide.createIcons({ root: btn });
        }
    }

    // --- FORM HANDLERS ---
    document.getElementById('formBranding').addEventListener('submit', (e) => {
        e.preventDefault();
        saveSettings('branding', {
            brand_primary: primaryInput.value,
            brand_secondary: secondaryInput.value,
            brand_logo: logoInput.value.trim(),
            brand_bg: bgInput.value.trim(),
            brand_welcome: welcomeInput.value.trim(),
            portal_template: templateInput.value || 'classic'
        }, 'btnBranding', '<i data-lucide="save" width="16"></i> Save Branding');
    });

    document.getElementById('formPayhero').addEventListener('submit', (e) => {
        e.preventDefault();
        saveSettings('payhero', {
            payhero_api_key: document.getElementById('phApiKey').value.trim(),
            payhero_channel_id: document.getElementById('phChannel').value.trim()
        }, 'btnPayhero', '<i data-lucide="save" width="16"></i> Save Payment Config');
    });

    document.getElementById('formBusiness').addEventListener('submit', (e) => {
        e.preventDefault();
        saveSettings('business', {
            isp_name: document.getElementById('bizName').value.trim(),
            support_contact: document.getElementById('bizContact').value.trim()
        }, 'btnBusiness', '<i data-lucide="save" width="16"></i> Save Profile');
    });

    document.getElementById('formSecurity').addEventListener('submit', (e) => {
        e.preventDefault();
        const newUser = document.getElementById('adminUser').value.trim();
        const newPass = document.getElementById('adminPass').value.trim();
        if (!newUser && !newPass) {
            showToast("Enter a new username or password first.", "error");
            return;
        }
        saveSettings('security', {
            username: newUser,
            password: newPass
        }, 'btnSecurity', '<i data-lucide="shield-check" width="16"></i> Update Credentials', () => {
            if (newUser) {
                localStorage.setItem("adminName", newUser);
                document.getElementById("navName").textContent = newUser;
                document.getElementById("navAvatar").textContent = newUser.substring(0, 2).toUpperCase();
            }
            document.getElementById('adminPass').value = '';
        });
    });

    loadSettings();
});