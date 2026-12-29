const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const ROOT = 'I:/LIVEXA-APK14-CompleteCloudAssets';
const REPORT = 'I:/LIVEXA-APK14-BULK02-Report.json';
const BUCKET = 'gift-assets';

const client = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const sha = data =>
  crypto.createHash('sha256').update(data).digest('hex').toUpperCase();

const mime = {
  '.mp4': 'video/mp4',
  '.m4a': 'audio/mp4',
  '.gif': 'image/gif',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8')
      .replace(/^\uFEFF/, '')
  );

  const entries = Array.isArray(manifest)
    ? manifest
    : manifest.files || manifest.assets;

  if (!Array.isArray(entries) || entries.length !== 277) {
    throw new Error('Manifest format or asset count mismatch');
  }

  const jobs = [];
  const seen = new Set();

  // Validate complete local package before uploading.
  for (const item of entries) {
    const relative = String(item.path || '').replace(/\\/g, '/');
    const local = path.resolve(ROOT, relative);

    if (!relative || !local.startsWith(path.resolve(ROOT) + path.sep)) {
      throw new Error('Invalid manifest path');
    }

    const data = fs.readFileSync(local);
    const hash = sha(data);
    const type = mime[path.extname(local).toLowerCase()];

    if (hash !== String(item.sha256).toUpperCase()) {
      throw new Error('Local SHA256 mismatch: ' + relative);
    }

    if (data.length !== Number(item.bytes) ||
        data.length > 50000000 ||
        !type) {
      throw new Error('Invalid asset: ' + relative);
    }

    const remote = 'bulk-v1/' + relative;

    if (seen.has(remote)) {
      throw new Error('Duplicate storage path: ' + remote);
    }

    seen.add(remote);
    jobs.push({ relative, local, remote, hash, type, bytes: data.length });
  }

  console.log('PASSED: All 277 local assets verified');

  const results = [];
  let cursor = 0;

  function saveReport() {
    fs.writeFileSync(REPORT, JSON.stringify({
      total: jobs.length,
      verified: results.filter(r => r.status === 'VERIFIED').length,
      failed: results.filter(r => r.status === 'FAILED').length,
      results
    }, null, 2));
  }

  async function verify(job) {
    const { data, error } = await client.storage
      .from(BUCKET).download(job.remote);

    if (error || !data) return false;

    const buffer = Buffer.from(await data.arrayBuffer());

    return buffer.length === job.bytes && sha(buffer) === job.hash;
  }

  async function worker() {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      let success = false;
      let lastError = '';

      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          if (!(await verify(job))) {
            const { error } = await client.storage
              .from(BUCKET)
              .upload(job.remote, fs.readFileSync(job.local), {
                contentType: job.type,
                cacheControl: '3600',
                upsert: false
              });

            if (error && !(await verify(job))) {
              throw new Error(error.message);
            }

            if (!(await verify(job))) {
              throw new Error('Cloud integrity verification failed');
            }
          }

          success = true;
          break;
        } catch (error) {
          lastError = error.message;
          await sleep(attempt * 1500);
        }
      }

      results.push({
        path: job.relative,
        storagePath: job.remote,
        bytes: job.bytes,
        sha256: job.hash,
        status: success ? 'VERIFIED' : 'FAILED',
        ...(success ? {} : { error: lastError })
      });

      console.log(
        `[${results.length}/${jobs.length}]`,
        success ? 'VERIFIED' : 'FAILED',
        job.relative
      );

      saveReport();
    }
  }

  await Promise.all([worker(), worker(), worker()]);

  const failed = results.filter(r => r.status === 'FAILED');

  console.log('VERIFIED:', results.length - failed.length);
  console.log('FAILED:', failed.length);
  console.log('REPORT:', REPORT);

  if (failed.length) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});