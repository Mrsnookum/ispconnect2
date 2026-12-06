document.addEventListener("DOMContentLoaded", async () => {
    const sidebar = document.querySelector("aside.sidebar");
    if (!sidebar) return;

    // 1. Inject custom card styles once
    if (!document.getElementById("license-sidebar-card-styles")) {
        const style = document.createElement("style");
        style.id = "license-sidebar-card-styles";
        style.textContent = `
            .license-sidebar-card {
                background: linear-gradient(165deg, #061A14 0%, #064E3B 100%);
                border: 1px solid rgba(16, 185, 129, 0.35);
                border-radius: 14px;
                padding: 14px;
                color: #FFFFFF;
                margin-top: 14px;
                box-shadow: 0 0 22px rgba(0, 179, 126, 0.16);
                flex-shrink: 0;
            }
            .lic-card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
            .lic-badge-title { display: inline-flex; align-items: center; gap: 5px; font-size: 0.65rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #6EE7B7; }
            .lic-live-pill { display: inline-flex; align-items: center; gap: 5px; font-size: 0.65rem; font-weight: 700; color: #34D399; text-transform: uppercase; }
            .lic-live-dot { width: 6px; height: 6px; border-radius: 50%; background: #10B981; box-shadow: 0 0 8px #10B981; }
            .lic-edition { font-size: 0.82rem; font-weight: 700; color: #FFFFFF; margin-bottom: 10px; letter-spacing: -0.01em; }
            .lic-rows { display: flex; flex-direction: column; gap: 6px; border-top: 1px solid rgba(167, 243, 208, 0.14); border-bottom: 1px solid rgba(167, 243, 208, 0.14); padding: 8px 0; margin-bottom: 10px; }
            .lic-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.72rem; }
            .lic-row-name { color: #D1FAE5; display: inline-flex; align-items: center; gap: 6px; }
            .lic-row-val { font-weight: 600; color: #6EE7B7; }
            .lic-row-val.warn { color: #FBBF24; }
            .lic-row-val.danger { color: #F87171; }
            .lic-cta-btn {
                width: 100%; background: #00B37E; color: #FFFFFF; border: none;
                padding: 9px 12px; border-radius: 8px; font-size: 0.78rem; font-weight: 600;
                cursor: pointer; display: flex; align-items: center; justify-content: space-between;
                text-decoration: none; transition: background 0.2s;
            }
            .lic-cta-btn:hover { background: #00996B; }
        `;
        document.head.appendChild(style);
    }

    // 2. Add "License & Billing" link to sidebar nav if missing
    const navMenu = sidebar.querySelector(".nav-menu");
    if (navMenu && !navMenu.querySelector('a[href="license.html"]')) {
        const licLink = document.createElement("a");
        licLink.href = "license.html";
        licLink.className = "nav-item";
        licLink.innerHTML = `<i data-lucide="shield-check" width="18"></i> License &amp; Billing`;

        const settingsLink = navMenu.querySelector('a[href="settings.html"]');
        if (settingsLink) {
            navMenu.insertBefore(licLink, settingsLink);
        } else {
            navMenu.appendChild(licLink);
        }
    }

    // 3. Replace old .upgrade-card with the custom Enterprise License card
    if (!document.getElementById("sidebarLicenseCard")) {
        const card = document.createElement("div");
        card.className = "license-sidebar-card";
        card.id = "sidebarLicenseCard";
        card.innerHTML = `
            <div class="lic-card-top">
                <span class="lic-badge-title"><i data-lucide="shield-check" width="13"></i> Enterprise License</span>
                <span class="lic-live-pill" id="sidebarLicBadge"><span class="lic-live-dot"></span> LIVE</span>
            </div>
            <div class="lic-edition">ACTIVE • DEDICATED EDITION</div>
            <div class="lic-rows">
                <div class="lic-row"><span class="lic-row-name">VPS Server</span><span class="lic-row-val" id="sb-vps">--</span></div>
                <div class="lic-row"><span class="lic-row-name">Web Hosting</span><span class="lic-row-val" id="sb-hosting">--</span></div>
                <div class="lic-row"><span class="lic-row-name">Custom Domain</span><span class="lic-row-val" id="sb-domain">--</span></div>
            </div>
            <a href="license.html" class="lic-cta-btn">
                <span>Renew / Manage Licenses</span>
                <i data-lucide="arrow-up-right" width="14"></i>
            </a>
        `;

        const oldUpgradeCard = sidebar.querySelector(".upgrade-card");
        if (oldUpgradeCard) {
            oldUpgradeCard.replaceWith(card);
        } else {
            sidebar.appendChild(card);
        }
    }

    if (typeof lucide !== "undefined") {
        lucide.createIcons({ root: sidebar });
    }

    // 4. Hydrate live status from backend
    try {
        const res = await fetch("https://isp.huntjobs.co.ke/api/admin/license");
        if (!res.ok) return;
        const data = await res.json();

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
    } catch (err) {
        console.error("Sidebar license badge sync failed:", err);
    }
});