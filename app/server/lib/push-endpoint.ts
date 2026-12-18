/**
 * Endereços de notificação push aceitos: só HTTPS dos serviços oficiais dos
 * navegadores. Sem essa trava, qualquer membro de salão cadastrava um
 * endereço interno (ex.: 169.254.169.254) e o servidor fazia POST nele a
 * cada agendamento online (SSRF).
 */
const ALLOWED_PUSH_HOST_SUFFIXES = [
  "fcm.googleapis.com", // Chrome, Edge (Android), Samsung, Opera
  "android.googleapis.com", // Chrome antigo
  "push.services.mozilla.com", // Firefox
  "notify.windows.com", // Edge (Windows)
  "push.apple.com", // Safari (macOS/iOS)
];

export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== "443") return false;
  const host = url.hostname.toLowerCase();
  return ALLOWED_PUSH_HOST_SUFFIXES.some(
    suffix => host === suffix || host.endsWith(`.${suffix}`)
  );
}
