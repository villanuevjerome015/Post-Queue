// Small JSON store: private Vercel Blob when deployed, files in .data/ on localhost.
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

export class Conflict extends Error {}
// Test deployments start empty and keep their own files, away from the real budget.
const key = (name) => (process.env.VERCEL_ENV === 'production' ? name : `preview/${process.env.VERCEL_GIT_COMMIT_SHA}/${name}`);
let queue = Promise.resolve();
const DIR = () => process.env.DATA_DIR || '.data';
const hash = (s) => createHash('sha1').update(s).digest('hex');

export async function read(name) {
  if (process.env.VERCEL) {
    const r = await get(key(name), { access: 'private', useCache: false });
    if (!r) return { value: null, etag: null };
    // Compressed downloads mark the tag as weak (W/"..."), which saving would reject.
    return { value: JSON.parse(await new Response(r.stream).text()), etag: r.blob.etag.replace(/^W\//, '') };
  }
  try {
    const text = await readFile(path.join(DIR(), name), 'utf8');
    return { value: JSON.parse(text), etag: hash(text) };
  } catch (e) {
    if (e.code === 'ENOENT') return { value: null, etag: null };
    throw e;
  }
}

// Writes only if nobody else changed the file since `etag` was read (null = must not exist).
export async function write(name, value, etag) {
  const text = JSON.stringify(value);
  if (process.env.VERCEL) {
    try {
      await put(key(name), text, {
        access: 'private', contentType: 'application/json', addRandomSuffix: false,
        ...(etag ? { ifMatch: etag } : { allowOverwrite: false }),
      });
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || /already exists/i.test(e.message)) throw new Conflict();
      throw e;
    }
    return;
  }
  // One write at a time, so the check and the save can't be split by another request.
  const job = queue.then(async () => {
    if ((await read(name)).etag !== etag) throw new Conflict();
    await mkdir(DIR(), { recursive: true });
    const file = path.join(DIR(), name);
    await writeFile(`${file}.tmp`, text);
    await rename(`${file}.tmp`, file); // readers never see a half-written file
  });
  queue = job.catch(() => {});
  return job;
}

export async function update(name, fn) {
  for (let i = 0; i < 5; i++) {
    const { value, etag } = await read(name);
    const next = fn(value);
    if (value && JSON.stringify(next) === JSON.stringify(value)) return value; // nothing new, save a write
    try {
      await write(name, next, etag);
      return next;
    } catch (e) {
      if (!(e instanceof Conflict)) throw e;
    }
  }
  throw new Error('Storage busy');
}
