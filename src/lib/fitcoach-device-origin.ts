import 'server-only';

export function fitcoachDeviceOrigin(): string | null {
  const platform = URL.parse(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000');
  if (!platform) return null;

  const localPlatform = !process.env.VERCEL && ['localhost', '127.0.0.1', '[::1]'].includes(platform.hostname);
  const configured = process.env.FITCOACH_DEVICE_ORIGIN;
  const target = URL.parse(configured || (localPlatform ? 'http://fitcoach.localhost:3184' : ''));
  if (!target || target.hostname === platform.hostname || target.username || target.password || target.search || target.hash || target.pathname !== '/') {
    return null;
  }

  const localDevice = target.hostname.endsWith('.localhost');
  if (target.protocol === 'https:' || (localPlatform && localDevice && target.protocol === 'http:')) {
    return target.origin;
  }
  return null;
}
