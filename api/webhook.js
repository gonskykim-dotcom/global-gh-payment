module.exports = async (req, res) => {
    // CORS 설정
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    try {
        console.log("[Webhook] Received webhook from Fintree...");

        // Fintree Webhook 데이터는 Body로 들어옵니다.
        const webhookData = req.body;
        console.log("[Webhook] Payload:", JSON.stringify(webhookData, null, 2));

        // 1. 여기서 필수 파라미터 체크 (예: resultCd, trackId 등)
        if (!webhookData || !webhookData.result) {
            console.error("[Webhook] Invalid payload format.");
            return res.status(400).send("Bad Request");
        }

        const resultCd = webhookData.result.resultCd;
        const trackId = webhookData.pay ? webhookData.pay.trackId : 'UNKNOWN';

        if (resultCd === '0000') {
            console.log(`[Webhook] Payment Success for trackId: ${trackId}`);
            // 필요한 경우:
            // - DB 업데이트 로직 (결제 완료 처리)
            // - 판매자 가맹점(payway.kr 등)으로의 전송 확인 (이 부분은 보통 PG사에서 전산에 자동 반영합니다. 
            //   만약 누락된다면, 이 웹훅 수신이 필수 조건일 확률이 높습니다.)
        } else {
            console.log(`[Webhook] Payment Failure/Cancel for trackId: ${trackId}. Code: ${resultCd}`);
        }

        // 2. Fintree 서버에 정상수신을 알리기 위해 200 OK 무조건 응답
        // (webhook 가이드에 기재된 특정 응답 포맷이 있다면 맞춰야 함. 보통은 HTTP 200이면 충분)
        return res.status(200).send("OK");

    } catch (error) {
        console.error("[Webhook] Error processing webhook:", error);
        return res.status(500).send("Internal Server Error");
    }
};
