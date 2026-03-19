const axios = require('axios');

module.exports = async (req, res) => {
    // CORS 설정
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({
            result: { resultCd: "9999", advanceMsg: "Method Not Allowed" }
        });
    }

    const { refund } = req.body;

    if (!refund || (!refund.rootTrxId && !refund.rootTrackId)) {
        return res.status(400).json({
            result: { resultCd: "9999", advanceMsg: "필수 취소 정보(원거래 번호 등)가 누락되었습니다." }
        });
    }

    const { getTenantConfig } = require('./config');
    const hostname = refund ? refund.hostname : null;
    const tenantConfig = getTenantConfig(hostname);

    try {
        let PAY_KEY = tenantConfig.PAY_KEY;
        const TMN_ID = tenantConfig.TID || '1234';

        if (!PAY_KEY) {
            console.error(`PAY_KEY is not defined for tenant ${hostname}.`);
            return res.status(500).json({
                result: { resultCd: "9999", advanceMsg: "서버 설정 오류 (API Key 미설정)" }
            });
        }

        // 헤더 에러 방지: 공백 및 개행문자 제거
        PAY_KEY = PAY_KEY.trim().replace(/[\r\n\t]/g, '');

        // tmnId 필드 자동 추가
        if (req.body.refund && !req.body.refund.tmnId) {
            req.body.refund.tmnId = TMN_ID;
        }

        // --- Payload Sanitization ---
        // 금액이 없으면 키 자체를 제거해야 '전체 취소'로 인식될 가능성이 큼
        if (req.body.refund) {
            if (!req.body.refund.amount) delete req.body.refund.amount;
            if (!req.body.refund.rootTrxId) req.body.refund.rootTrxId = ""; // 키 존재 보장
        }

        // Fintree Refund API 호출
        const response = await axios.post(`https://api.ghpayments.kr/api/refund`, req.body, {
            headers: {
                'Authorization': PAY_KEY,
                'Content-Type': 'application/json'
            }
        });

        console.log(`[Refund] Result for ${refund.rootTrackId || refund.rootTrxId}:`, response.data.result);
        return res.status(200).json(response.data);

    } catch (error) {
        const errorRes = error.response;
        const errorData = errorRes ? errorRes.data : null;

        console.error("[Refund] API Error:", errorData || error.message);

        // 상세 디버깅을 위해 에러 객체 전체를 문자열로 노출
        let debugMessage = "";
        if (errorData) {
            debugMessage = JSON.stringify(errorData);
        } else {
            debugMessage = error.message;
        }

        const advanceMsg = (errorData && errorData.result && errorData.result.advanceMsg)
            ? `Fintree 거절: ${errorData.result.advanceMsg}`
            : `통신 오류 (Debug: ${debugMessage})`;

        return res.status(errorRes ? errorRes.status : 500).json({
            result: {
                resultCd: "9999",
                advanceMsg: advanceMsg
            }
        });
    }
};
