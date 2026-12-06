document.addEventListener("DOMContentLoaded", () => {
    const API_BASE = 'https://isp.huntjobs.co.ke/api/portal';
    let selectedPackageId = null;
    let selectedPackagePrice = null;

    const urlParams = new URLSearchParams(window.location.search);
    const routerId = (urlParams.get('router_id') || '').trim();
    const routerIdentity = (urlParams.get('router_identity') || (window.mTikData ? window.mTikData.identity : '') || '').trim();
    const cleanRouterIdentity = routerIdentity.includes('$(') ? '' : routerIdentity;
    const isPreview = urlParams.get('preview') === '1';
    const hasRouterLoginUrl = Boolean(urlParams.get('login_url'));

    if (isPreview) {
        const previewBanner = document.getElementById('previewBanner');
        if (previewBanner) previewBanner.classList.add('visible');
    }

    const STORAGE_VOUCHER_KEY = 'isp_voucher';
    const AUTO_CONNECT_GUARD_KEY = 'isp_autoconnect_ts';
    const CACHE_SETTINGS_KEY = 'isp_cache_settings';
    const CACHE_PKGS_KEY = `isp_cache_pkgs_${routerId || cleanRouterIdentity || 'default'}`;

    function getCleanMac() {
        const raw = urlParams.get('mac') || (window.mTikData ? window.mTikData.mac : "") || "";
        const cleaned = raw.trim();
        return (!cleaned || cleaned.includes('$(')) ? "" : cleaned;
    }

    function getCleanIp() {
        const raw = urlParams.get('routerIp') || urlParams.get('ip') || (window.mTikData ? window.mTikData.ip : "") || "";
        const cleaned = raw.trim();
        return (!cleaned || cleaned.includes('$(')) ? "" : cleaned;
    }

    // Grab the router's local login URL and append Google redirect
    let routerLoginUrl = urlParams.get('login_url') || (window.mTikData && window.mTikData.linkLoginOnly && !window.mTikData.linkLoginOnly.includes('$(') ? window.mTikData.linkLoginOnly : "http://10.0.0.1/login");
    if (routerLoginUrl.includes('?')) {
        routerLoginUrl += '&dst=https://google.com';
    } else {
        routerLoginUrl += '?dst=https://google.com';
    }

    const loginForm = document.getElementById('mtik-login-form');
    if (loginForm) {
        loginForm.action = routerLoginUrl;
    }

    // Display MikroTik error if router injected one
    const mtikErr = (window.mTikData && window.mTikData.error && !window.mTikData.error.includes('$(')) ? window.mTikData.error.trim() : '';
    if (mtikErr) {
        const errEl = document.getElementById('mtik-error-display');
        if (errEl) {
            errEl.textContent = mtikErr;
            errEl.style.display = 'block';
        }
    }

    const packagesContainer = document.getElementById('packagesContainer');
    const phoneInput = document.getElementById('phoneInput');
    const voucherInput = document.getElementById('voucherInput');
    const btnPay = document.getElementById('btnPay');
    const btnConnect = document.getElementById('btnConnect');
    const closeMpesaModal = document.getElementById('closeMpesaModal');
    const modalPkgName = document.getElementById('modalPkgName');
    const modalPkgPrice = document.getElementById('modalPkgPrice');

    function setModalCloseLocked(locked) {
        if (!closeMpesaModal) return;
        closeMpesaModal.disabled = locked;
        closeMpesaModal.style.opacity = locked ? '0.4' : '';
        closeMpesaModal.style.pointerEvents = locked ? 'none' : '';
    }

    if (phoneInput) {
        phoneInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !btnPay.disabled) {
                e.preventDefault();
                btnPay.click();
            }
        });
    }

    function showToast(msg) {
        const toast = document.getElementById('toastMsg');
        const infoSvg = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
        toast.innerHTML = `${infoSvg}<span>${msg}</span>`;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 4000);
    }

    function applyTemplate(tpl) {
        const valid = ['classic', 'modern_grid', 'dark_cyber'];
        const chosen = valid.includes(tpl) ? tpl : 'classic';
        document.body.dataset.theme = chosen;
    }

    // --- AUTO-CONNECT ACTIVE DEVICES (MAC + SAVED VOUCHER) ---
    async function attemptAutoConnect() {
        if (isPreview) return false;

        // Prevent rapid redirect loops if router bounces back
        try {
            const lastAttempt = parseInt(sessionStorage.getItem(AUTO_CONNECT_GUARD_KEY) || "0", 10);
            if (lastAttempt && (Date.now() - lastAttempt) < 15000) return false;
        } catch (e) {}

        const mac = getCleanMac();
        let savedVoucher = "";
        try {
            savedVoucher = (localStorage.getItem(STORAGE_VOUCHER_KEY) || "").trim().toUpperCase();
        } catch (e) {}

        if (!mac && !savedVoucher) return false;

        try {
            const params = new URLSearchParams();
            if (mac) params.set('mac', mac);
            if (savedVoucher) params.set('voucher', savedVoucher);

            const res = await fetch(`${API_BASE}/auto-connect?${params.toString()}`);
            if (!res.ok) return false;

            const data = await res.json();
            if (data.status === "active" && data.username) {
                try {
                    localStorage.setItem(STORAGE_VOUCHER_KEY, data.username);
                    sessionStorage.setItem(AUTO_CONNECT_GUARD_KEY, String(Date.now()));
                } catch (e) {}

                showToast("Active plan detected! Reconnecting you automatically...");
                const user = encodeURIComponent(data.username);
                const pass = encodeURIComponent(data.password || data.username);
                setTimeout(() => {
                    window.location.href = `${routerLoginUrl}&username=${user}&password=${pass}`;
                }, 300);
                return true;
            }
        } catch (err) {
            console.error("Auto-connect check failed:", err);
        }
        return false;
    }

    // --- DYNAMIC BRANDING ENGINE ---
    function applyPortalBranding(config) {
        if (!config) return;
        const supportPhone = (config.support_phone || config.phone || "").trim();

        // 1. Captive Portal Template (URL preview param overrides saved template)
        const previewTemplate = isPreview ? urlParams.get('template') : null;
        applyTemplate(previewTemplate || config.portal_template || 'classic');

        // 2. Theme Colors
        const primaryColor = (isPreview && urlParams.get('primary')) || config.brand_primary;
        const secondaryColor = (isPreview && urlParams.get('secondary')) || config.brand_secondary;

        if (primaryColor) {
            document.documentElement.style.setProperty('--primary', primaryColor);
            document.documentElement.style.setProperty('--primary-dark', primaryColor);
        }
        if (secondaryColor) {
            document.documentElement.style.setProperty('--secondary', secondaryColor);
        }
        const leftPanel = document.getElementById('portalLeftPanel');
        if (leftPanel && (primaryColor || secondaryColor)) {
            leftPanel.style.background = `linear-gradient(90deg, ${primaryColor || '#00B37E'} 0%, ${secondaryColor || '#007BFF'} 100%)`;
        }

        // 3. Custom Background Image
        if (config.brand_bg) {
            document.body.style.backgroundImage = `url('${config.brand_bg}')`;
            document.body.style.backgroundSize = 'cover';
            document.body.style.backgroundPosition = 'center';
            document.body.style.backgroundAttachment = 'fixed';
        }

        // 4. Custom Logo & ISP Name
        const brandLogoEl = document.getElementById('portalBrandLogo');
        const heroWifiBadge = document.getElementById('heroWifiBadge');
        if (config.brand_logo && brandLogoEl) {
            brandLogoEl.src = config.brand_logo;
            brandLogoEl.style.display = 'block';
            if (heroWifiBadge) heroWifiBadge.style.display = 'none';
        }

        if (config.isp_name) {
            document.title = `Connect | ${config.isp_name} Wi-Fi`;
            const welcomeTitleEl = document.getElementById('portalWelcomeTitle');
            if (welcomeTitleEl) {
                welcomeTitleEl.textContent = `Welcome to ${config.isp_name} Wi-Fi`;
            }
        }

        // 5. Custom Welcome Message
        const welcomeText = (isPreview && urlParams.get('welcome')) || config.brand_welcome;
        if (welcomeText) {
            const welcomeMsg = document.getElementById('portalWelcome');
            if (welcomeMsg) welcomeMsg.textContent = welcomeText;
        }

        // 6. Support Phone
        if (supportPhone) {
            const supportBox = document.getElementById('portalSupportBox');
            const supportLink = document.getElementById('portalSupportLink');
            const supportPhoneEl = document.getElementById('portalSupportPhone');
            if (supportPhoneEl) supportPhoneEl.textContent = supportPhone;
            if (supportLink) supportLink.href = `tel:${supportPhone.replace(/[^+\d]/g, '')}`;
            if (supportBox) supportBox.classList.add('visible');
        }
    }

    async function loadPortalBranding() {
        try {
            const res = await fetch(`${API_BASE}/settings`);
            if (!res.ok) return;

            const config = await res.json();
            if (!isPreview) {
                try { localStorage.setItem(CACHE_SETTINGS_KEY, JSON.stringify(config)); } catch (e) {}
            }
            applyPortalBranding(config);
        } catch (err) {
            console.error("Failed to load dynamic branding:", err);
        }
    }

    function updatePayButtonLabel() {
        if (selectedPackagePrice !== null) {
            btnPay.textContent = `Pay KES ${selectedPackagePrice} with M-Pesa`;
        } else {
            btnPay.textContent = `Pay with M-Pesa`;
        }
    }

    function renderPackages(packages) {
        if (!packagesContainer) return;

        if (!packages || packages.length === 0) {
            packagesContainer.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: #EF4444; font-size: 0.85rem; padding: 20px;">No active plans available right now.</div>`;
            return;
        }

        packagesContainer.innerHTML = packages.map(p => {
            const isPop = Boolean(p.is_popular);
            const badgeHtml = isPop ? `<span class="popular-badge">&#9733; Most Popular</span>` : '';
            return `
                <div class="pkg-btn ${isPop ? 'popular' : ''}" data-id="${p.id}" data-price="${p.price}">
                    ${badgeHtml}
                    <div class="pkg-price">KES ${p.price}</div>
                    <div class="pkg-name">${p.name}</div>
                </div>
            `;
        }).join('');

        const allBtns = packagesContainer.querySelectorAll('.pkg-btn');
        allBtns.forEach(btn => {
            btn.addEventListener('click', function () {
                allBtns.forEach(b => b.classList.remove('selected'));
                this.classList.add('selected');
                selectedPackageId = this.getAttribute('data-id');
                selectedPackagePrice = this.getAttribute('data-price');
                const nameEl = this.querySelector('.pkg-name');
                if (modalPkgName) modalPkgName.textContent = nameEl ? nameEl.textContent.trim() : 'Wi-Fi Plan';
                if (modalPkgPrice) modalPkgPrice.textContent = `KES ${selectedPackagePrice}`;
                updatePayButtonLabel();
            });
        });

        // Pre-select the Most Popular package on load if one is set
        const popularBtn = packagesContainer.querySelector('.pkg-btn.popular');
        if (popularBtn) {
            popularBtn.classList.add('selected');
            selectedPackageId = popularBtn.getAttribute('data-id');
            selectedPackagePrice = popularBtn.getAttribute('data-price');
            updatePayButtonLabel();
        }
    }

    // --- FETCH PACKAGES (Optional Router Specific) ---
    async function loadPackages(hadCachedRender = false) {
        try {
            const pkgParams = new URLSearchParams();
            if (routerId) pkgParams.set('router_id', routerId);
            if (cleanRouterIdentity) pkgParams.set('router_identity', cleanRouterIdentity);

            const qs = pkgParams.toString();
            const res = await fetch(`${API_BASE}/packages${qs ? `?${qs}` : ''}`);
            if (!res.ok) throw new Error("Failed to load packages");

            const packages = await res.json();
            if (!isPreview) {
                try { localStorage.setItem(CACHE_PKGS_KEY, JSON.stringify(packages)); } catch (e) {}
            }
            renderPackages(packages);
        } catch (err) {
            console.error("Error loading packages:", err);
            if (!hadCachedRender) {
                packagesContainer.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: #EF4444; font-size: 0.85rem; padding: 20px;">Could not connect to database.</div>`;
            }
        }
    }

    btnPay.addEventListener('click', async () => {
        const phone = phoneInput.value.trim();

        if (!selectedPackageId) return showToast("Please select a package first!");
        if (!phone || phone.length < 10) return showToast("Please enter a valid phone number.");

        const originalText = btnPay.innerHTML;
        btnPay.innerHTML = `Initiating Payment...`;
        btnPay.disabled = true;
        setModalCloseLocked(true);

        try {
            const routerMac = getCleanMac();
            const routerIp = getCleanIp();

            const res = await fetch(`${API_BASE}/pay`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    phone: phone,
                    package_id: selectedPackageId,
                    mac: routerMac,
                    ip: routerIp
                })
            });

            const data = await res.json();

            if (res.ok) {
                btnPay.innerHTML = `Verifying Payment...`;
                showToast("Check your phone! Enter your M-Pesa PIN to complete payment.");

                let attempts = 0;
                const maxAttempts = 20;

                const pollInterval = setInterval(async () => {
                    attempts++;
                    try {
                        const checkRes = await fetch(`${API_BASE}/verify/${encodeURIComponent(phone)}`);
                        const checkData = await checkRes.json();

                        if (checkData.status === "success") {
                            clearInterval(pollInterval);
                            const autoVoucher = checkData.voucher;

                            try { localStorage.setItem(STORAGE_VOUCHER_KEY, autoVoucher); } catch (e) {}

                            if (isPreview && !hasRouterLoginUrl) {
                                btnPay.innerHTML = originalText;
                                btnPay.disabled = false;
                                setModalCloseLocked(false);
                                showToast(`Payment received! Voucher: ${autoVoucher} (Preview Mode)`);
                                return;
                            }

                            showToast("Payment received! Connecting you to the internet...");
                            setTimeout(() => {
                                const u = encodeURIComponent(autoVoucher);
                                window.location.href = `${routerLoginUrl}&username=${u}&password=${u}`;
                            }, 300);
                        } else if (attempts >= maxAttempts) {
                            clearInterval(pollInterval);
                            btnPay.innerHTML = originalText;
                            btnPay.disabled = false;
                            setModalCloseLocked(false);
                            showToast("Verification timeout. If you paid, try reconnecting with your M-Pesa code.");
                        }
                    } catch (err) {
                        console.error("Polling error", err);
                    }
                }, 3000);
            } else {
                throw new Error(data.detail || "Payment failed");
            }
        } catch (err) {
            showToast(`Error: ${err.message}`);
            btnPay.innerHTML = originalText;
            btnPay.disabled = false;
            setModalCloseLocked(false);
        }
    });

    btnConnect.addEventListener('click', async () => {
        const voucher = voucherInput.value.trim().toUpperCase();
        if (!voucher) return showToast("Please enter a voucher code or M-Pesa code.");

        const originalText = btnConnect.innerHTML;
        btnConnect.innerHTML = `Verifying Code...`;
        btnConnect.disabled = true;

        const routerMac = getCleanMac();

        try {
            const res = await fetch(`${API_BASE}/reconnect`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: voucher, mac: routerMac })
            });

            const data = await res.json();

            if (res.ok) {
                const autoVoucher = data.username || voucher;
                const autoPass = data.password || autoVoucher;

                try { localStorage.setItem(STORAGE_VOUCHER_KEY, autoVoucher); } catch (e) {}

                if (isPreview && !hasRouterLoginUrl) {
                    btnConnect.innerHTML = originalText;
                    btnConnect.disabled = false;
                    showToast(`Code ${autoVoucher} is valid! (Preview Mode — no router redirect)`);
                    return;
                }

                showToast("Code accepted! Connecting...");
                setTimeout(() => {
                    window.location.href = `${routerLoginUrl}&username=${encodeURIComponent(autoVoucher)}&password=${encodeURIComponent(autoPass)}`;
                }, 300);
            } else {
                throw new Error(data.detail || "Invalid code or used on another device");
            }
        } catch (err) {
            showToast(`Error: ${err.message}`);
            btnConnect.innerHTML = originalText;
            btnConnect.disabled = false;
        }
    });

    // --- 0ms INSTANT PAINT FROM CACHE (SKIPPED IN PREVIEW MODE) ---
    let hadCachedPkgs = false;
    if (!isPreview) {
        try {
            const cachedSettings = JSON.parse(localStorage.getItem(CACHE_SETTINGS_KEY) || "null");
            if (cachedSettings) applyPortalBranding(cachedSettings);
            const cachedPkgs = JSON.parse(localStorage.getItem(CACHE_PKGS_KEY) || "null");
            if (Array.isArray(cachedPkgs) && cachedPkgs.length > 0) {
                renderPackages(cachedPkgs);
                hadCachedPkgs = true;
            }
        } catch (e) {}
    }

    // --- FIRE ALL 3 IN PARALLEL ---
    loadPortalBranding();
    loadPackages(hadCachedPkgs);
    attemptAutoConnect();
});