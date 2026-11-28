import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import type { SourcePolicy } from '../contracts';

export class DestinationError extends Error {
  readonly code = 'INVALID_DESTINATION';
}
export type Resolver = (hostname: string) => Promise<string[]>;
const defaultResolver: Resolver = async (hostname) =>
  (await lookup(hostname, { all: true })).map((item) => item.address);

export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b, c] = address.split('.').map(Number);
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 192 && b === 0 && c === 2) ||
      (a === 198 && (b === 18 || b === 19 || b === 51 || b === 52)) ||
      (a === 203 && b === 0 && c === 113)
    );
  }
  if (isIP(address) === 6) {
    const lower = address.toLowerCase();
    if (
      lower.includes('.') ||
      lower.startsWith('::ffff:') ||
      lower.startsWith('2002:') ||
      lower.startsWith('2001:0:')
    )
      return false;
    return !(
      lower === '::' ||
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe') ||
      lower.startsWith('ff') ||
      lower.startsWith('2001:db8:')
    );
  }
  return false;
}

export function createDestinationGuard(
  policy: SourcePolicy,
  resolver: Resolver = defaultResolver,
) {
  return async (input: string): Promise<URL> => {
    let url: URL;
    try {
      url = new URL(input);
    } catch {
      throw new DestinationError('Invalid URL.');
    }
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      (url.protocol === 'http:' && !policy.allowHttp)
    )
      throw new DestinationError('Protocol is not approved.');
    if (url.username || url.password)
      throw new DestinationError('URL credentials are not allowed.');
    if (!policy.approvedHosts.includes(url.hostname))
      throw new DestinationError('Host is not approved.');
    if (url.port && url.port !== (url.protocol === 'https:' ? '443' : '80'))
      throw new DestinationError('Port is not approved.');
    const addresses = isIP(url.hostname)
      ? [url.hostname]
      : await resolver(url.hostname);
    if (
      !addresses.length ||
      addresses.some((address) => !isPublicAddress(address))
    )
      throw new DestinationError(
        'Destination resolves to a non-public address.',
      );
    return url;
  };
}
