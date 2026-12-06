// Gera um par de chaves VAPID (P-256) para o Web Push, sem dependências. Uso: node scripts/generate-vapid-keys.mjs
// Imprime as duas chaves no terminal: NÃO as salve no repositório (ver README › Notificações › Produção).
import { generateKeyPairSync } from 'node:crypto';

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const jwkPub = publicKey.export({ format: 'jwk' });
const jwkPriv = privateKey.export({ format: 'jwk' });
const b64url = (b64) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const raw = Buffer.concat([Buffer.from([4]), Buffer.from(jwkPub.x, 'base64url'), Buffer.from(jwkPub.y, 'base64url')]);

process.stdout.write(`VAPID_PUBLIC_KEY=${b64url(raw.toString('base64'))}
VAPID_PRIVATE_KEY=${b64url(jwkPriv.d)}
`);
