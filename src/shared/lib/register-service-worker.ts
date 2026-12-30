/**
 * 生产环境注册 Service Worker，为移动端和安装后的 PWA 提供缓存与离线兜底。
 * 开发环境不注册，避免缓存影响热更新与调试。
 */
export function registerServiceWorker(): void {
  if (
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !import.meta.env.PROD
  ) {
    return;
  }

  const register = () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {
      // 注册失败（隐私模式、旧浏览器等）不影响正常浏览。
    });
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
