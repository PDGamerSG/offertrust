import { constants } from 'node:fs';
import { access, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const blank = () => ({ members: {}, offers: {} });

export function createStore({ directory } = {}) {
  const memory = new Map();
  const queue = new Map();

  async function read(workspace) {
    if (!directory) return structuredClone(memory.get(workspace) ?? blank());
    try {
      return JSON.parse(await readFile(join(directory, workspace + '.json'), 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return blank();
      throw error;
    }
  }

  async function save(workspace, state) {
    if (!directory) {
      memory.set(workspace, state);
      return;
    }
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const path = join(directory, workspace + '.json');
    const temp = path + '.' + randomUUID() + '.tmp';
    try {
      await writeFile(temp, JSON.stringify(state), { mode: 0o600 });
      await rename(temp, path);
    } finally {
      await unlink(temp).catch((error) => { if (error.code !== 'ENOENT') throw error; });
    }
  }

  function change(workspace, update) {
    const pending = (queue.get(workspace) ?? Promise.resolve()).then(async () => {
      const state = await read(workspace);
      const result = update(state);
      await save(workspace, state);
      return result;
    });
    const tail = pending.catch(() => {});
    queue.set(workspace, tail);
    return pending.finally(() => { if (queue.get(workspace) === tail) queue.delete(workspace); });
  }

  async function ready() {
    if (!directory) return;
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await access(directory, constants.R_OK | constants.W_OK | constants.X_OK);
  }

  return { read, change, ready };
}

export function createFirestoreStore(database) {
  const collection = database.collection('offertrustWorkspaces');
  const decode = (snapshot) => snapshot.exists ? JSON.parse(snapshot.get('payload')) : blank();

  return {
    async read(workspace) {
      return decode(await collection.doc(workspace).get());
    },
    change(workspace, update) {
      const ref = collection.doc(workspace);
      return database.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        const state = decode(snapshot);
        const result = update(state);
        const data = { payload: JSON.stringify(state) };
        if (workspace !== 'PUBLIC') {
          data.expiresAt = snapshot.get('expiresAt') ?? new Date(Date.now() + 7 * 86_400_000);
        }
        transaction.set(ref, data);
        return result;
      });
    },
  };
}

export function createBlobStore({ get, put, BlobPreconditionFailedError }) {
  const pathFor = (workspace) => 'workspaces/' + workspace + '.json';
  // Compressed responses use weak ETags that Blob's conditional write rejects.
  const options = { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } };

  async function snapshot(workspace) {
    const result = await get(pathFor(workspace), options);
    if (!result) return { state: blank(), etag: null };
    return { state: await new Response(result.stream).json(), etag: result.blob.etag };
  }

  return {
    async read(workspace) {
      return (await snapshot(workspace)).state;
    },
    async change(workspace, update) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const { state, etag } = await snapshot(workspace);
        const result = update(state);
        try {
          await put(pathFor(workspace), JSON.stringify(state), {
            access: 'private', contentType: 'application/json', addRandomSuffix: false,
            ...(workspace !== 'PUBLIC' && { ttlDays: 7 }),
            ...(etag ? { ifMatch: etag } : { allowOverwrite: false }),
          });
          return result;
        } catch (error) {
          const conflict = error instanceof BlobPreconditionFailedError || (!etag && /already exists/i.test(error.message));
          if (!conflict || attempt === 4) throw error;
        }
      }
    },
  };
}
