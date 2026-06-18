/**
 * Fintree Payment Universal Script (Vercel Hosted)
 * Combined with Payment Induction & Server-side Verification
 */

(function () {
    const LOG_PREFIX = "[Fintree Vercel] ";


    // --- Multi-Tenant Configuration ---
    const TENANTS = {
        'pg-test.imweb.me': {
            PUBLIC_KEY: 'pk_ba4b-416eb8-712-e891b',
            TID: 'TMN025997'
        },
        'allinweb002.cafe24.com': {
            PUBLIC_KEY: 'pk_ba4b-416eb8-712-e891b',
            TID: 'TMN025997'
        },
        'repflix.uriweb.kr': {
            PUBLIC_KEY: 'pk_acdc-acdc97-acd-acdc9',
            TID: 'TMN010026'
        },
        'repflix1.co.kr': {
            PUBLIC_KEY: 'pk_acdc-acdc97-acd-acdc9',
            TID: 'TMN010026'
        },
       'repflix2.co.kr': {
            PUBLIC_KEY: 'pk_acdc-acdc97-acd-acdc9',
            TID: 'TMN010026'
        },
        // Site 3
        'celeb1004.kr': {
            PUBLIC_KEY: 'pk_0609-125e50-859-c21a1',
            TID: 'TMN010023'
        },
                // Site 3
        'www.celeb1004.kr': {
            PUBLIC_KEY: 'pk_0609-125e50-859-c21a1',
            TID: 'TMN010023'
        },
        // Site 4
        'goatrep.co.kr': {
            PUBLIC_KEY: 'pk_122d-d114c1-800-d0dcb',
            TID: 'TMN010024'
        },
        // Site 5
        'gengen.kr': {
            PUBLIC_KEY: 'pk_91b5-fbf2fb-df9-5715e',
            TID: 'TMN010022'
        },
                // Site 5
        'gengen.co.kr': {
            PUBLIC_KEY: 'pk_91b5-fbf2fb-df9-5715e',
            TID: 'TMN010022'
        },
        // Site 6
        'cred1.co.kr': {
            PUBLIC_KEY: 'pk_25c5-3f6e5f-e66-3d901',
            TID: 'TMN010160'
        },
                // Site 7
        'cred.uriweb.kr': {
            PUBLIC_KEY: 'pk_25c5-3f6e5f-e66-3d901',
            TID: 'TMN010160'
        },
        // Site 7
        'gayoon.top': {
            PUBLIC_KEY: 'pk_956b-dfa23e-073-707a8',
            TID: 'TMN009865'
        },
                // Site 7
        'gayoon.shop': {
            PUBLIC_KEY: 'pk_956b-dfa23e-073-707a8',
            TID: 'TMN009865'
        },
                // Site 7
        'gayoonshop.uriweb.kr': {
            PUBLIC_KEY: 'pk_956b-dfa23e-073-707a8',
            TID: 'TMN009865'
        },
        'www.mare2.com': {
            PUBLIC_KEY: 'pk_1bcf-2e2423-de7-12ea2',
            TID: 'TMN009879'
        },
        'mare2.com': {
            PUBLIC_KEY: 'pk_1bcf-2e2423-de7-12ea2',
            TID: 'TMN009879'
        },
        'julianne1.com': {
            PUBLIC_KEY: 'pk_acdf-acdff5-acd-acdff',
            TID: 'TMN025926'
        },
        'de-reina.co.kr': {
            PUBLIC_KEY: 'pk_acdf-acdff5-acd-acdff',
            TID: 'TMN025926'
        },
        'luxcrew.co.kr': {
            PUBLIC_KEY: 'pk_ba4b-416eb8-712-e891b',
            TID: 'TMN025997'
        }
    };

    const currentHostname = location.hostname;

    // 로컬 환경 또는 Vercel 앱 자체 도메인 접근 허용을 위한 로직 (.vercel.app)
    let isAllowed = !!TENANTS[currentHostname] || currentHostname.endsWith('.vercel.app') || currentHostname === 'localhost' || currentHostname === '127.0.0.1';

    if (!isAllowed) {
        console.warn(LOG_PREFIX + "Script execution blocked: Domain not allowed (" + currentHostname + ")");
        return;
    }
    // ---------------------------

    console.log(LOG_PREFIX + "Initialized. Protocol:", location.protocol, "Path:", location.pathname, "Tenant:", currentHostname);

    // --- Configurations ---

    // 스크립트가 로드된 호스트 도메인을 동적으로 감지 (API 호출 경로 자동 설정)
    let hostedDomain = 'https://global-gh-payment.vercel.app'; // 기본값
    try {
        if (document.currentScript && document.currentScript.src) {
            const scriptUrl = new URL(document.currentScript.src);
            hostedDomain = scriptUrl.origin;
        }
    } catch (e) {
        console.warn(LOG_PREFIX + "Failed to detect hosted domain, using default:", hostedDomain);
    }

    // 현재 테넌트 설정 찾기 (Vercel 기본 도메인으로 환불 등 접근 시 fallback 처리 - 첫번째 테넌트 사용 등)
    let tenantConfig = TENANTS[currentHostname];
    if (!tenantConfig) {
        // .vercel.app 등으로 직접 접속한 경우(주로 환불/조회) 임시로 첫 번째 테넌트 등 기본값 설정
        tenantConfig = TENANTS['pg-test.imweb.me'];
    }

    const CONFIG = {
        PUBLIC_KEY: tenantConfig.PUBLIC_KEY,
        TID: tenantConfig.TID,
        VERIFY_API: '/api/verify',
        HOSTED_DOMAIN: hostedDomain,
        PATHS: {
            INFO: '/shop_payment',
            CONFIRM: '/shop_payment_complete',
            SUCCESS: '/payment-success',
            CANCEL: '/payment-cancel',
            REFUND: '/payment-refund'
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

    // --- Byte Length Helpers (PG사 ITEM_NAME 50바이트 제한 대응) ---
    function getByteLength(str) {
        let bytes = 0;
        for (let i = 0; i < str.length; i++) {
            const code = str.charCodeAt(i);
            if (code <= 0x7F) bytes += 1;
            else if (code <= 0x7FF) bytes += 2;
            else bytes += 3;
        }
        return bytes;
    }

    function truncateToBytes(str, maxBytes) {
        let bytes = 0;
        for (let i = 0; i < str.length; i++) {
            const code = str.charCodeAt(i);
            const charBytes = (code <= 0x7F) ? 1 : (code <= 0x7FF) ? 2 : 3;
            if (bytes + charBytes > maxBytes) return str.substring(0, i);
            bytes += charBytes;
        }
        return str;
    }

    // --- Page Handlers ---

    // --- Shared Payment Logic ---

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

    function executePay(params) {
        console.log(LOG_PREFIX + "Initiating MARU.pay (Direct)", params);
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
                alert("결제 모듈을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
                location.reload();
            }
        }, 500);
    }

    window.paymentResultByJS = function (data) {
        console.log(LOG_PREFIX + "SDK Callback Data Received:", data);
        if (!data || !data.result) return;

        var resultCd = data.result.resultCd;
        var resultMsg = data.result.resultMsg || '';
        var advanceMsg = data.result.advanceMsg || resultMsg;

        if (resultCd === '0000') {
            // 결제 성공
            var trackId = (data.pay && data.pay.trackId) ? data.pay.trackId : getURLParam('order_no');
            console.log(LOG_PREFIX + "Payment Success! Redirecting to Result Page...");
            location.href = getRedirectUrl(CONFIG.PATHS.SUCCESS) + '?status=success&trackId=' + trackId;
        } else {
            // 결제 실패 또는 취소
            console.warn(LOG_PREFIX + "Payment Failed/Cancelled. Code:", resultCd, "Msg:", advanceMsg);
            location.href = getRedirectUrl(CONFIG.PATHS.CANCEL) + '?msg=' + encodeURIComponent(advanceMsg);
        }
    };

    function handleShopPayment() {
        console.log(LOG_PREFIX + "Routing: Order Info Page");

        function injectCustomPaymentUI() {
            const checkInterval = setInterval(() => {
                // 결제수단 섹션 찾기 (헤더 텍스트로 찾음)
                const headers = Array.from(document.querySelectorAll('header, h2, h3, .title, .css-17g8nhj')); // .css-17g8nhj 추가
                const paymentHeader = headers.find(h => h.innerText.replace(/\s/g, '').includes('결제수단'));

                if (!paymentHeader) return;

                const paymentSection = paymentHeader.closest('div[class*="css-"]') || paymentHeader.closest('.pay-method-section') || paymentHeader.parentElement;
                if (!paymentSection) return;

                // 이미 주입되었는지 확인, 혹은 이미 커스텀 UI가 있는지
                if (paymentSection.querySelector('.pay-method-custom')) {
                    clearInterval(checkInterval);
                    return;
                }

                // 무통장입금 라디오 버튼 찾기 (필수)
                const radios = Array.from(document.querySelectorAll('input[type="radio"]'));
                const bankRadio = radios.find(r => r.value && r.value.includes('OPM01'));

                if (!bankRadio) return;

                // 무통장입금 라디오 강제 선택
                if (!bankRadio.checked) {
                    bankRadio.click();
                }

                // [중요] 입금자명/은행선택 컨테이너(.css-1hw29i9)를 찾아서 추출 (fieldset 숨기기 전에 대피)
                // shop_payment.html 구조상: fieldset -> div -> div.css-1hw29i9
                // 이 요소를 커스텀 UI 쪽으로 이동시켜야 함.
                let depositorBlock = document.querySelector('.css-1hw29i9');
                if (!depositorBlock) {
                    // 클래스가 없을 경우 input의 부모를 찾음
                    const input = document.querySelector('input[placeholder*="입금자명"]') || document.querySelector('input[name="depositor"]');
                    if (input) {
                        depositorBlock = input.closest('div') === input.parentElement ? input.parentElement : input.closest('div');
                        // 만약 부모가 label이면 그 위
                        if (depositorBlock && depositorBlock.tagName === 'LABEL') depositorBlock = depositorBlock.parentElement;
                    }
                }

                console.log(LOG_PREFIX + "Depositor Block found for extraction:", depositorBlock);

                // 커스텀 UI HTML 생성
                const customUI = document.createElement('div');
                customUI.className = 'pay-method-custom';
                customUI.innerHTML = `
                <style>
                    .pay-method-custom { display: flex; flex-direction: column; gap: 15px; margin: 15px 0; }
                    .pay-method-buttons { display: flex; gap: 10px; }
                    .pay-method-custom button {
                        flex: 1;
                        padding: 15px;
                        border: 1px solid #ddd;
                        border-radius: 8px;
                        background: #fff;
                        font-weight: bold;
                        cursor: pointer;
                        font-size: 16px;
                    }
                    .pay-method-custom button.active {
                        border-color: #333;
                        background: #333;
                        color: #fff;
                    }
                    .pay-guide-text { font-size: 13px; color: #666; margin-bottom: 5px; line-height: 1.5; }
                    /* 이식된 입금자명 컨테이너 스타일 보정 */
                    .moved-depositor-block { margin-top: 10px; padding: 10px; border: 1px solid #eee; border-radius: 4px; background: #fafafa; }
                </style>
                <div class="pay-guide-text">
                    * 아래 버튼을 눌러 결제수단을 선택해주세요.<br>
                    * 카드결제 오류 시 <a href="#" onclick="alert('카드사 정책에 따라 할부가 제한될 수 있습니다.'); return false;">고객센터</a>로 문의주세요.
                </div>
                <div class="pay-method-buttons">
                    <button type="button" data-method="CREDIT" class="active">💳 카드결제</button>
                    <button type="button" data-method="BANK">🏦 무통장입금</button>
                </div>
                <div id="fnt-depositor-area"></div>
            `;

                // 헤더 바로 다음에 주입
                paymentHeader.insertAdjacentElement('afterend', customUI);

                // 입금자명 입력란 커스텀 UI로 이동
                if (depositorBlock) {
                    depositorBlock.classList.add('moved-depositor-block');
                    customUI.querySelector('#fnt-depositor-area').appendChild(depositorBlock);
                }

                // [중요] 이제 기존 fieldset 숨기기
                const fieldset = bankRadio.closest('fieldset');
                if (fieldset) {
                    fieldset.style.display = 'none';
                }

                // 이벤트 리스너
                const buttons = customUI.querySelectorAll('button');
                const bankSelect = document.querySelector('select[name^="cash_idx"]');
                const depositorInput = customUI.querySelector('input[placeholder*="입금자명"]') || customUI.querySelector('input[name="depositor"]');

                // 초기 상태 설정
                updatePaymentState('CREDIT', bankSelect, depositorInput, depositorBlock);

                buttons.forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        const method = e.target.getAttribute('data-method');
                        console.log(LOG_PREFIX + "Button Clicked:", method);

                        buttons.forEach(b => b.classList.remove('active'));
                        e.target.classList.add('active');

                        updatePaymentState(method, bankSelect, depositorInput, depositorBlock);
                    });
                });

                console.log(LOG_PREFIX + "Custom Payment UI Injected & Block Extracted");
                clearInterval(checkInterval);

            }, 500);
        }

        function updatePaymentState(method, bankSelect, depositorInput, depositorBlock) {
            console.log(LOG_PREFIX + "updatePaymentState:", method, depositorBlock);

            // 1. localStorage 저장
            const stateMethod = method === 'CREDIT' ? 'CreditCard' : 'BankTransfer';
            localStorage.setItem('payMethod', stateMethod);

            // 2. 입력란/블록 표시/숨김
            // 유저 제안: "display: flex" 사용
            if (depositorBlock) {
                if (method === 'CREDIT') {
                    depositorBlock.style.display = 'none';
                    if (depositorInput) depositorInput.value = '카드결제';
                } else {
                    depositorBlock.style.display = 'flex'; // 혹은 block. 유저 요청대로 flex 시도
                    depositorBlock.style.flexDirection = 'column'; // 보통 세로 정렬이 안전함
                    depositorBlock.style.gap = '8px';
                    if (depositorInput && depositorInput.value === '카드결제') depositorInput.value = '';
                }
            } else if (depositorInput) {
                // 블록을 못 찾았을 경우 input이라도 제어
                depositorInput.style.display = (method === 'CREDIT') ? 'none' : 'block';
            }

            // 3. 계좌 선택
            if (bankSelect) {
                if (bankSelect.options.length > 1) {
                    const index = (method === 'CREDIT') ? 0 : 1;
                    if (bankSelect.options.length > index) {
                        bankSelect.selectedIndex = index;
                        bankSelect.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }
            }
        }

        function saveCurrentState(source = "Manual", overrideMethod = null) {
            // =====================================================
            // 주문자 정보 추출 (3단계 우선순위)
            // 케이스 A(비회원): input 필드
            // 케이스 B(회원): div.css-79elbk 내 p 태그
            // 케이스 C(Fallback): 전체 텍스트 스캔
            // =====================================================
            let ordererName = '';
            let ordererTel = '';
            let ordererEmail = '';

            // [1단계] 비회원: input 필드 직접 참조 (exam1, exam3)
            const inputName = document.querySelector('input[name="ordererName"]');
            const inputTel = document.querySelector('input[name="ordererCall"]');
            const inputEmail = document.querySelector('input[name="ordererEmail"]');
            if (inputName) ordererName = inputName.value.trim();
            if (inputTel) ordererTel = inputTel.value.trim();
            if (inputEmail) ordererEmail = inputEmail.value.trim();

            // [2단계] 회원: .css-79elbk 내 p 태그 직접 참조 (exam2, exam4)
            if (!ordererName && !ordererTel) {
                const memberBox = document.querySelector('.css-79elbk');
                if (memberBox) {
                    const nameEl = memberBox.querySelector('.css-16bpq7r');
                    const telEls = memberBox.querySelectorAll('.css-1pn9566');
                    if (nameEl) ordererName = nameEl.innerText.trim();
                    if (telEls[0]) ordererTel = telEls[0].innerText.trim();
                    if (telEls[1]) ordererEmail = telEls[1].innerText.trim();
                }
            }

            // [3단계] Fallback: 전화번호가 없거나 규칙에 맞지 않을 때만 전체 스캔
            const telRegex = /01[016789]-?\d{3,4}-?\d{4}/;
            if (!telRegex.test(ordererTel)) {
                console.log(LOG_PREFIX + "Fallback scan triggered (no valid tel found in steps 1-2)");
                const allElements = document.querySelectorAll('span, div, p');
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                const excludedWords = [
                    '가상계좌', '무통장', '입금', '수정', '배송비', '무료', '뒤로', '결제', '다음', '이전',
                    '취소', '확인', '더보기', '쿠폰', '적립금', '주문', '조회', '변경', '선택', '검색',
                    '전체', '개인정보', '동의', '약관', '닫기', '적용', '로그아웃', '마이페이지'
                ];
                let foundTel = '';
                let foundEmail = '';
                let possibleNames = [];
                for (let el of allElements) {
                    if (el.children.length === 0 && el.innerText) {
                        const text = el.innerText.trim();
                        if (!foundTel && telRegex.test(text)) {
                            foundTel = text.match(telRegex)[0];
                        } else if (!foundEmail && emailRegex.test(text)) {
                            foundEmail = text;
                        } else if (!telRegex.test(text) && !emailRegex.test(text) && /^[가-힣a-zA-Z]{2,10}$/.test(text)) {
                            if (!excludedWords.includes(text)) {
                                possibleNames.push(text);
                            }
                        }
                    }
                }
                if (!ordererTel && foundTel) ordererTel = foundTel;
                if (!ordererEmail && foundEmail) ordererEmail = foundEmail;
                if (!ordererName && possibleNames.length > 0) ordererName = possibleNames[0];
            }

            // [핵심 변경] 강건한(Robust) 텍스트 기반 탐색
            let itemName = '상품';
            let qty = '1';
            let totalAmount = '0';

            const allElements = document.querySelectorAll('span, div, p, header, h1, h2, h3');

            // 1. 총 결제 금액 (총 주문금액 / 결제금액)
            // 우선순위 1: 확실한 CSS 클래스 선택자 (안정성)
            const amountEl = document.querySelector('.css-z3pbio, .css-x99dng, .css-1i1erzf, .css-nxbuqh, ._total_price, .total_price, .css-sgqlnb, .css-rjxea9');
            if (amountEl) {
                const numbers = amountEl.innerText.replace(/[^0-9]/g, '');
                if (numbers && parseInt(numbers) > 0) totalAmount = numbers;
            }

            // 우선순위 2: 텍스트 기반 탐색 (Fallback)
            if (totalAmount === '0') {
                for (let i = 0; i < allElements.length; i++) {
                    const text = allElements[i].innerText.trim();
                    // includes 대신 === 를 사용하여 부적절하게 큰 컨테이너가 걸리지 않도록 함
                    if (text === '총 주문금액' || text === '최종 결제 금액' || text === '결제금액') {
                        const parentText = allElements[i].parentElement.innerText;
                        const numbers = parentText.replace(/[^0-9]/g, '');
                        if (numbers && parseInt(numbers) > 0) {
                            totalAmount = numbers;
                            break;
                        }
                    }
                }
            }

            // 2. 상품명 및 수량 (주문 상품 정보 영역 탐색)
            // 우선순위 1: 확실한 CSS 클래스 선택자 (상품 목록 전체)
            const itemEls = document.querySelectorAll('.css-a0a2v3, ._product_name');
            if (itemEls && itemEls.length > 0) {
                itemName = itemEls[0].innerText.trim();
                let totalQty = 0;

                // 각 시품의 수량 합산 (단일 혹은 복수)
                const qtyEls = document.querySelectorAll('.css-15fzge, ._product_qty');
                qtyEls.forEach(el => {
                    const text = el.innerText.trim();
                    // 사이즈 숫자(예: 95)와 병합되는 오류 방지를 위해 '숫자+개' 우선 추출
                    const match = text.match(/([0-9]+)\s*개/);
                    if (match && match[1]) {
                        totalQty += parseInt(match[1]);
                    } else {
                        const num = parseInt(text.replace(/[^0-9]/g, ''));
                        // 비정상적인 값 방지를 위해 1000개 이내로 제한
                        if (!isNaN(num) && num < 1000) totalQty += num;
                    }
                });

                if (totalQty > 0) {
                    qty = totalQty.toString();
                } else {
                    qty = itemEls.length.toString(); // Fallback: 상품명 개수
                }

                // 주의: 여기서 " 외 N건"을 추가하지 않음 (handleShopPaymentComplete에서 바이트 기준으로 한 번만 추가)
                // qty에 총 수량이 이미 반영되어 있으므로 접미사는 최종 단계에서 처리
            } else {
                // 우선순위 2: 텍스트 기반 탐색 (Fallback)
                let productAreaFound = false;
                for (let i = 0; i < allElements.length; i++) {
                    const text = allElements[i].innerText.trim();
                    if (text === '주문 상품 정보' || text === '주문상품') {
                        productAreaFound = true;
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
                            if (qtyMatch && qtyMatch[1]) {
                                qty = qtyMatch[1];
                            }
                        }
                        break;
                    }
                }
            }

            // Fallback: 기존 정적 클래스명 탐색 (최후의 보루)
            if (totalAmount === '0') {
                const amountEl = document.querySelector('.css-x99dng, .css-z3pbio, .css-1i1erzf, .css-nxbuqh, ._total_price, .total_price, .css-sgqlnb, .css-rjxea9');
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
                // [Fix] 커스텀 UI 상태(payMethod)를 우선 확인
                const uiState = localStorage.getItem('payMethod');
                if (uiState === 'CreditCard') {
                    method = 'CREDIT';
                } else if (uiState === 'BankTransfer') {
                    method = 'BANK';
                } else {
                    // Fallback: DOM에서 활성화된 버튼 찾기
                    const activeBtn = document.querySelector('.pay-method-custom button.active');
                    method = activeBtn ? activeBtn.getAttribute('data-method') : 'BANK';
                }
            }

            let urlOrderNo = getURLParam('order_no');
            const paymentData = {
                orderNo: urlOrderNo || ('ORD-' + new Date().getTime()),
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
                return paymentData; // Return data for direct use
            }
            return null;
        }

        window.addEventListener('load', function () {
            // injectCreditCardOption 함수는 더 이상 사용하지 않음
            // injectCreditCardOption(); 

            const inputNames = ["ordererName", "ordererCall", "ordererEmail"];
            inputNames.forEach(name => {
                const el = document.querySelector(`input[name="${name}"]`);
                if (el) el.addEventListener('input', () => saveCurrentState("Input Event"));
            });

            setInterval(() => {
                if (pathMatches(CONFIG.PATHS.INFO)) saveCurrentState("Background Timer");
            }, 2000);

            document.addEventListener('click', function (e) {
                // 버튼 식별 (기존 클래스 + case2 클래스 css-clap0e 추가)
                const btn = e.target.closest('button[type="submit"], ._btn_payment, .css-1tf84sl, .css-clap0e');
                if (btn && btn.innerText.includes('결제하기')) {
                    console.log(LOG_PREFIX + "Payment button clicked. Allowing form submission.");

                    // localStorage에서 저장된 의도 확인 (라디오 버튼 상태와 무관)
                    try {
                        const stored = JSON.parse(localStorage.getItem('fintree_pay_data'));
                        if (stored && stored.method === 'CREDIT') {
                            console.log(LOG_PREFIX + "Stored intent: CREDIT -> Will process on next page");
                        } else {
                            console.log(LOG_PREFIX + "Stored intent: BANK or undefined -> Normal Imweb flow");
                        }
                    } catch (e) {
                        console.log(LOG_PREFIX + "No stored data");
                    }

                    // 무조건 폼 제출 허용 (아임웹이 무통장입금으로 주문 생성 후 리다이렉트)
                    return true;
                }
            }, true);
        });

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', injectCustomPaymentUI);
        } else {
            injectCustomPaymentUI();
        }

        // 주기적으로 상태 저장
        setInterval(() => {
            saveCurrentState();
        }, 1000);
    }

    function handleShopPaymentComplete() {
        console.log(LOG_PREFIX + "Routing: Auth/Confirmation Page");

        // 버튼 생성 감시 함수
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

        window.addEventListener('load', function () {
            // URL 파라미터에서 주문 정보 수집 시도 (아임웹이 넘겨주는 order_no 등)
            let params = {
                trackId: getURLParam('order_no'),
                amount: '0',
                userName: '',
                userTel: '',
                userEmail: '',
                itemName: '상품'
            };

            // localStorage에서 보완 정보 가져오기
            try {
                var stored = JSON.parse(localStorage.getItem('fintree_pay_data'));
                if (stored) {
                    // 주문번호(trackId)는 URL의 것이 가장 정확하므로 우선순위
                    if (!params.trackId) params.trackId = stored.orderNo;
                    if (stored.amount) params.amount = stored.amount;
                    params.userName = stored.userName;
                    params.userTel = stored.userTel;
                    params.userEmail = stored.userEmail;

                    var baseName = stored.itemName || "상품";
                    var MAX_ITEM_BYTES = 50; // PG사 ITEM_NAME 최대 50바이트
                    var suffix = (stored.qty > 1 ? " 외 " + (stored.qty - 1) + "건" : "");
                    var suffixBytes = getByteLength(suffix);
                    var availableBytes = MAX_ITEM_BYTES - suffixBytes;
                    if (getByteLength(baseName) > availableBytes) {
                        baseName = truncateToBytes(baseName, availableBytes - getByteLength("...")) + "...";
                    }
                    params.itemName = baseName + suffix;

                    // [핵심 수정] URL의 order_no가 localStorage와 다르면 localStorage 갱신
                    // shop_payment_complete 페이지의 order_no가 실제 결제에 사용되는 trackId이므로
                    if (params.trackId && params.trackId !== stored.orderNo) {
                        console.log(LOG_PREFIX + "Updating localStorage orderNo:", stored.orderNo, "->", params.trackId);
                        stored.orderNo = params.trackId;
                        localStorage.setItem('fintree_pay_data', JSON.stringify(stored));
                    }

                    // 무통장입금일 경우 -> 버튼 생성만 (자동 실행 X)
                    startButtonWatcher(params);

                    // 신용카드 결제 의도였는지 확인
                    if (stored.method === 'CREDIT') {
                        console.log(LOG_PREFIX + "Detected CREDIT intent from previous step. Launching Payment...");

                        // 이미 결제 완료된 건인지 체크 (중복 실행 방지)
                        if (stored.status === 'DONE') {
                            console.log("Payment already completed for this session.");
                            return;
                        }

                        // 결제 실행
                        createLoadingOverlay();

                        executePay(params);
                    }
                }
            } catch (e) {
                console.error(LOG_PREFIX + "Storage Parse Error", e);
            }
        });
    }

    function handlePaymentSuccess() {
        console.log(LOG_PREFIX + "Routing: Result Page");

        // 즉각적인 하얀색 로딩 오버레이 띄우기 (실패 시 리다이렉트 때까지 유지)
        const cover = document.createElement('div');
        cover.id = 'fnt-success-cover';
        cover.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:#fff; z-index:999999; display:flex; flex-direction:column; align-items:center; justify-content:center; font-family:sans-serif;';
        cover.innerHTML = `
            <style>
                @keyframes fnt-spin-s { to { transform: rotate(360deg); } }
                .fnt-spinner-s { width: 45px; height: 45px; border: 4px solid #f3f3f3; border-top-color: #000; border-radius: 50%; animation: fnt-spin-s 1s linear infinite; margin-bottom: 20px; }
            </style>
            <div class="fnt-spinner-s"></div>
            <div style="font-weight: 600; font-size: 16px; color: #333;">결제 결과를 확인중입니다...</div>
        `;
        if (document.body) document.body.appendChild(cover);

        // SDK redirect 방식의 result JSON 파라미터 파싱
        function parseSDKResult() {
            try {
                const resultParam = getURLParam('result');
                if (resultParam) {
                    let cleaned = resultParam;
                    // 1단계: 앞뒤 따옴표 제거 (SDK가 "{ ... }" 형태로 감싸서 보냄)
                    if (cleaned.startsWith('"') && cleaned.endsWith('"')) {
                        cleaned = cleaned.slice(1, -1);
                    }
                    // 2단계: 이스케이프된 따옴표 복원
                    cleaned = cleaned.replace(/\\"/g, '"');
                    const parsed = JSON.parse(cleaned);
                    console.log(LOG_PREFIX + "SDK Result parsed from URL:", parsed);
                    return parsed;
                }
            } catch (e) {
                console.warn(LOG_PREFIX + "Failed to parse SDK result param:", e);
            }
            return null;
        }

        async function verifyPayment() {
            const status = getURLParam('status');
            let trackId = getURLParam('trackId');
            let trxId = null;
            let sdkResult = null;

            // --- 1단계: SDK 결과에서 정보 추출 ---
            sdkResult = parseSDKResult();
            if (sdkResult && sdkResult.pay) {
                if (!trackId && sdkResult.pay.trackId) {
                    trackId = sdkResult.pay.trackId;
                    console.log(LOG_PREFIX + "TrackId from SDK result:", trackId);
                }
                if (sdkResult.pay.trxId) {
                    trxId = sdkResult.pay.trxId;
                    console.log(LOG_PREFIX + "TrxId from SDK result:", trxId);
                }
            }

            // Fallback: localStorage에서 trackId
            if (!trackId) {
                try {
                    const stored = JSON.parse(localStorage.getItem('fintree_pay_data'));
                    if (stored && stored.orderNo) {
                        trackId = stored.orderNo;
                        console.log(LOG_PREFIX + "TrackId from localStorage:", trackId);
                    }
                } catch (e) { }
            }

            // --- 2단계: 필수값 기반 성공 판정 (SDK 결과 신뢰) ---
            let isSuccess = false;

            // 판정 조건 1: SDK result에서 resultCd가 0000
            if (sdkResult && sdkResult.result && sdkResult.result.resultCd === '0000') {
                isSuccess = true;
                console.log(LOG_PREFIX + "SUCCESS: SDK resultCd is 0000");
            }
            // 판정 조건 2: URL에 status=success + trackId 존재
            else if (status === 'success' && trackId) {
                isSuccess = true;
                console.log(LOG_PREFIX + "SUCCESS: URL status=success with trackId");
            }

            // --- 3단계: 결과 처리 ---
            if (isSuccess) {
                // 성공 확인 시 가려두었던 화면 노출
                const earlyStyle = document.getElementById('fnt-early-hide');
                if (earlyStyle) earlyStyle.remove();

                const coverEl = document.getElementById('fnt-success-cover');
                if (coverEl) coverEl.remove();

                // 주문번호 표시
                if (trackId) {
                    const orderInfo = document.getElementById('order-info');
                    const orderNoDisplay = document.getElementById('order-no-display');
                    if (orderInfo && orderNoDisplay) {
                        orderNoDisplay.innerText = trackId;
                        orderInfo.style.display = 'block';
                    }
                }

                console.log(LOG_PREFIX + "Payment confirmed. Sending email in background...");

                // 백그라운드: 이메일 발송용 Verify API 호출 (결과는 무시)
                try {
                    let verifyParams = new URLSearchParams();
                    if (trackId) verifyParams.append('trackId', trackId);
                    if (trxId) verifyParams.append('trxId', trxId);

                    // localStorage에서 고객 정보 추가
                    try {
                        const stored = JSON.parse(localStorage.getItem('fintree_pay_data'));
                        if (stored) {
                            if (stored.userName) verifyParams.append('userName', stored.userName);
                            if (stored.userTel) verifyParams.append('userTel', stored.userTel);
                            if (stored.userEmail) verifyParams.append('userEmail', stored.userEmail);
                        }
                    } catch (e) { }

                    // 현재 도메인 파라미터 추가 (멀티테넌트 인증용)
                    verifyParams.append('hostname', currentHostname);

                    fetch(`${CONFIG.HOSTED_DOMAIN}${CONFIG.VERIFY_API}?${verifyParams.toString()}`)
                        .then(r => r.json())
                        .then(data => console.log(LOG_PREFIX + "Verify API (background):", data.result))
                        .catch(err => console.warn(LOG_PREFIX + "Verify API background error (ignored):", err.message));
                } catch (e) {
                    console.warn(LOG_PREFIX + "Background verify call failed (ignored):", e.message);
                }

            } else {
                // 실패: 취소 페이지로 리다이렉트
                let failMsg = "결제가 완료되지 않았습니다.";
                if (sdkResult && sdkResult.result && sdkResult.result.advanceMsg) {
                    failMsg = sdkResult.result.advanceMsg;
                } else if (status === 'fail') {
                    failMsg = getURLParam('msg') || failMsg;
                }
                console.warn(LOG_PREFIX + "Payment not successful:", failMsg);
                location.href = getRedirectUrl(CONFIG.PATHS.CANCEL) + '?msg=' + encodeURIComponent(failMsg);
            }
        }

        window.addEventListener('load', verifyPayment);
    }

    function handlePaymentCancel() {
        console.log(LOG_PREFIX + "Routing: Cancel Page");
    }

    function handlePaymentRefund() {
        console.log(LOG_PREFIX + "Routing: Refund Page");

        function setupRefundButton(btn) {
            btn.onclick = async function () {
                const rootTrackId = document.getElementById('rootTrackId').value;
                const rootTrxDay = document.getElementById('rootTrxDay').value;
                const amount = document.getElementById('amount').value;
                const display = document.getElementById('result-display');

                if (!rootTrackId || !rootTrxDay) {
                    alert('주문번호와 거래일자를 입력해 주세요.');
                    return;
                }

                if (!confirm('정말로 해당 결제를 취소하시겠습니까?')) return;

                btn.disabled = true;
                btn.innerText = '취소 처리 중...';
                display.style.display = 'none';

                const refundData = {
                    refund: {
                        rootTrackId: rootTrackId,
                        rootTrxDay: rootTrxDay,
                        amount: amount ? parseInt(amount) : null,
                        trackId: 'REF-' + new Date().getTime(),
                        trxType: "ONTR",
                        hostname: currentHostname
                    }
                };

                console.log(LOG_PREFIX + "Requesting Refund...", refundData);

                try {
                    const response = await fetch(CONFIG.HOSTED_DOMAIN + '/api/refund', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(refundData)
                    });
                    const data = await response.json();

                    display.style.display = 'block';
                    if (data.result && data.result.resultCd === '0000') {
                        display.innerText = '✅ 결제 취소가 완료되었습니다. (' + data.result.advanceMsg + ')';
                        display.className = 'success';
                    } else {
                        display.innerText = '❌ 취소 실패: ' + (data.result ? data.result.advanceMsg : '알 수 없는 오류');
                        display.className = 'error';
                    }
                } catch (e) {
                    console.error(LOG_PREFIX + "Refund API Error:", e);
                    display.innerText = '❌ 통신 중 오류가 발생했습니다.';
                    display.className = 'error';
                    display.style.display = 'block';
                } finally {
                    btn.disabled = false;
                    btn.innerText = '즉시 취소하기';
                }
            };
        }

        const btn = document.getElementById('refund-btn');
        if (btn) {
            setupRefundButton(btn);
        } else {
            // Retry once for safety
            setTimeout(() => {
                const retryBtn = document.getElementById('refund-btn');
                if (retryBtn) setupRefundButton(retryBtn);
                else console.warn(LOG_PREFIX + "Refund Button Not Found");
            }, 500);
        }
    }

    // --- Boot (Routing) ---
    // 성공 페이지 진입 시 찰나의 깜빡임 원천 차단을 위한 CSS 주입
    // 글로벌 js가 파싱되자마자 즉시 body의 자식들을 투명화시키고 하얀 바탕을 깝니다.
    if (pathMatches(CONFIG.PATHS.SUCCESS)) {
        const earlyStyle = document.createElement('style');
        earlyStyle.id = 'fnt-early-hide';
        earlyStyle.innerHTML = `
            body > *:not(#fnt-success-cover) { opacity: 0 !important; pointer-events: none !important; }
            body { background: #fff !important; }
        `;
        document.documentElement.appendChild(earlyStyle);
    }

    function initRouter() {
        if (pathMatches(CONFIG.PATHS.INFO)) {
            handleShopPayment();
        } else if (pathMatches(CONFIG.PATHS.CONFIRM)) {
            handleShopPaymentComplete();
        } else if (pathMatches(CONFIG.PATHS.SUCCESS)) {
            handlePaymentSuccess();
        } else if (pathMatches(CONFIG.PATHS.CANCEL)) {
            handlePaymentCancel();
        } else if (pathMatches(CONFIG.PATHS.REFUND)) {
            handlePaymentRefund();
        }
    }

    // --- 최종 실행 ---
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initRouter);
    } else {
        initRouter();
    }

})();
