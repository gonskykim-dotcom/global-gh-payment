// api/config.js
const TENANT_CONFIGS = {
    'pg-test.imweb.me': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_PG_TEST || '',
        TID: 'TMN025997',
        EMAILS: ['4u@all-in-web.kr']
    },
    'allinweb002.cafe24.com': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_PG_TEST || '',
        TID: 'TMN025997',
        EMAILS: ['4u@all-in-web.kr']
    },
    'repflix1.co.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_REPFLIX1 || '',
        TID: '1234',
        EMAILS: ['']
    },
        // ↓ 이 부분을 새로 추가
    'repflix.uriweb.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_REPFLIX1 || '',
        TID: 'TMN010026',
        EMAILS: ['']
    },
     // ↓ 이 부분을 새로 추가
    'repflix2.co.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_REPFLIX1 || '',
        TID: 'TMN010026',
        EMAILS: ['']
    },
    // Site 3
    'celeb1004.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE3 || 'pk_0609-125e50-859-c21a1',
        TID: '1234',
        EMAILS: ['']
    },
        // Site 3
    'www.celeb1004.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE3 || 'pk_0609-125e50-859-c21a1',
        TID: '1234',
        EMAILS: ['']
    },
    // Site 4
    'goatrep.co.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE4 || 'pk_122d-d114c1-800-d0dcb',
        TID: '1234',
        EMAILS: ['']
    },
    // Site 5
    'gengen.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE5 || 'pk_91b5-fbf2fb-df9-5715e',
        TID: '1234',
        EMAILS: ['']
    },
        // Site 5
    'gengen.co.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE5 || 'pk_91b5-fbf2fb-df9-5715e',
        TID: '1234',
        EMAILS: ['']
    },
    // Site 6
    'cred1.co.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE6 || 'pk_25c5-3f6e5f-e66-3d901',
        TID: 'TMN010160',
        EMAILS: ['']
    },
        // Site 7
    'cred.uriweb.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE6 || 'pk_25c5-3f6e5f-e66-3d901',
        TID: 'TMN010160',
        EMAILS: ['']
    },
    // Site 7
    'gayoon.top': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE7 || 'pk_956b-dfa23e-073-707a8',
        TID: 'TMN009865',
        EMAILS: ['']
    },
        // Site 7
    'gayoon.shop': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE7 || 'pk_956b-dfa23e-073-707a8',
        TID: 'TMN009865',
        EMAILS: ['']
    },
        // Site 7
    'gayoonshop.uriweb.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE7 || 'pk_956b-dfa23e-073-707a8',
        TID: 'TMN009865',
        EMAILS: ['']
    },
            // Site 7
    'www.mare2.com': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE8 || 'pk_1bcf-2e2423-de7-12ea2',
        TID: 'TMN009879',
        EMAILS: ['']
    },
    'mare2.com': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE8 || 'pk_1bcf-2e2423-de7-12ea2',
        TID: 'TMN009879',
        EMAILS: ['']
    },
                // Site 7
    'julianne1.com': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE8 || 'pk_acdf-acdff5-acd-acdff',
        TID: 'TMN025926',
        EMAILS: ['']
    },
                   // Site 7
    'de-reina.co.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE8 || 'pk_acdf-acdff5-acd-acdff',
        TID: 'TMN025926',
        EMAILS: ['']
    },
    'luxcrew.co.kr': {
        PAY_KEY: process.env.FINTREE_PAY_KEY_SITE8 || 'pk_ba4b-416eb8-712-e891b',
        TID: 'TMN025997',
        EMAILS: ['']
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
