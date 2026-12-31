#!/usr/bin/env bash
# Cài đặt một lần trên Google Cloud cho web Mộc Quả (Cloud Run, asia-southeast1).
# Chạy lại nhiều lần vẫn an toàn (idempotent). Không deploy web, không đụng tên miền.
#
# Trước khi chạy:
#   export PATH=/workspace/tools/google-cloud-sdk/bin:$PATH
#   gcloud auth login            # đăng nhập tài khoản Google của chủ shop
#   PROJECT_ID=mocqua-web BILLING_ACCOUNT=XXXXXX-XXXXXX-XXXXXX bash scripts/gcp-setup.sh
#
# Tuỳ chọn: REGION (mặc định asia-southeast1), SERVICE (mocqua), AR_REPO (mocqua),
#           GITHUB_REPO (PROT1407/mocqua-demo), BUDGET_AMOUNT (1USD), SKIP_BUDGET=1

set -euo pipefail

PROJECT_ID="${PROJECT_ID:-}"
BILLING_ACCOUNT="${BILLING_ACCOUNT:-}"
REGION="${REGION:-asia-southeast1}"
SERVICE="${SERVICE:-mocqua}"
AR_REPO="${AR_REPO:-mocqua}"
GITHUB_REPO="${GITHUB_REPO:-PROT1407/mocqua-demo}"
BUDGET_AMOUNT="${BUDGET_AMOUNT:-1USD}"
SA_NAME="mocqua-deploy"
POOL="github-pool"
PROVIDER="github-provider"

if [ -z "$PROJECT_ID" ]; then
  echo "Thiếu PROJECT_ID. Ví dụ: PROJECT_ID=mocqua-web bash scripts/gcp-setup.sh" >&2
  exit 1
fi
command -v gcloud >/dev/null || { echo "Chưa có gcloud trong PATH." >&2; exit 1; }
gcloud auth list --filter=status:ACTIVE --format='value(account)' | grep -q . || {
  echo "Chưa đăng nhập gcloud. Chạy: gcloud auth login" >&2; exit 1; }

echo "==> Project $PROJECT_ID"
if ! gcloud projects describe "$PROJECT_ID" >/dev/null 2>&1; then
  echo "    Chưa có project, đang tạo..."
  gcloud projects create "$PROJECT_ID" --name="Moc Qua web"
fi
gcloud config set project "$PROJECT_ID" >/dev/null

if [ -z "$BILLING_ACCOUNT" ]; then
  BILLING_ACCOUNT="$(gcloud billing projects describe "$PROJECT_ID" --format='value(billingAccountName)' 2>/dev/null | sed 's#billingAccounts/##')"
fi
if [ -n "$BILLING_ACCOUNT" ]; then
  CURRENT="$(gcloud billing projects describe "$PROJECT_ID" --format='value(billingAccountName)' 2>/dev/null | sed 's#billingAccounts/##')"
  if [ "$CURRENT" != "$BILLING_ACCOUNT" ]; then
    echo "==> Gắn billing $BILLING_ACCOUNT vào project"
    gcloud billing projects link "$PROJECT_ID" --billing-account="$BILLING_ACCOUNT"
  fi
else
  echo "!! Project chưa gắn billing và không có BILLING_ACCOUNT. Cloud Run cần billing (vẫn trong hạn mức miễn phí)." >&2
fi

echo "==> Bật API"
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  iamcredentials.googleapis.com \
  iam.googleapis.com \
  sts.googleapis.com \
  cloudbilling.googleapis.com \
  billingbudgets.googleapis.com \
  --project "$PROJECT_ID"

echo "==> Artifact Registry $AR_REPO ($REGION)"
POLICY_FILE="$(mktemp)"
cat > "$POLICY_FILE" <<'JSON'
[
  {
    "name": "keep-2-newest",
    "action": { "type": "Keep" },
    "mostRecentVersions": { "keepCount": 2 }
  },
  {
    "name": "delete-older",
    "action": { "type": "Delete" },
    "condition": { "tagState": "any" }
  }
]
JSON
if ! gcloud artifacts repositories describe "$AR_REPO" --location "$REGION" --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud artifacts repositories create "$AR_REPO" \
    --repository-format=docker --location "$REGION" --project "$PROJECT_ID" \
    --description="Anh Docker web Moc Qua"
fi
gcloud artifacts repositories set-cleanup-policies "$AR_REPO" \
  --location "$REGION" --project "$PROJECT_ID" \
  --policy="$POLICY_FILE" --no-dry-run
rm -f "$POLICY_FILE"

echo "==> Service account deploy"
SA_EMAIL="$SA_NAME@$PROJECT_ID.iam.gserviceaccount.com"
if ! gcloud iam service-accounts describe "$SA_EMAIL" --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$SA_NAME" --project "$PROJECT_ID" \
    --display-name="GitHub Actions deploy Moc Qua Cloud Run"
fi
for ROLE in roles/run.admin roles/artifactregistry.writer; do
  gcloud projects add-iam-policy-binding "$PROJECT_ID" \
    --member="serviceAccount:$SA_EMAIL" --role="$ROLE" --condition=None >/dev/null
done

# Cloud Run chạy bằng service account mặc định của Compute; người deploy cần quyền "act as" tài khoản đó.
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
RUNTIME_SA="$PROJECT_NUMBER-compute@developer.gserviceaccount.com"
for i in 1 2 3 4 5 6; do
  if gcloud iam service-accounts describe "$RUNTIME_SA" --project "$PROJECT_ID" >/dev/null 2>&1; then break; fi
  echo "    Chờ service account mặc định được tạo..."; sleep 10
done
if gcloud iam service-accounts describe "$RUNTIME_SA" --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud iam service-accounts add-iam-policy-binding "$RUNTIME_SA" --project "$PROJECT_ID" \
    --member="serviceAccount:$SA_EMAIL" --role="roles/iam.serviceAccountUser" >/dev/null
else
  echo "!! Chưa thấy $RUNTIME_SA. Bật Compute Engine API rồi chạy lại script nếu deploy báo lỗi quyền." >&2
fi

echo "==> Workload Identity Federation (chỉ repo $GITHUB_REPO)"
if ! gcloud iam workload-identity-pools describe "$POOL" --location=global --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools create "$POOL" --location=global --project "$PROJECT_ID" \
    --display-name="GitHub Actions"
fi
if ! gcloud iam workload-identity-pools providers describe "$PROVIDER" \
    --location=global --workload-identity-pool="$POOL" --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" \
    --location=global --workload-identity-pool="$POOL" --project "$PROJECT_ID" \
    --display-name="GitHub" \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition="assertion.repository == '$GITHUB_REPO'"
else
  gcloud iam workload-identity-pools providers update-oidc "$PROVIDER" \
    --location=global --workload-identity-pool="$POOL" --project "$PROJECT_ID" \
    --attribute-condition="assertion.repository == '$GITHUB_REPO'" >/dev/null
fi
gcloud iam service-accounts add-iam-policy-binding "$SA_EMAIL" --project "$PROJECT_ID" \
  --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/$POOL/attribute.repository/$GITHUB_REPO" >/dev/null

if [ "${SKIP_BUDGET:-0}" != "1" ] && [ -n "$BILLING_ACCOUNT" ]; then
  echo "==> Cảnh báo ngân sách $BUDGET_AMOUNT"
  BUDGET_NAME="Moc Qua Cloud Run 1 USD"
  EXISTING="$(gcloud billing budgets list --billing-account="$BILLING_ACCOUNT" \
    --filter="displayName=\"$BUDGET_NAME\"" --format='value(name)' 2>/dev/null | head -n1 || true)"
  if [ -z "$EXISTING" ]; then
    gcloud billing budgets create --billing-account="$BILLING_ACCOUNT" \
      --display-name="$BUDGET_NAME" \
      --budget-amount="$BUDGET_AMOUNT" \
      --filter-projects="projects/$PROJECT_ID" \
      --threshold-rule=percent=0.5 \
      --threshold-rule=percent=0.9 \
      --threshold-rule=percent=1.0 \
      || echo "!! Không tạo được ngân sách tự động. Tạo tay trong Billing > Budgets & alerts (1 USD, 50/90/100%)." >&2
  else
    echo "    Đã có ngân sách, bỏ qua."
  fi
  echo "    Lưu ý: cảnh báo ngân sách chỉ gửi email, KHÔNG tự chặn chi tiêu."
fi

PROVIDER_RESOURCE="projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/$POOL/providers/$PROVIDER"
cat <<EOF

================ GitHub secrets cần thêm (repo $GITHUB_REPO > Settings > Secrets and variables > Actions) ================
Secrets:
  GCP_PROJECT_ID        = $PROJECT_ID
  GCP_WIF_PROVIDER      = $PROVIDER_RESOURCE
  GCP_DEPLOY_SA         = $SA_EMAIL

  MOCQUA_ADMIN_PASSWORD            = (giống ADMIN_PASSWORD trên Render)
  MOCQUA_CATALOG_GITHUB_TOKEN      = (giống CATALOG_GITHUB_TOKEN trên Render)
  MOCQUA_TELEGRAM_BOT_TOKEN        = (giống TELEGRAM_BOT_TOKEN trên Render)
  MOCQUA_TELEGRAM_CHAT_ID          = (giống TELEGRAM_CHAT_ID trên Render)
  MOCQUA_GOOGLE_SHEETS_WEBHOOK_URL = (giống GOOGLE_SHEETS_WEBHOOK_URL trên Render)
  MOCQUA_GOOGLE_SHEETS_SECRET      = (giống GOOGLE_SHEETS_SECRET trên Render)
  MOCQUA_ADMIN_SECRET              = (tuỳ chọn, giống ADMIN_SECRET nếu có)

Variables (không bí mật, tuỳ chọn):
  MOCQUA_SITE_URL = https://mocqua.com
  MOCQUA_BANK_BIN, MOCQUA_BANK_NAME, MOCQUA_ACCOUNT_NO, MOCQUA_ACCOUNT_NAME (chỉ khi muốn khác mặc định trong code)
=====================================================================================================================
EOF
