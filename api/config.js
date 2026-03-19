// api/config.js
const TENANT_CONFIGS = {
    'pg-test.imweb.me': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_PG_TEST || '',
        TID: '1234',
        EMAILS: ['4u@all-in-web.kr']
    },
    'repflix1.co.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_REPFLIX1 || '',
        TID: '1234',
        EMAILS: ['4u@all-in-web.kr']
    },
    // Site 3
    'celeb1004.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE3 || 'pk_0609-125e50-859-c21a1',
        TID: '1234',
        EMAILS: ['4u@all-in-web.kr']
    },
    // Site 4
    'goatrep.co.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE4 || 'pk_122d-d114c1-800-d0dcb',
        TID: '1234',
        EMAILS: ['4u@all-in-web.kr']
    },
    // Site 5
    'gengen.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE5 || 'pk_91b5-fbf2fb-df9-5715e',
        TID: '1234',
        EMAILS: ['4u@all-in-web.kr']
    },
    // Site 6
    'site6.com': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE6 || '',
        TID: '1234',
        EMAILS: ['4u@all-in-web.kr']
    }
};

function getTenantConfig(hostname) {
    if (!hostname) return TENANT_CONFIGS['pg-test.imweb.me']; // fallback
    return TENANT_CONFIGS[hostname] || TENANT_CONFIGS['pg-test.imweb.me'];
}

module.exports = {
    getTenantConfig,
    TENANT_CONFIGS
};
