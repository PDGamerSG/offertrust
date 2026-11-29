import { createHash, createPrivateKey, createPublicKey, sign as signBytes } from 'node:crypto';
import { sign } from './domain.js';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

export function createReceiptSigner(secret) {
  const seed = Buffer.from(sign(secret, 'receipt-signing-seed-v1', 'Ed25519'), 'base64url');
  // RFC 8410 PKCS#8 envelope for a 32-byte Ed25519 seed.
  const prefix = Buffer.from('302e020100300506032b657004220420', 'hex');
  const privateKey = createPrivateKey({ key: Buffer.concat([prefix, seed]), format: 'der', type: 'pkcs8' });
  const { crv, kty, x } = createPublicKey(privateKey).export({ format: 'jwk' });
  const kid = createHash('sha256').update(JSON.stringify({ crv, kty, x })).digest('base64url');
  const jwks = { keys: [{ kty, crv, x, kid, use: 'sig', alg: 'EdDSA' }] };
  const header = encode({ alg: 'EdDSA', typ: 'offertrust-receipt+jws', kid });

  function proof(receipt, checkedAt) {
    const body = encode({ version: 1, checkedAt: checkedAt.toISOString(), receipt });
    const input = header + '.' + body;
    return input + '.' + signBytes(null, Buffer.from(input), privateKey).toString('base64url');
  }

  return { jwks, proof };
}
