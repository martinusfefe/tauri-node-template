import { execSync } from 'child_process';
import fs from 'fs';
import { resolve } from 'path';

const isWindows = process.platform === 'win32';
const isMac = process.platform === 'darwin';
const isLinux = process.platform === 'linux';

const fileName = isWindows
    ? "node-win-no-intl"
    : isMac
        ? "node-macos-no-intl"
        : isLinux
            ? "node-linux-no-intl"
            : null;

if (!fileName) {
    console.error('Unsupported platform, cannot include node sidecar');
    process.exit(1);
}

const ext = isWindows ? '.exe' : '';

const assetsDir = resolve(import.meta.dirname, '../assets');

const dirPath = resolve(assetsDir, './node');

const filePath = resolve(dirPath, fileName + ext);
if (!fs.existsSync(filePath)) {
    console.error(`Node sidecar binary not found at ${filePath}`);
    process.exit(1);
}

const rustInfo = execSync('rustc -vV').toString();
const targetTriple = /host: (\S+)/g.exec(rustInfo)?.[1];
if (!targetTriple) {
  console.error('Failed to determine platform target triple');
}

const tauriBinDir = resolve(import.meta.dirname, '../src-tauri/bin');
if (!fs.existsSync(tauriBinDir)) {
  fs.mkdirSync(tauriBinDir, { recursive: true });
}
const targetPath = resolve(tauriBinDir, `node-${targetTriple}${ext}`);

fs.cpSync(
    filePath,
    targetPath,
);

console.log(`Copied node sidecar to ${targetPath}`);

if (isWindows) {
    console.log('Patching node sidecar executable metadata (Windows only)...');
    const rceditConfigPath = resolve(import.meta.dirname, '../rcedit.node.json');
    const isX64 = /^(x86_64|amd64)$/.test(targetTriple || '');
    const fileName = isX64 ? 'rcedit-x64.exe' : 'rcedit-x86.exe';
    const rceditExePath = resolve(assetsDir, "rcedit", fileName);
    if (!fs.existsSync(rceditExePath)) {
        console.error(`rcedit executable not found at ${rceditExePath}`);
        process.exit(1);
    }
    if (!fs.existsSync(rceditConfigPath)) {
        console.error(`rcedit config not found at ${rceditConfigPath}`);
        process.exit(1);
    }
    const rcEditConfig = JSON.parse(fs.readFileSync(rceditConfigPath, 'utf-8'));
    const versionStrings = rcEditConfig.versionStrings || {};
    const args = [] as string[];
    args.push(`"${targetPath}"`);
    for (const [key, value] of Object.entries(versionStrings)) {
        args.push(`--set-version-string`, `"${key}"`, `"${value}"` as string);
    }
    const command = `"${rceditExePath}" ${args.join(' ')}`;
    try {
        execSync(command, { stdio: 'inherit' });
        console.log('Successfully patched node sidecar executable metadata');
    } catch (e) {
        console.error('Failed to patch node sidecar executable metadata', e);
        process.exit(1);
    }
}

const tauriConfJson = resolve(import.meta.dirname, '../src-tauri/tauri.conf.json');
const tauriConf = JSON.parse(fs.readFileSync(tauriConfJson, 'utf-8'));
if (!tauriConf) {
    console.error(`Failed to read ${tauriConfJson}`);
    process.exit(1);
}

tauriConf.bundle = tauriConf.bundle || {};
tauriConf.bundle.externalBin = tauriConf.bundle.externalBin || [];
tauriConf.bundle.externalBin = tauriConf.bundle.externalBin.filter((bin: string) =>  bin !== "bin/node");
tauriConf.bundle.externalBin.push("bin/node");
fs.writeFileSync(tauriConfJson, JSON.stringify(tauriConf, null, 2));
console.log(`Updated ${tauriConfJson} to include node sidecar`);
