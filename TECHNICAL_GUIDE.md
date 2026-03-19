# Fintree Pay 글로벌 연동 시스템 개발 문서 (Vercel - Fiore)

본 문서는 피오레(Fiore) 아임웹 사이트에 Fintree Pay 결제 시스템을 통합하기 위한 Vercel 기반 백엔드 및 글로벌 스크립트 시스템의 기술 사양입니다.

## 1. 시스템 구조
본 시스템은 보안 강화를 위해 클라이언트-사이드 로직과 서버-사이드 검증 로직을 분리하여 구성되었습니다.

```mermaid
graph TD
    A[아임웹 쇼핑몰] -- "global.js 로드" --> B[Vercel Static Hosting]
    A -- "결제 성공 후 검증 요청" --> C[Vercel API /verify]
    C -- "API Key 인증" --> D[Fintree 서버]
    C -- "결제 성공 시 알림" --> E[관리자 이메일 (Resend)]
    F[환불 페이지] -- "환불 요청" --> G[Vercel API /refund]
    G -- "API Key 인증" --> D
```

---

## 2. 주요 구성 요소

### ① 글로벌 스크립트 (`/public/global.js`)
모든 아임웹 사이트의 푸터(Footer) 또는 공통 코드에 삽입되어 결제 프로세스를 제어합니다.
- **결제 유도**: 무통장입금 필드셋에 "신용카드" 옵션을 동적으로 주입.
- **라우팅**: URL 경로에 따라 결제 시작, 본인 확인, 결과 표시 로직을 자동 분기 실행.
- **강건한 데이터 추출 (Robust Extraction)**: HTML 클래스명이 바뀌어도 화면의 텍스트 라벨("총 주문금액", "주문자 정보" 등)을 추적하여 결제 정보를 안전하게 수집합니다.

### ② 백엔드 API (Serverless Functions)
- **`/api/verify`**: 결제 완료 후 Fintree API로 결제 결과를 재조회합니다. **조회 성공 시 관리자(4u@all-in-web.kr)에게 이메일 알림을 발송합니다.**
- **`/api/refund`**: 거래번호(`trxId`) 또는 주문번호(`trackId`)를 기반으로 승인 취소(환불)를 처리하는 프록시 API입니다.

---

## 3. ⚠️ 멀티 테넌트 및 API Key 관리 (중요)

본 시스템은 여러 상점(Tenant)을 동시에 지원합니다. 각 상점별로 **Public Key**와 **Terminal ID(TID)**가 설정 파일에 정확히 입력되어야 합니다.

| 위치 | 파일 | 역할 |
|------|------|------|
| 클라이언트 SDK | `public/global.js` | 결제창 호출 시 사용 (`TENANTS` 객체) |
| 서버 API (환불/조회) | `api/config.js` | Fintree 서버와의 인증에 사용 (`TENANT_CONFIGS` 객체) |

> ⚠️ **주의**: `public/global.js`와 `api/config.js`의 키 설정은 반드시 **서로 일치**해야 합니다. 불일치 시 결제는 성공해도 환불이 실패하게 됩니다.

---

## 4. 설정 및 배포 (Configuration)

### 현재 등록된 테넌트
- **`pg-test.imweb.me`**: 테스트용 상점 (`pk_0609...`)
- **`repflix1.co.kr`**: 실서비스 상점 (`pk_b415...`)

### 도메인 기반 자동 인식
스크립트는 `window.location.hostname`을 감지하여 자동으로 해당 상점의 설정을 불러옵니다. 만약 목록에 없는 도메인(예: Vercel 주소)으로 접속할 경우, **`pg-test.imweb.me`가 기본값(Fallback)으로 선택**됩니다.

---

## 5. 환불 및 취소 (Refund Flow)

환불은 보안상 **접속한 도메인의 API Key**를 기반으로 처리됩니다.

- **방법 1 (권장)**: 각 상점의 도메인으로 직접 접속하여 취소 페이지를 이용합니다.
  - 예: `https://repflix1.co.kr/payment-refund.html`
- **방법 2 (테스트용)**: Vercel 기본 도메인 접속 시에는 항상 `pg-test.imweb.me` 가맹점의 거래만 취소 가능합니다.
  - 예: `https://global-gh-payment.vercel.app/payment-refund.html`

> ⚠️ **중요**: `repflix1` 거래를 `global-gh-payment.vercel.app` 주소에서 취소하려고 하면 **"원거래없음"** 에러가 발생합니다. 이는 Vercel 주소에서는 테스트용 키를 사용하기 때문에 발생하는 정상적인 보안 동작입니다.

---
**최종 업데이트**: 2026-03-07
**작성자**: Antigravity AI
