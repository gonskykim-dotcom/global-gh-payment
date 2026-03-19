module.exports = async (req, res) => {
    // CORS: Allow all origins to hit this endpoint initially (we will block based on logic)
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') return res.status(200).end();

    // 1. 환경변수에서 허용 도메인 로드
    const allowedEnv = process.env.ALLOWED_DOMAINS || '';
    const allowedDomains = allowedEnv.split(',').map(d => d.trim().toLowerCase()).filter(d => d.length > 0);

    // 2. 요청 Origin 확인 및 호스트 추출
    const origin = req.headers.origin || req.headers.referer || '';
    let requestHost = "";
    try {
        if (origin) {
            const url = new URL(origin);
            requestHost = url.hostname.toLowerCase();
        }
    } catch (e) {
        return res.status(400).json({ allowed: false, message: "Invalid Origin" });
    }

    // 3. 검증 로직 (일치 또는 서브도메인)
    const isAllowed = allowedDomains.some(domain => {
        return requestHost === domain || requestHost.endsWith('.' + domain);
    });

    if (allowedDomains.length > 0 && !isAllowed) {
        return res.status(403).json({ allowed: false, host: requestHost });
    }

    // 4. 통과
    return res.status(200).json({ allowed: true });
};
