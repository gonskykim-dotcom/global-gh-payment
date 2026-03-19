/**
 * Fintree Payment Universal Script (Vercel Hosted)
 * Combined with Payment Induction & Server-side Verification
 */

(function () {
    const LOG_PREFIX = "[Fintree Vercel] ";
    console.log(LOG_PREFIX + "Initialized. Protocol:", location.protocol, "Path:", location.pathname);

    // --- Multi-Tenant Configuration ---
    const TENANTS = {
        'pg-test.imweb.me': {
            PUBLIC_KEY: 'pk_0609-125e50-859-c21a1',
            TID: '1234'
        },
        'repflix1.co.kr': {
            PUBLIC_KEY: 'pk_b415-849394-48b-c3387',
            TID: '1234'
        }
    };

    const currentHostname = location.hostname;

    // 로컬 환경 또는 Vercel 앱 자체 도메인 접근 허용을 위한 로직 (.vercel.app)
    let isAllowed = !!TENANTS[currentHostname] || currentHostname.endsWith('.vercel.app') || currentHostname === 'localhost' || currentHostname === '127.0.0.1';

    if (!isAllowed) {
        console.warn(LOG_PREFIX + "Script execution blocked: Domain not allowed (" + currentHostname + ")");
        return;
    }

    let tenantConfig = TENANTS[currentHostname];
    if (!tenantConfig) {
        tenantConfig = TENANTS['pg-test.imweb.me'];
    }

    // --- Configurations ---
    const CONFIG = {
        PUBLIC_KEY: tenantConfig.PUBLIC_KEY,
        TID: tenantConfig.TID,
        VERIFY_API: '/api/verify', // Vercel API Route
        PATHS: {
            INFO: '/shop_payment',
            CONFIRM: '/shop_payment_complete',
            SUCCESS: '/payment-success',
            CANCEL: '/payment-cancel'
        }
    };

    // --- Helper Functions ---

    function waitForData(selectors, callback, maxRetries = 10) {
        let retries = 0;
        const interval = setInterval(() => {
            let found = null;
            for (const sel of selectors) {
                const el = document.querySelector(sel);
                if (el && el.innerText.trim().length > 0) {
                    found = el;
                    break;
                }
            }
            if (found || retries >= maxRetries) {
                clearInterval(interval);
                callback(found);
            }
            retries++;
        }, 500);
    }

    function pathMatches(targetPath) {
        const currentPath = location.pathname;
        return currentPath === targetPath ||
            currentPath === targetPath + '.html' ||
            currentPath === targetPath + '/' ||
            currentPath.endsWith(targetPath + '.html');
    }

    function getRedirectUrl(targetPath) {
        const isLocal = location.pathname.endsWith('.html') || location.protocol === 'file:';
        return targetPath + (isLocal ? '.html' : '');
    }

    function getURLParam(name) {
        const results = new RegExp("[\\?&]" + name + "=([^&#]*)").exec(location.search);
        return results === null ? "" : decodeURIComponent(results[1].replace(/\+/g, " "));
    }

    // --- Page Handlers ---

    function handleShopPayment() {
        console.log(LOG_PREFIX + "Routing: Order Info Page");

        function injectCreditCardOption() {
            const observer = new MutationObserver((mutations, obs) => {
                const spans = Array.from(document.querySelectorAll('span'));
                const bankSpan = spans.find(span => span.textContent.trim() === '무통장입금');
                const targetContainer = bankSpan ? bankSpan.closest('fieldset') : null;

                if (targetContainer) {
                    if (targetContainer.querySelector('#fnt-credit-radio')) return;

                    console.log(LOG_PREFIX + "UI Injection: Adding Credit Card Option");
                    const htmlString = `
                        <label class="css-1u9u1mr fnt-credit-label" style="display:block; margin-bottom:10px; cursor:pointer;">
                            <input name="method" type="radio" class="css-mjjzjv" value="OPM01|1000_CREDIT" id="fnt-credit-radio">
                            <div class="css-3gkahp"><span class="css-epvm6" style="font-weight:bold;">신용카드</span></div>
                        </label>
                    `;
                    const tempDiv = document.createElement('div');
                    tempDiv.innerHTML = htmlString.trim();
                    const newCreditLabel = tempDiv.firstChild;
                    targetContainer.prepend(newCreditLabel);

                    const creditRadio = document.getElementById('fnt-credit-radio');
                    const bankRadios = targetContainer.querySelectorAll('input[name="method"]:not(#fnt-credit-radio)');

                    newCreditLabel.addEventListener('click', () => {
                        console.log(LOG_PREFIX + "Method Selected: CREDIT");
                        saveCurrentState("Credit Select", "CREDIT");
                    });

                    bankRadios.forEach(r => {
                        r.closest('label')?.addEventListener('click', () => {
                            console.log(LOG_PREFIX + "Method Selected: BANK");
                            saveCurrentState("Bank Select", "BANK");
                        });
                    });

                    let attempts = 0;
                    const enforcer = setInterval(() => {
                        if (creditRadio && !creditRadio.checked) {
                            creditRadio.checked = true;
                            newCreditLabel.click();
                        }
                        if (++attempts > 20) clearInterval(enforcer);
                    }, 150);

                    obs.disconnect();
                }
            });
            observer.observe(document.body, { childList: true, subtree: true });
        }

        function saveCurrentState(source = "Manual", overrideMethod = null) {
            let ordererName = document.querySelector('input[name="ordererName"]')?.value || '';
            let ordererTel = document.querySelector('input[name="ordererCall"]')?.value || '';
            let ordererEmail = document.querySelector('input[name="ordererEmail"]')?.value || '';

            if (!ordererName || !ordererTel) {
                const headers = Array.from(document.querySelectorAll('header, h2, h3, div, span, p'));
                const orderHeader = headers.find(h => {
                    const text = h.innerText.replace(/\s/g, '');
                    return text.includes('주문자정보') || text.includes('주문자');
                });

                if (orderHeader) {
                    let infoBox = orderHeader.nextElementSibling;
                    if (!infoBox || infoBox.tagName === 'HR') infoBox = orderHeader.parentElement;

                    if (infoBox) {
                        const texts = Array.from(infoBox.querySelectorAll('p, span')).map(el => el.innerText.trim()).filter(t => t.length > 0);
                        if (!ordererName && texts.length > 0) ordererName = texts[0] || '';
                        if (!ordererTel && texts.length > 1) ordererTel = texts[1] || '';
                        if (!ordererEmail && texts.length > 2) ordererEmail = texts[2] || '';
                    }
                }
            }

            // [핵심 변경] 강건한(Robust) 텍스트 기반 탐색
            let itemName = '상품';
            let qty = '1';
            let totalAmount = '0';

            const allElements = document.querySelectorAll('span, div, p, header, h1, h2, h3');

            // 1. 총 결제 금액
            for (let i = 0; i < allElements.length; i++) {
                const text = allElements[i].innerText.trim();
                if (text === '총 주문금액' || text === '최종 결제 금액' || text === '결제금액') {
                    const parentText = allElements[i].parentElement.innerText;
                    const numbers = parentText.replace(/[^0-9]/g, '');
                    if (numbers && parseInt(numbers) > 0) {
                        totalAmount = numbers;
                        break;
                    }
                }
            }

            // 2. 상품명 및 수량
            for (let i = 0; i < allElements.length; i++) {
                const text = allElements[i].innerText.trim();
                if (text === '주문 상품 정보' || text === '주문상품') {
                    let container = allElements[i].parentElement;
                    while (container && container.tagName !== 'BODY' && container.innerText.length < 50) {
                        container = container.parentElement;
                    }
                    if (container) {
                        const img = container.querySelector('img');
                        if (img && img.nextElementSibling) {
                            itemName = img.nextElementSibling.innerText.split('\n')[0].trim();
                        } else {
                            const lines = container.innerText.split('\n').map(l => l.trim()).filter(l => l.length > 0 && l !== '주문 상품 정보' && l !== '주문상품');
                            if (lines.length > 0) itemName = lines[0];
                        }
                        const qtyMatch = container.innerText.match(/([0-9]+)\s*개/);
                        if (qtyMatch && qtyMatch[1]) qty = qtyMatch[1];
                    }
                    break;
                }
            }

            // Fallback
            if (totalAmount === '0') {
                const amountEl = document.querySelector('.css-z3pbio, ._total_price, .total_price, .css-sgqlnb');
                if (amountEl) totalAmount = amountEl.innerText.replace(/[^0-9]/g, '');
            }
            if (itemName === '상품') {
                const itemEl = document.querySelector('.css-a0a2v3, ._product_name');
                if (itemEl && itemEl.innerText.trim()) itemName = itemEl.innerText.trim();
            }
            if (qty === '1') {
                const qtyEl = document.querySelector('.css-15fzge, ._product_qty');
                if (qtyEl) qty = qtyEl.innerText.replace(/[^0-9]/g, '');
            }

            let method = overrideMethod;
            if (!method) {
                const creditRadio = document.getElementById('fnt-credit-radio');
                method = (creditRadio && creditRadio.checked) ? 'CREDIT' : 'BANK';
            }

            const paymentData = {
                orderNo: 'ORD-' + new Date().getTime(),
                amount: totalAmount,
                userName: ordererName,
                userTel: ordererTel,
                userEmail: ordererEmail,
                itemName: itemName,
                qty: qty,
                method: method
            };

            if (totalAmount !== '0') {
                localStorage.setItem('fintree_pay_data', JSON.stringify(paymentData));
                console.log(LOG_PREFIX + `Auto-Save [${source}] [${method}]:`, paymentData);
            }
        }

        window.addEventListener('load', function () {
            injectCreditCardOption();

            const inputNames = ["ordererName", "ordererCall", "ordererEmail"];
            inputNames.forEach(name => {
                const el = document.querySelector(`input[name="${name}"]`);
                if (el) el.addEventListener('input', () => saveCurrentState("Input Event"));
            });

            setInterval(() => {
                if (pathMatches(CONFIG.PATHS.INFO)) saveCurrentState("Background Timer");
            }, 2000);

            document.addEventListener('click', function (e) {
                const btn = e.target.closest('button[type="submit"], ._btn_payment');
                if (btn && (btn.innerText.includes('결제하기') || btn.classList.contains('css-1tf84sl'))) {
                    console.log(LOG_PREFIX + "Checking intent before submission...");
                    const paymentSection = document.querySelector('fieldset.css-m9n4sa')?.parentElement;
                    if (paymentSection) paymentSection.style.opacity = '0';

                    saveCurrentState("Final Intercept");

                    const isLocal = location.pathname.endsWith('.html') || location.protocol === 'file:';
                    if (isLocal) {
                        e.preventDefault();
                        location.href = getRedirectUrl(CONFIG.PATHS.CONFIRM);
                    }
                }
            }, true);
        });
    }

    function handleShopPaymentComplete() {
        console.log(LOG_PREFIX + "Routing: Auth/Confirmation Page");

        function executePay(params) {
            console.log(LOG_PREFIX + "Step 2 - Initiating MARU.pay", params);
            setTimeout(function () {
                if (typeof MARU !== 'undefined') {
                    MARU.pay({
                        payRoute: "3d",
                        responseFunction: window.paymentResultByJS,
                        publicKey: CONFIG.PUBLIC_KEY,
                        trackId: params.trackId,
                        amount: params.amount,
                        redirectUrl: window.location.origin + getRedirectUrl(CONFIG.PATHS.SUCCESS),
                        webhookUrl: getRedirectUrl(CONFIG.PATHS.SUCCESS), // Vercel 서버 웹훅 사용시 수정 필요
                        itemName: params.itemName,
                        userEmail: params.userEmail,
                        userName: params.userName,
                        userTel: params.userTel,
                        mode: 'layer',
                        debugMode: 'live'
                    });
                } else {
                    console.error(LOG_PREFIX + "MARU SDK Not Found.");
                }
            }, 500);
        }

        window.paymentResultByJS = function (data) {
            console.log(LOG_PREFIX + "SDK Callback Data Received:", data);
            if (!data || !data.result) return;

            var resultCd = data.result.resultCd;
            var resultMsg = data.result.resultMsg || '';

            if (resultCd === '0000') {
                var trackId = (data.pay && data.pay.trackId) ? data.pay.trackId : getURLParam('order_no');
                console.log(LOG_PREFIX + "Payment Success! Redirecting to Result Page...");
                location.href = getRedirectUrl(CONFIG.PATHS.SUCCESS) + '?status=success&trackId=' + trackId;
            } else {
                console.warn(LOG_PREFIX + "Payment Error/Cancel. Code:", resultCd);
                var isUserCancel = resultMsg.includes('취소') || resultMsg.toLowerCase().includes('cancel');
                if (isUserCancel && resultCd !== '9999') {
                    location.href = getRedirectUrl(CONFIG.PATHS.CANCEL);
                } else {
                    location.href = getRedirectUrl(CONFIG.PATHS.SUCCESS) + '?status=fail&msg=' + encodeURIComponent(data.result.advanceMsg || resultMsg);
                }
            }
        };

        window.addEventListener('load', function () {
            var params = { trackId: '', amount: '0', userName: 'Guest', userTel: '01000000000', userEmail: '', itemName: '상품' };

            function createLoadingOverlay() {
                if (document.getElementById('fnt-loading-overlay')) return;
                const overlay = document.createElement('div');
                overlay.id = 'fnt-loading-overlay';
                overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(255,255,255,1); z-index:9998; display:flex; flex-direction:column; align-items:center; justify-content:center; font-family:sans-serif; transition: opacity 0.5s;';
                const style = document.createElement('style');
                style.innerHTML = `
                    @keyframes fnt-spin { to { transform: rotate(360deg); } }
                    .fnt-spinner { width: 45px; height: 45px; border: 4px solid #f3f3f3; border-top-color: #000; border-radius: 50%; animation: fnt-spin 1s linear infinite; margin-bottom: 20px; }
                `;
                document.head.appendChild(style);
                overlay.innerHTML = `
                    <div class="fnt-spinner"></div>
                    <div style="font-weight: 600; font-size: 16px; color: #333;">결제 시스템을 불러오고 있습니다...</div>
                `;
                document.body.appendChild(overlay);
            }

            function startButtonWatcher(p) {
                const observer = new MutationObserver((mutations, obs) => {
                    const container = document.querySelector('.css-k008qs');
                    if (container && !document.querySelector('.pay-button-fintree')) {
                        const btn = document.createElement('a');
                        btn.href = 'javascript:void(0)';
                        btn.className = 'pay-button css-fi2s5q pay-button-fintree';
                        btn.innerText = '신용카드';
                        btn.onclick = function (e) {
                            e.preventDefault();
                            createLoadingOverlay();
                            executePay(p);
                        };
                        container.appendChild(btn);
                        obs.disconnect();
                    }
                });
                observer.observe(document.body, { childList: true, subtree: true });
            }

            try {
                var stored = JSON.parse(localStorage.getItem('fintree_pay_data'));
                if (stored && stored.amount && stored.amount !== '0') {
                    params.trackId = stored.orderNo;
                    params.amount = stored.amount;
                    params.userName = stored.userName;
                    params.userTel = stored.userTel;
                    params.userEmail = stored.userEmail;

                    var baseName = stored.itemName || "상품";
                    if (baseName.length > 20) baseName = baseName.substring(0, 20) + "...";
                    params.itemName = baseName + (stored.qty > 1 ? " 외 " + (stored.qty - 1) + "건" : "");

                    startButtonWatcher(params);

                    if (stored.method === 'CREDIT') {
                        createLoadingOverlay();
                        stored.method = 'DONE';
                        localStorage.setItem('fintree_pay_data', JSON.stringify(stored));
                        executePay(params);
                        return;
                    }
                }
            } catch (e) {
                console.error(LOG_PREFIX + "Storage Parse Error", e);
            }
        });
    }

    function handlePaymentSuccess() {
        console.log(LOG_PREFIX + "Routing: Result Page");

        // --- Server-side Verification ---
        async function verifyPayment() {
            const status = getURLParam('status');
            const trackId = getURLParam('trackId');

            if (status === 'success' && trackId) {
                console.log(LOG_PREFIX + "Checking final payment status via Vercel API...");
                try {
                    const response = await fetch(`${CONFIG.VERIFY_API}?trackId=${trackId}&hostname=${currentHostname}`);
                    const data = await response.json();

                    if (data.result && data.result.resultCd === '0000') {
                        console.log(LOG_PREFIX + "Payment Verified Successfully.");
                    } else {
                        console.warn(LOG_PREFIX + "Payment Verification Failed:", data.result.advanceMsg);
                        handleFailUI(data.result.advanceMsg || "결제 검증에 실패했습니다.");
                    }
                } catch (e) {
                    console.error(LOG_PREFIX + "Verification API Error:", e);
                }
            } else if (status === 'fail') {
                handleFailUI(getURLParam('msg'));
            }
        }

        function handleFailUI(msg) {
            const iconBox = document.getElementById('status-icon');
            const titleEl = document.getElementById('status-title');
            const msgEl = document.getElementById('status-msg');
            const btnArea = document.getElementById('action-btn-area');

            if (iconBox) {
                iconBox.style.backgroundColor = '#ffebee';
                iconBox.innerHTML = '<svg viewBox="0 0 24 24" style="fill:#f44336;width:40px;height:40px;"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
            }
            if (titleEl) { titleEl.innerText = '결제 실패'; titleEl.style.color = '#d32f2f'; }
            if (msgEl) {
                msgEl.innerHTML = '결제 검증 중 오류가 발생했거나 유효하지 않은 요청입니다.<br>' + (msg ? '<span style="color:#d32f2f;font-weight:bold;">[' + msg + ']</span>' : '다시 시도해 주세요.');
            }
            if (btnArea) {
                btnArea.innerHTML = '<a href="javascript:history.back()" style="background-color:#d32f2f;color:white;padding:14px;border-radius:6px;text-decoration:none;display:block;text-align:center;font-weight:bold;">다시 결제하기</a>';
            }
        }

        window.addEventListener('load', verifyPayment);
    }

    function handlePaymentCancel() {
        console.log(LOG_PREFIX + "Routing: Cancel Page");
    }

    // --- Boot ---
    function initRouter() {
        if (pathMatches(CONFIG.PATHS.INFO)) {
            handleShopPayment();
        } else if (pathMatches(CONFIG.PATHS.CONFIRM)) {
            handleShopPaymentComplete();
        } else if (pathMatches(CONFIG.PATHS.SUCCESS)) {
            handlePaymentSuccess();
        } else if (pathMatches(CONFIG.PATHS.CANCEL)) {
            handlePaymentCancel();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initRouter);
    } else {
        initRouter();
    }

})();
