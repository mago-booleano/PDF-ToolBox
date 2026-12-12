/* Gera .well-known/assetlinks.json a partir dos fingerprints reais registrados
 * em android/twa-manifest.json.
 *
 * Uso:
 *   node scripts/generate_assetlinks.mjs
 *   node scripts/generate_assetlinks.mjs --fingerprint "AA:BB:..." --package io.github.magobooleano.pdftoolbox
 *
 * O fingerprint SHA-256 pode ser obtido com:
 *   keytool -list -v -keystore android/android-keystore -alias pdftoolbox
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);

function readArg(name) {
  const index = args.indexOf(name);
  return index !== -1 ? args[index + 1] : undefined;
}

function normalizeFingerprint(value) {
  const cleaned = String(value || '').trim().toUpperCase();
  if (!/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(cleaned)) {
    throw new Error('Fingerprint SHA-256 inválido: ' + value);
  }
  return cleaned;
}

const manifestPath = resolve(root, 'android/twa-manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const packageName = readArg('--package') || manifest.packageId;
const explicitFingerprint = readArg('--fingerprint');
const fingerprints = explicitFingerprint
  ? [normalizeFingerprint(explicitFingerprint)]
  : (manifest.fingerprints || []).map((item) => normalizeFingerprint(item.value));

if (!packageName) throw new Error('packageId ausente em android/twa-manifest.json.');
if (!fingerprints.length) throw new Error('Nenhum fingerprint encontrado.');

const target = resolve(root, '.well-known/assetlinks.json');
await mkdir(dirname(target), { recursive: true });
await writeFile(
  target,
  JSON.stringify([
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: packageName,
        sha256_cert_fingerprints: fingerprints
      }
    }
  ], null, 2) + '\n',
  'utf8'
);

console.log('assetlinks.json gerado em', target);
console.log('Pacote:', packageName);
console.log('Fingerprints:', fingerprints.join(', '));
