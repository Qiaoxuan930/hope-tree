import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const isNative = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch (e) {
    return false;
  }
};

const isIOS = () => {
  try {
    return Capacitor.getPlatform() === 'ios';
  } catch (e) {
    return false;
  }
};

export function hapticLight() {
  if (!isNative()) {
    if (navigator.vibrate) navigator.vibrate(10);
    return;
  }
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

export function hapticMedium() {
  if (!isNative()) {
    if (navigator.vibrate) navigator.vibrate(18);
    return;
  }
  Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
}

export function hapticSuccess() {
  if (!isNative()) {
    if (navigator.vibrate) navigator.vibrate([12, 40, 18]);
    return;
  }
  Haptics.notification({ type: NotificationType.Success }).catch(() => {});
}

export function initMobileNative({ onBackButton, onAppStateChange }) {
  if (!isNative()) return;

  // 沉浸式深色状态栏（setBackgroundColor 为 Android 专属，iOS 跳过避免控制台警告）
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  if (!isIOS()) {
    StatusBar.setBackgroundColor({ color: '#07090d' }).catch(() => {});
  }
  SplashScreen.hide().catch(() => {});

  // 仅 Android 监听物理/手势返回键（iOS 禁止 App.exitApp）
  if (!isIOS()) {
    let lastBackTs = 0;
    App.addListener('backButton', () => {
      if (onBackButton && onBackButton()) return;
      const now = Date.now();
      if (now - lastBackTs < 2000) {
        App.exitApp();
      } else {
        lastBackTs = now;
        if (onBackButton) onBackButton('warnExit');
      }
    });
  }

  // 前后台切换：自动管理音频焦点（iOS 切回前台时同时恢复 AudioContext interrupted 状态）
  App.addListener('appStateChange', ({ isActive }) => {
    if (onAppStateChange) onAppStateChange(isActive);
  });
}

/**
 * 真机原生分享/存相册（Android/iOS 调用系统分享面板，网页端退回下载 PNG）
 */
export async function shareOrSaveCard(canvas, filename, title) {
  if (isNative()) {
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const base64 = dataUrl.split(',')[1];
      const saved = await Filesystem.writeFile({
        path: filename,
        data: base64,
        directory: Directory.Cache
      });
      await Share.share({
        title: title || '希望小树',
        text: '每天浇一次水，树就长大一点。',
        url: saved.uri,
        dialogTitle: '保存或分享今天的树'
      });
      return true;
    } catch (e) {
      return false;
    }
  }
  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) { resolve(false); return; }
      // iOS Safari / 添加到主屏幕 PWA：<a download> 不可用，优先调起系统原生分享面板（支持一键“存储图像”）
      try {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: title || '希望小树' });
          resolve(true);
          return;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') { resolve(false); return; }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      resolve(true);
    }, 'image/png');
  });
}
