const axios = require('axios');

// Resend는 이메일 발송 시에만 초기화 (API Key 미설정 시 모듈 로드 실패 방지)
let resend = null;
function getResend() {
    if (!resend && process.env.RESEND_API_KEY) {
        const { Resend } = require('resend');
        resend = new Resend(process.env.RESEND_API_KEY);
    }
    return resend;
}

// 날짜 포맷 함수: 20260202120355 -> 2026-02-02 12:03:55
function formatDate(str) {
    if (!str || str.length < 14) return '-';
    return `${str.slice(0, 4)}-${str.slice(4, 6)}-${str.slice(6, 8)} ${str.slice(8, 10)}:${str.slice(10, 12)}:${str.slice(12, 14)}`;
}

module.exports = async (req, res) => {
    // CORS 설정
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    // 클라이언트에서 전달받은 파라미터
    const { trackId, trxId, userName, userTel, userEmail, hostname } = req.query;

    // trxId 또는 trackId 중 하나는 있어야 함
    const lookupId = trxId || trackId;
    if (!lookupId) {
        return res.status(400).json({
            result: { resultCd: "9999", advanceMsg: "거래번호(trxId) 또는 주문번호(trackId)가 누락되었습니다." }
        });
    }

    const { getTenantConfig } = require('./config');
    const tenantConfig = getTenantConfig(hostname);

    try {
        let PAY_KEY = tenantConfig.PAY_KEY;
        if (!PAY_KEY) {
            console.error(`PAY_KEY is not defined for tenant ${hostname}.`);
            return res.status(500).json({
                result: { resultCd: "9999", advanceMsg: "서버 설정 오류 (API Key 미설정)" }
            });
        }
        PAY_KEY = PAY_KEY.trim().replace(/[\r\n\t]/g, '');

        // 1. Fintree 결제 결과 재조회 (trxId 우선, 없으면 trackId)
        console.log(`[Verify] Looking up with ${trxId ? 'trxId' : 'trackId'}: ${lookupId}`);
        const response = await axios.get(`https://api.ghpayments.kr/api/get/${lookupId}`, {
            headers: { 'Authorization': PAY_KEY, 'Content-Type': 'application/json' }
        });

        const data = response.data;
        console.log(`[Verify] Full API Response for ${lookupId}:`, JSON.stringify(data, null, 2));

        // 2. 결제 성공 시 관리자 이메일 발송
        if (data.result && data.result.resultCd === '0000') {
            try {
                const emailClient = getResend();
                if (!emailClient) {
                    console.warn("[Email] RESEND_API_KEY not set. Skipping email notification.");
                } else {
                    const payInfo = data.pay || {};
                    const cardInfo = payInfo.card || {};
                    const resultInfo = data.result || {};

                    // 결제일시 포맷
                    const paymentDateTime = formatDate(resultInfo.create);

                    // 카드 정보 조합 (BIN 앞 6자리 + 마스킹 + 끝 4자리)
                    const cardNumber = cardInfo.bin && cardInfo.last4
                        ? `${cardInfo.bin}******${cardInfo.last4}`
                        : '정보없음';

                    const resendData = await emailClient.emails.send({
                        from: 'Fintree Pay <no-reply@4u.all-in-web.kr>',
                        to: tenantConfig.EMAILS,
                        subject: `[결제성공] 주문번호: ${trackId}`,
                        html: `
                            <h3>새로운 결제가 완료되었습니다.</h3>
                            <hr>
                            <ul>
                                <li><b>주문번호(trackId):</b> ${trackId}</li>
                                <li><b>결제금액:</b> ${Number(payInfo.amount).toLocaleString()}원</li>
                                <li><b>결제일시:</b> ${paymentDateTime}</li>
                                <li><b>주문자명:</b> ${userName || '미기입'}</li>
                                <li><b>연락처:</b> ${userTel || '미기입'}</li>
                                <li><b>이메일:</b> ${userEmail || '미기입'}</li>
                                <li><b>카드사:</b> ${cardInfo.issuer || '정보없음'} (${cardInfo.cardType || ''})</li>
                                <li><b>카드번호:</b> ${cardNumber}</li>
                            </ul>
                            <p>본 메일은 결제 통합 시스템에서 자동 발송되었습니다.</p>
                        `
                    });
                    console.log(`[Email] Sent successfully:`, resendData);
                }
            } catch (emailError) {
                console.error("[Email] Send Failed:", emailError.message);
            }
        }

        return res.status(200).json(data);

    } catch (error) {
        console.error("[Verify] API Error:", error.message);
        return res.status(500).json({
            result: { resultCd: "9999", advanceMsg: "통신 중 오류가 발생했습니다." }
        });
    }
};
