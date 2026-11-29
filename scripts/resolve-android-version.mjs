#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const FIXED_PACKAGE_NAME = 'com.alwaqzastore.app';
const SEMVER_REGEX = /^(\d+)\.(\d+)\.(\d+)$/;
const TAG_REGEX = /^android-v(\d+\.\d+\.\d+)-vc(\d+)$/;

function parseSemVer(version) {
  const match = SEMVER_REGEX.exec(String(version).trim());
  if (!match) {
    throw new Error(`Invalid Semantic Version "${version}". Expected MAJOR.MINOR.PATCH (e.g. 1.0.0).`);
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    raw: `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`,
  };
}

function compareSemVer(a, b) {
  const va = parseSemVer(a);
  const vb = parseSemVer(b);
  if (va.major !== vb.major) return va.major - vb.major;
  if (va.minor !== vb.minor) return va.minor - vb.minor;
  return va.patch - vb.patch;
}

function bumpSemVer(version, bumpType = 'patch') {
  const v = parseSemVer(version);
  switch (bumpType) {
    case 'major':
      return `${v.major + 1}.0.0`;
    case 'minor':
      return `${v.major}.${v.minor + 1}.0`;
    case 'patch':
    default:
      return `${v.major}.${v.minor}.${v.patch + 1}`;
  }
}

function normalizeHash(value) {
  return String(value || '')
    .replace(/[^a-fA-F0-9]/g, '')
    .toUpperCase();
}

function verifyProjectIntegrity(rootDir, expectedCertSha1) {
  // 1. Verify capacitor.config.ts
  const capacitorPath = path.join(rootDir, 'capacitor.config.ts');
  const capacitorContent = fs.readFileSync(capacitorPath, 'utf8');
  if (!capacitorContent.includes(`appId: '${FIXED_PACKAGE_NAME}'`) && !capacitorContent.includes(`appId: "${FIXED_PACKAGE_NAME}"`)) {
    throw new Error(`Package name mismatch in capacitor.config.ts. Expected '${FIXED_PACKAGE_NAME}'.`);
  }

  // 2. Verify android/app/build.gradle
  const buildGradlePath = path.join(rootDir, 'android/app/build.gradle');
  const buildGradleContent = fs.readFileSync(buildGradlePath, 'utf8');
  if (!buildGradleContent.includes(FIXED_PACKAGE_NAME)) {
    throw new Error(`Package name '${FIXED_PACKAGE_NAME}' missing in android/app/build.gradle.`);
  }

  // 3. Verify android/app/src/main/res/values/strings.xml
  const stringsXmlPath = path.join(rootDir, 'android/app/src/main/res/values/strings.xml');
  const stringsXmlContent = fs.readFileSync(stringsXmlPath, 'utf8');
  if (!stringsXmlContent.includes(`<string name="package_name">${FIXED_PACKAGE_NAME}</string>`)) {
    throw new Error(`Package name mismatch in android/app/src/main/res/values/strings.xml.`);
  }

  // 4. Verify android/app/google-services.json (DO NOT MODIFY IT — read-only integrity verification)
  const googleServicesPath = path.join(rootDir, 'android/app/google-services.json');
  const googleServices = JSON.parse(fs.readFileSync(googleServicesPath, 'utf8'));
  const clients = Array.isArray(googleServices.client) ? googleServices.client : [];
  const matchingClient = clients.find(
    (c) => c?.client_info?.android_client_info?.package_name === FIXED_PACKAGE_NAME
  );
  if (!matchingClient) {
    throw new Error(`google-services.json does not contain package_name '${FIXED_PACKAGE_NAME}'.`);
  }

  const androidOAuth = (matchingClient.oauth_client || []).find(
    (o) => o?.client_type === 1 && o?.android_info?.package_name === FIXED_PACKAGE_NAME && o?.android_info?.certificate_hash
  );
  if (!androidOAuth) {
    throw new Error(`google-services.json is missing Android OAuth certificate_hash for '${FIXED_PACKAGE_NAME}'.`);
  }

  const googleServicesSha1 = normalizeHash(androidOAuth.android_info.certificate_hash);
  const configSha1 = normalizeHash(expectedCertSha1);
  if (configSha1 && googleServicesSha1 !== configSha1) {
    throw new Error(
      `Certificate SHA-1 mismatch between version.json (${configSha1}) and google-services.json (${googleServicesSha1}).`
    );
  }

  return googleServicesSha1;
}

function getTagsFromGit(rootDir) {
  if (process.env.ANDROID_RELEASE_TAGS !== undefined) {
    return process.env.ANDROID_RELEASE_TAGS.split(/\r?\n/).filter(Boolean);
  }
  try {
    const out = execFileSync('git', ['tag', '-l', 'android-v*-vc*'], {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.split(/\r?\n/).filter(Boolean);
  } catch {
    return [];
  }
}

function main() {
  const rootDir = process.cwd();
  const versionJsonPath = path.join(rootDir, 'version.json');
  if (!fs.existsSync(versionJsonPath)) {
    throw new Error('Missing version.json at repository root.');
  }

  const versionJson = JSON.parse(fs.readFileSync(versionJsonPath, 'utf8'));
  if (versionJson.packageName !== FIXED_PACKAGE_NAME) {
    throw new Error(`version.json packageName must be '${FIXED_PACKAGE_NAME}', found '${versionJson.packageName}'.`);
  }

  const baseVersionCode = Number(versionJson.versionCode);
  if (!Number.isInteger(baseVersionCode) || baseVersionCode < 1) {
    throw new Error(`Invalid versionCode in version.json: ${versionJson.versionCode}`);
  }
  const baseVersionName = parseSemVer(versionJson.versionName).raw;

  const expectedCertSha1 = verifyProjectIntegrity(rootDir, versionJson.expectedCertSha1);

  const rawMinVc = process.env.MIN_ANDROID_VERSION_CODE ? Number(process.env.MIN_ANDROID_VERSION_CODE) : 0;
  if (process.env.MIN_ANDROID_VERSION_CODE && (!Number.isInteger(rawMinVc) || rawMinVc < 0)) {
    throw new Error(`Invalid MIN_ANDROID_VERSION_CODE: ${process.env.MIN_ANDROID_VERSION_CODE}`);
  }

  const tags = getTagsFromGit(rootDir);
  let latestTag = null;
  for (const tag of tags) {
    const m = TAG_REGEX.exec(tag.trim());
    if (!m) continue;
    const tagVersionName = parseSemVer(m[1]).raw;
    const tagVersionCode = Number(m[2]);
    if (!latestTag || tagVersionCode > latestTag.versionCode) {
      latestTag = { tag: tag.trim(), versionName: tagVersionName, versionCode: tagVersionCode };
    }
  }

  const prevVersionCode = Math.max(
    baseVersionCode,
    latestTag ? latestTag.versionCode : 0,
    rawMinVc
  );
  const prevVersionName =
    latestTag && compareSemVer(latestTag.versionName, baseVersionName) >= 0
      ? latestTag.versionName
      : baseVersionName;

  const bumpType = (process.env.VERSION_BUMP || 'patch').trim().toLowerCase();
  if (!['patch', 'minor', 'major'].includes(bumpType)) {
    throw new Error(`Invalid VERSION_BUMP '${bumpType}'. Allowed: patch, minor, major.`);
  }

  const nextVersionCode = prevVersionCode + 1;
  let nextVersionName;
  if (latestTag && compareSemVer(baseVersionName, latestTag.versionName) > 0 && bumpType === 'patch') {
    // Respect explicit manual SemVer bump in version.json above the last released tag
    nextVersionName = baseVersionName;
  } else {
    nextVersionName = bumpSemVer(prevVersionName, bumpType);
  }

  if (nextVersionCode <= prevVersionCode) {
    throw new Error(`Monotonic versionCode violation: next (${nextVersionCode}) <= prev (${prevVersionCode}).`);
  }
  if (compareSemVer(nextVersionName, prevVersionName) <= 0) {
    throw new Error(`SemVer monotonicity violation: next (${nextVersionName}) <= prev (${prevVersionName}).`);
  }

  const result = {
    packageName: FIXED_PACKAGE_NAME,
    expectedCertSha1,
    prevVersionCode,
    prevVersionName,
    nextVersionCode,
    nextVersionName,
    latestTag: latestTag ? latestTag.tag : '',
    releaseTag: `android-v${nextVersionName}-vc${nextVersionCode}`,
    bumpType,
  };

  if (process.env.GITHUB_OUTPUT) {
    const lines = [
      `package_name=${result.packageName}`,
      `expected_cert_sha1=${result.expectedCertSha1}`,
      `prev_version_code=${result.prevVersionCode}`,
      `prev_version_name=${result.prevVersionName}`,
      `next_version_code=${result.nextVersionCode}`,
      `next_version_name=${result.nextVersionName}`,
      `latest_tag=${result.latestTag}`,
      `release_tag=${result.releaseTag}`,
      `bump_type=${result.bumpType}`,
    ];
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join('\n')}\n`);
  }

  if (process.env.GITHUB_ENV) {
    const envLines = [
      `ANDROID_PACKAGE_NAME=${result.packageName}`,
      `EXPECTED_RELEASE_CERT_SHA1=${result.expectedCertSha1}`,
      `PREV_VERSION_CODE=${result.prevVersionCode}`,
      `PREV_VERSION_NAME=${result.prevVersionName}`,
      `ANDROID_VERSION_CODE=${result.nextVersionCode}`,
      `ANDROID_VERSION_NAME=${result.nextVersionName}`,
      `ANDROID_RELEASE_TAG=${result.releaseTag}`,
    ];
    fs.appendFileSync(process.env.GITHUB_ENV, `${envLines.join('\n')}\n`);
  }

  console.log(JSON.stringify(result, null, 2));
}

main();
