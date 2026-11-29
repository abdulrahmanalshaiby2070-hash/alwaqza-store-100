#!/usr/bin/env bash
set -euo pipefail

APK_FILE="${1:-}"
AAB_FILE="${2:-}"
PREV_APK_FILE="${3:-}"

EXPECTED_PACKAGE="${ANDROID_PACKAGE_NAME:-com.alwaqzastore.app}"
EXPECTED_VC="${ANDROID_VERSION_CODE:-}"
EXPECTED_VN="${ANDROID_VERSION_NAME:-}"
PREV_VC="${PREV_VERSION_CODE:-0}"
ORIGINAL_CERT_SHA1="7170EF273237293D46F01B743D8A12B1FD7F14DB"
EXPECTED_SHA1="$(echo "${EXPECTED_RELEASE_CERT_SHA1:-$ORIGINAL_CERT_SHA1}" | tr -d ' :' | tr '[:lower:]' '[:upper:]')"
EXPECTED_SHA256="$(echo "${EXPECTED_RELEASE_CERT_SHA256:-}" | tr -d ' :' | tr '[:lower:]' '[:upper:]')"

TMP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

if [ -z "$APK_FILE" ] && [ -z "$AAB_FILE" ]; then
  echo "::error::Neither Release APK nor Release AAB path was provided for verification."
  exit 1
fi

if [ -z "$EXPECTED_SHA1" ] || [ "$EXPECTED_SHA1" != "$ORIGINAL_CERT_SHA1" ]; then
  echo "::error::EXPECTED_RELEASE_CERT_SHA1 ('$EXPECTED_SHA1') must match original keystore certificate SHA-1 ('$ORIGINAL_CERT_SHA1')."
  exit 1
fi

extract_apksigner_digest() {
  local file_path="$1"
  local algo="$2"
  local expected_len="$3"
  local digest

  digest="$(awk -v algo="$algo" -v expected_len="$expected_len" '
    {
      lower_line = tolower($0)
      if (lower_line ~ ("signer.*certificate[[:space:]]+" tolower(algo) "[[:space:]]+digest:")) {
        idx = index(lower_line, "digest:")
        if (idx > 0) {
          val = substr($0, idx + 7)
          sub(/^[ \t]+/, "", val)
          sub(/[^0-9a-fA-F: ].*$/, "", val)
          gsub(/[^0-9a-fA-F]/, "", val)
          val = toupper(val)
          if (length(val) == expected_len) {
            print val
            exit 0
          }
        }
      }
    }
  ' "$file_path")"

  if ! [[ "$digest" =~ ^[0-9A-F]{${expected_len}}$ ]]; then
    return 1
  fi

  printf '%s' "$digest"
}

extract_keytool_digest() {
  local file_path="$1"
  local algo_re="$2"
  local expected_len="$3"
  local digest

  digest="$(awk -v algo_re="$algo_re" -v expected_len="$expected_len" '
    {
      lower_line = tolower($0)
      if (lower_line ~ algo_re) {
        val = $0
        sub(/^[^:]*:[[:space:]]*/, "", val)
        gsub(/[^0-9a-fA-F]/, "", val)
        val = toupper(val)
        if (length(val) == expected_len) {
          print val
          exit 0
        }
      }
    }
  ' "$file_path")"

  if ! [[ "$digest" =~ ^[0-9A-F]{${expected_len}}$ ]]; then
    return 1
  fi

  printf '%s' "$digest"
}

APK_CERT_SHA1=""
APK_CERT_SHA256=""
AAB_CERT_SHA1=""
AAB_CERT_SHA256=""

if [ -n "$APK_FILE" ]; then
  if [ ! -f "$APK_FILE" ]; then
    echo "::error::Release APK not found for pre-publish verification: '$APK_FILE'"
    exit 1
  fi

  if [ -z "$EXPECTED_VC" ] || [ -z "$EXPECTED_VN" ]; then
    echo "::error::ANDROID_VERSION_CODE and ANDROID_VERSION_NAME must be set."
    exit 1
  fi

  ANDROID_SDK_DIR="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
  BUILD_TOOLS_DIR="$(ls -d "${ANDROID_SDK_DIR}/build-tools/"* 2>/dev/null | sort -V | tail -n 1 || true)"

  if [ -z "$BUILD_TOOLS_DIR" ] || [ ! -x "${BUILD_TOOLS_DIR}/aapt2" ] || [ ! -x "${BUILD_TOOLS_DIR}/apksigner" ]; then
    echo "::error::Android SDK build-tools (aapt2 and apksigner) not found under '${ANDROID_SDK_DIR}/build-tools/'."
    exit 1
  fi

  AAPT2="${BUILD_TOOLS_DIR}/aapt2"
  APKSIGNER="${BUILD_TOOLS_DIR}/apksigner"

  echo "=== Pre-Publish APK Update Verification ==="
  echo "APK File: $APK_FILE"
  echo "Using Build Tools: $BUILD_TOOLS_DIR"

  "$AAPT2" dump badging "$APK_FILE" > "${TMP_DIR}/apk_badging.txt"
  BADGING="$(head -n 5 "${TMP_DIR}/apk_badging.txt")"
  echo "$BADGING"

  APK_PACKAGE="$(sed -n "s/.*package: name='\([^']*\)'.*/\1/p" "${TMP_DIR}/apk_badging.txt" | awk 'NR==1{print}')"
  APK_VC="$(sed -n "s/.*versionCode='\([^']*\)'.*/\1/p" "${TMP_DIR}/apk_badging.txt" | awk 'NR==1{print}')"
  APK_VN="$(sed -n "s/.*versionName='\([^']*\)'.*/\1/p" "${TMP_DIR}/apk_badging.txt" | awk 'NR==1{print}')"

  echo "Detected Package:     $APK_PACKAGE"
  echo "Detected versionCode: $APK_VC"
  echo "Detected versionName: $APK_VN"

  # 1. Verify Fixed Package Name
  if [ "$APK_PACKAGE" != "$EXPECTED_PACKAGE" ]; then
    echo "::error::PACKAGE MISMATCH! Expected '$EXPECTED_PACKAGE', got '$APK_PACKAGE'."
    exit 1
  fi

  # 2. Verify Version Code & Monotonic Increase
  if ! [[ "$APK_VC" =~ ^[0-9]+$ ]]; then
    echo "::error::Invalid APK versionCode: '$APK_VC'"
    exit 1
  fi

  if [ "$APK_VC" -ne "$EXPECTED_VC" ]; then
    echo "::error::APK versionCode ($APK_VC) does not match expected ($EXPECTED_VC)."
    exit 1
  fi

  if [ "$APK_VC" -le "$PREV_VC" ]; then
    echo "::error::VERSION DOWNGRADE/DUPLICATE! New versionCode ($APK_VC) must be strictly greater than previous ($PREV_VC)."
    exit 1
  fi

  # 3. Verify Semantic Version Name
  if [ "$APK_VN" != "$EXPECTED_VN" ]; then
    echo "::error::APK versionName ('$APK_VN') does not match expected ('$EXPECTED_VN')."
    exit 1
  fi

  if ! [[ "$APK_VN" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "::error::APK versionName ('$APK_VN') is not valid Semantic Versioning (MAJOR.MINOR.PATCH)."
    exit 1
  fi

  # 4. Verify APK Signature (v2 or newer scheme compatible with target Android versions) and Certificate Fingerprint
  if ! "$APKSIGNER" verify --verbose --print-certs "$APK_FILE" > "${TMP_DIR}/apk_sign.txt" 2>&1; then
    echo "::error::apksigner verification failed!"
    cat "${TMP_DIR}/apk_sign.txt"
    exit 1
  fi

  cat "${TMP_DIR}/apk_sign.txt"

  HAS_V2=false
  HAS_V3=false
  HAS_V31=false
  HAS_V4=false

  if grep -q "Verified using v2 scheme (APK Signature Scheme v2): true" "${TMP_DIR}/apk_sign.txt"; then
    HAS_V2=true
  fi
  if grep -q "Verified using v3 scheme (APK Signature Scheme v3): true" "${TMP_DIR}/apk_sign.txt"; then
    HAS_V3=true
  fi
  if grep -q "Verified using v3\.1 scheme (APK Signature Scheme v3\.1): true" "${TMP_DIR}/apk_sign.txt"; then
    HAS_V31=true
  fi
  if grep -q "Verified using v4 scheme (APK Signature Scheme v4): true" "${TMP_DIR}/apk_sign.txt"; then
    HAS_V4=true
  fi

  if [ "$HAS_V2" != "true" ] && [ "$HAS_V3" != "true" ] && [ "$HAS_V31" != "true" ] && [ "$HAS_V4" != "true" ]; then
    echo "::error::APK is not verified with v2 or newer APK Signature Scheme (v2/v3/v3.1/v4)!"
    exit 1
  fi

  echo "Verified APK signature schemes -> v2: $HAS_V2, v3: $HAS_V3, v3.1: $HAS_V31, v4: $HAS_V4"

  APK_CERT_SHA1="$(extract_apksigner_digest "${TMP_DIR}/apk_sign.txt" "SHA-1" 40 || true)"
  APK_CERT_SHA256="$(extract_apksigner_digest "${TMP_DIR}/apk_sign.txt" "SHA-256" 64 || true)"

  if [ -z "$APK_CERT_SHA1" ] || [ -z "$APK_CERT_SHA256" ]; then
    echo "::error::Could not extract valid signing certificate SHA-1 / SHA-256 digest from apksigner output."
    exit 1
  fi

  echo "APK Signer SHA-1:   $APK_CERT_SHA1"
  echo "APK Signer SHA-256: $APK_CERT_SHA256"

  if [ "$APK_CERT_SHA1" != "$EXPECTED_SHA1" ]; then
    echo "::error::SIGNING KEY MISMATCH (SHA-1)! Expected '$EXPECTED_SHA1', got '$APK_CERT_SHA1'. Installing this APK would fail or conflict with the installed app!"
    exit 1
  fi

  if [ -n "$EXPECTED_SHA256" ] && [ "$APK_CERT_SHA256" != "$EXPECTED_SHA256" ]; then
    echo "::error::SIGNING KEY MISMATCH (SHA-256)! Expected '$EXPECTED_SHA256', got '$APK_CERT_SHA256'."
    exit 1
  fi

  # 5. Direct Comparison Against Previous Released APK (if available)
  if [ -n "$PREV_APK_FILE" ] && [ -f "$PREV_APK_FILE" ]; then
    echo "--- Comparing directly against previous release APK: $PREV_APK_FILE ---"
    "$AAPT2" dump badging "$PREV_APK_FILE" > "${TMP_DIR}/prev_badging.txt"
    PREV_BADGING="$(head -n 5 "${TMP_DIR}/prev_badging.txt")"
    PREV_APK_PACKAGE="$(sed -n "s/.*package: name='\([^']*\)'.*/\1/p" "${TMP_DIR}/prev_badging.txt" | awk 'NR==1{print}')"
    PREV_APK_VC="$(sed -n "s/.*versionCode='\([^']*\)'.*/\1/p" "${TMP_DIR}/prev_badging.txt" | awk 'NR==1{print}')"

    if ! "$APKSIGNER" verify --print-certs "$PREV_APK_FILE" > "${TMP_DIR}/prev_sign.txt" 2>&1; then
      echo "::error::Failed to verify previous release APK signature!"
      cat "${TMP_DIR}/prev_sign.txt"
      exit 1
    fi

    PREV_CERT_SHA1="$(extract_apksigner_digest "${TMP_DIR}/prev_sign.txt" "SHA-1" 40 || true)"
    PREV_CERT_SHA256="$(extract_apksigner_digest "${TMP_DIR}/prev_sign.txt" "SHA-256" 64 || true)"
    if [ -z "$PREV_CERT_SHA1" ] || [ -z "$PREV_CERT_SHA256" ]; then
      echo "::error::Could not extract valid signing certificate SHA-1 / SHA-256 digest from previous APK."
      exit 1
    fi

    echo "Previous APK Package:     $PREV_APK_PACKAGE"
    echo "Previous APK versionCode: $PREV_APK_VC"
    echo "Previous APK SHA-1:       $PREV_CERT_SHA1"
    echo "Previous APK SHA-256:     $PREV_CERT_SHA256"

    if [ "$APK_PACKAGE" != "$PREV_APK_PACKAGE" ]; then
      echo "::error::Package name changed compared to previous APK ($PREV_APK_PACKAGE -> $APK_PACKAGE)!"
      exit 1
    fi
    if [ "$APK_VC" -le "$PREV_APK_VC" ]; then
      echo "::error::versionCode ($APK_VC) is NOT strictly higher than previous APK ($PREV_APK_VC)!"
      exit 1
    fi
    if [ "$APK_CERT_SHA1" != "$PREV_CERT_SHA1" ] || [ "$APK_CERT_SHA256" != "$PREV_CERT_SHA256" ]; then
      echo "::error::Signing certificate changed compared to previous APK! Android will reject in-place update!"
      exit 1
    fi
    echo "Direct comparison PASSED: identical package, identical signature, higher versionCode ($PREV_APK_VC -> $APK_VC)."
  fi
fi

# 6. Verify Release AAB using jarsigner & keytool (never apksigner/aapt2, and no early-closing pipes)
if [ -n "$AAB_FILE" ]; then
  if [ ! -f "$AAB_FILE" ]; then
    echo "::error::Release AAB not found for verification: '$AAB_FILE'"
    exit 1
  fi

  if ! command -v jarsigner >/dev/null 2>&1 || ! command -v keytool >/dev/null 2>&1; then
    echo "::error::JDK tools 'jarsigner' and 'keytool' are required to verify AAB signature and certificate fingerprints."
    exit 1
  fi

  echo "--- Verifying Release AAB: $AAB_FILE ---"
  if ! jarsigner -verify -verbose:summary -certs "$AAB_FILE" > "${TMP_DIR}/aab_verify.txt" 2>&1; then
    echo "::error::AAB jarsigner verification failed!"
    cat "${TMP_DIR}/aab_verify.txt"
    exit 1
  fi

  cat "${TMP_DIR}/aab_verify.txt"

  if grep -qi "jar is unsigned" "${TMP_DIR}/aab_verify.txt"; then
    echo "::error::AAB is unsigned!"
    exit 1
  fi

  if grep -qi "with signer errors" "${TMP_DIR}/aab_verify.txt"; then
    echo "::error::AAB signature contains signer errors!"
    exit 1
  fi

  if ! grep -qiE '^[[:space:]]*jar verified\.' "${TMP_DIR}/aab_verify.txt"; then
    echo "::error::AAB jar signature not verified! Expected 'jar verified.' in jarsigner output."
    exit 1
  fi

  if ! keytool -printcert -jarfile "$AAB_FILE" > "${TMP_DIR}/aab_cert.txt" 2>&1; then
    echo "::error::Failed to extract signing certificate from AAB using keytool!"
    cat "${TMP_DIR}/aab_cert.txt"
    exit 1
  fi

  AAB_CERT_SHA1="$(extract_keytool_digest "${TMP_DIR}/aab_cert.txt" "^[[:space:]]*sha-?1[[:space:]]*:" 40 || true)"
  AAB_CERT_SHA256="$(extract_keytool_digest "${TMP_DIR}/aab_cert.txt" "^[[:space:]]*sha-?256[[:space:]]*:" 64 || true)"

  if [ -z "$AAB_CERT_SHA1" ] || [ -z "$AAB_CERT_SHA256" ]; then
    echo "::error::Could not extract valid SHA-1 / SHA-256 certificate fingerprints from AAB."
    cat "${TMP_DIR}/aab_cert.txt"
    exit 1
  fi

  echo "AAB Signer SHA-1:   $AAB_CERT_SHA1"
  echo "AAB Signer SHA-256: $AAB_CERT_SHA256"

  if [ "$AAB_CERT_SHA1" != "$EXPECTED_SHA1" ]; then
    echo "::error::AAB SIGNING KEY MISMATCH (SHA-1)! Expected '$EXPECTED_SHA1', got '$AAB_CERT_SHA1'."
    exit 1
  fi

  if [ -n "$EXPECTED_SHA256" ] && [ "$AAB_CERT_SHA256" != "$EXPECTED_SHA256" ]; then
    echo "::error::AAB SIGNING KEY MISMATCH (SHA-256)! Expected '$EXPECTED_SHA256', got '$AAB_CERT_SHA256'."
    exit 1
  fi

  if [ -n "$APK_CERT_SHA1" ] && [ "$AAB_CERT_SHA1" != "$APK_CERT_SHA1" ]; then
    echo "::error::AAB SHA-1 ($AAB_CERT_SHA1) does not match APK SHA-1 ($APK_CERT_SHA1)!"
    exit 1
  fi

  if [ -n "$APK_CERT_SHA256" ] && [ "$AAB_CERT_SHA256" != "$APK_CERT_SHA256" ]; then
    echo "::error::AAB SHA-256 ($AAB_CERT_SHA256) does not match APK SHA-256 ($APK_CERT_SHA256)!"
    exit 1
  fi

  echo "AAB signature and SHA-1/SHA-256 certificate fingerprints verified."
fi

FINAL_SHA1="${APK_CERT_SHA1:-$AAB_CERT_SHA1}"
FINAL_SHA256="${APK_CERT_SHA256:-$AAB_CERT_SHA256}"

if [ -n "${GITHUB_ENV:-}" ]; then
  {
    echo "VERIFIED_APK_CERT_SHA1=${FINAL_SHA1}"
    echo "VERIFIED_APK_CERT_SHA256=${FINAL_SHA256}"
  } >> "$GITHUB_ENV"
fi

echo "=== ALL PRE-PUBLISH UPDATE CHECKS PASSED ==="

