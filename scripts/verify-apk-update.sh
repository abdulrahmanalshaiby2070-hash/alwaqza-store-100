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

if [ -z "$APK_FILE" ] || [ ! -f "$APK_FILE" ]; then
  echo "::error::Release APK not found for pre-publish verification: '$APK_FILE'"
  exit 1
fi

if [ -z "$EXPECTED_VC" ] || [ -z "$EXPECTED_VN" ]; then
  echo "::error::ANDROID_VERSION_CODE and ANDROID_VERSION_NAME must be set."
  exit 1
fi

if [ -z "$EXPECTED_SHA1" ] || [ "$EXPECTED_SHA1" != "$ORIGINAL_CERT_SHA1" ]; then
  echo "::error::EXPECTED_RELEASE_CERT_SHA1 ('$EXPECTED_SHA1') must match original keystore certificate SHA-1 ('$ORIGINAL_CERT_SHA1')."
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

BADGING="$("$AAPT2" dump badging "$APK_FILE" | head -n 5)"
echo "$BADGING"

APK_PACKAGE="$(echo "$BADGING" | sed -n "s/.*package: name='\([^']*\)'.*/\1/p" | head -n 1)"
APK_VC="$(echo "$BADGING" | sed -n "s/.*versionCode='\([^']*\)'.*/\1/p" | head -n 1)"
APK_VN="$(echo "$BADGING" | sed -n "s/.*versionName='\([^']*\)'.*/\1/p" | head -n 1)"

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
SIGN_OUTPUT="$("$APKSIGNER" verify --verbose --print-certs "$APK_FILE" 2>&1)" || {
  echo "::error::apksigner verification failed!"
  echo "$SIGN_OUTPUT"
  exit 1
}

echo "$SIGN_OUTPUT"

HAS_V2=false
HAS_V3=false
HAS_V31=false
HAS_V4=false

if echo "$SIGN_OUTPUT" | grep -q "Verified using v2 scheme (APK Signature Scheme v2): true"; then
  HAS_V2=true
fi
if echo "$SIGN_OUTPUT" | grep -q "Verified using v3 scheme (APK Signature Scheme v3): true"; then
  HAS_V3=true
fi
if echo "$SIGN_OUTPUT" | grep -q "Verified using v3\.1 scheme (APK Signature Scheme v3\.1): true"; then
  HAS_V31=true
fi
if echo "$SIGN_OUTPUT" | grep -q "Verified using v4 scheme (APK Signature Scheme v4): true"; then
  HAS_V4=true
fi

if [ "$HAS_V2" != "true" ] && [ "$HAS_V3" != "true" ] && [ "$HAS_V31" != "true" ] && [ "$HAS_V4" != "true" ]; then
  echo "::error::APK is not verified with v2 or newer APK Signature Scheme (v2/v3/v3.1/v4)!"
  exit 1
fi

echo "Verified APK signature schemes -> v2: $HAS_V2, v3: $HAS_V3, v3.1: $HAS_V31, v4: $HAS_V4"

extract_cert_digest() {
  local output="$1"
  local algo="$2"
  local expected_len="$3"
  local digest

  digest="$(printf '%s\n' "$output" \
    | grep -iE "Signer.*certificate[[:space:]]+${algo}[[:space:]]+digest:" \
    | head -n 1 \
    | awk '{
        line = $0;
        lower = tolower(line);
        idx = index(lower, "digest:");
        if (idx > 0) {
          val = substr(line, idx + 7);
          sub(/^[ \t]+/, "", val);
          sub(/[^0-9a-fA-F: ].*$/, "", val);
          gsub(/[^0-9a-fA-F]/, "", val);
          print toupper(val);
        }
      }')"

  if ! [[ "$digest" =~ ^[0-9A-F]{${expected_len}}$ ]]; then
    return 1
  fi

  printf '%s' "$digest"
}

APK_CERT_SHA1="$(extract_cert_digest "$SIGN_OUTPUT" "SHA-1" 40 || true)"
APK_CERT_SHA256="$(extract_cert_digest "$SIGN_OUTPUT" "SHA-256" 64 || true)"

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
  PREV_BADGING="$("$AAPT2" dump badging "$PREV_APK_FILE" | head -n 5)"
  PREV_APK_PACKAGE="$(echo "$PREV_BADGING" | sed -n "s/.*package: name='\([^']*\)'.*/\1/p" | head -n 1)"
  PREV_APK_VC="$(echo "$PREV_BADGING" | sed -n "s/.*versionCode='\([^']*\)'.*/\1/p" | head -n 1)"
  PREV_SIGN_OUTPUT="$("$APKSIGNER" verify --print-certs "$PREV_APK_FILE" 2>&1)"
  PREV_CERT_SHA1="$(extract_cert_digest "$PREV_SIGN_OUTPUT" "SHA-1" 40 || true)"
  PREV_CERT_SHA256="$(extract_cert_digest "$PREV_SIGN_OUTPUT" "SHA-256" 64 || true)"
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

# 6. Verify Release AAB if provided
if [ -n "$AAB_FILE" ] && [ -f "$AAB_FILE" ]; then
  echo "--- Verifying Release AAB: $AAB_FILE ---"
  AAB_VERIFY="$(jarsigner -verify -verbose -certs "$AAB_FILE" 2>&1)" || {
    echo "::error::AAB signature verification failed!"
    echo "$AAB_VERIFY"
    exit 1
  }
  if ! echo "$AAB_VERIFY" | grep -qi "jar verified"; then
    echo "::error::AAB jar signature not verified!"
    exit 1
  fi
  echo "AAB signature verified."
fi

if [ -n "${GITHUB_ENV:-}" ]; then
  {
    echo "VERIFIED_APK_CERT_SHA1=${APK_CERT_SHA1}"
    echo "VERIFIED_APK_CERT_SHA256=${APK_CERT_SHA256}"
  } >> "$GITHUB_ENV"
fi

echo "=== ALL PRE-PUBLISH UPDATE CHECKS PASSED ==="
