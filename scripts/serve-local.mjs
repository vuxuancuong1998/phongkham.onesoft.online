import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));

const require = createRequire(import.meta.url);

function viteBlockedByWindows() {
    if (process.platform !== 'win32' || process.arch !== 'x64') {
        return false;
    }

    try {
        require('@voidzero-dev/vite-plus-win32-x64-msvc/vite-plus.win32-x64-msvc.node');
        return false;
    } catch (error) {
        return (
            error.code === 'ERR_DLOPEN_FAILED' &&
            error.message.includes(
                'An Application Control policy has blocked this file',
            )
        );
    }
}

function runArtisan(args) {
    const web = spawnSync('php', ['artisan', ...args], { stdio: 'inherit' });
    if (web.error) {
        throw web.error;
    }
    process.exitCode = web.status ?? 1;
}

function viteIsRunning(url) {
    return new Promise((resolve) => {
        const socket = connect(
            Number(url.port),
            url.hostname.replace(/^\[|\]$/g, ''),
        );
        const finish = (running) => {
            socket.destroy();
            resolve(running);
        };
        socket.once('connect', () => finish(true));
        socket.once('error', () => finish(false));
        socket.setTimeout(1000, () => finish(false));
    });
}

async function main() {
    if (process.argv.includes('--auto')) {
        if (!viteBlockedByWindows()) {
            runArtisan(['dev']);
            return;
        }
        console.log(
            'Windows blocked Vite Plus. Starting Laravel at http://localhost:8000/ with prebuilt assets.',
        );
    }

    if (!existsSync('public/build/manifest.json')) {
        throw new Error(
            'Required local file is missing: public/build/manifest.json',
        );
    }

    if (existsSync('public/hot')) {
        const hotUrl = new URL(readFileSync('public/hot', 'utf8').trim());
        if (await viteIsRunning(hotUrl)) {
            throw new Error(
                'Stop the running Vite server before using prebuilt assets.',
            );
        }
        renameSync(
            'public/hot',
            `storage/framework/vite-hot-${randomUUID()}.txt`,
        );
    }

    const host = process.platform === 'win32' ? '[::1]' : '127.0.0.1';
    runArtisan(['serve', `--host=${host}`, '--port=8000', '--tries=1']);
}

try {
    await main();
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
