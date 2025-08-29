import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import styles from './index.module.less';

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface INotificationProps {
  id: string;
  type: NotificationType;
  title: string;
  message?: string;
  duration?: number;
  onClose: (id: string) => void;
}

// 单个通知组件
export function Notification({ id, type, title, message, duration = 4000, onClose }: INotificationProps) {
  const [visible, setVisible] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    // 进入动画
    setTimeout(() => setVisible(true), 50);

    // 自动关闭
    if (duration > 0) {
      const timer = setTimeout(() => {
        handleClose();
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [duration]);

  const handleClose = useCallback(() => {
    setIsLeaving(true);
    setTimeout(() => {
      onClose(id);
    }, 300);
  }, [id, onClose]);

  const getIcon = () => {
    switch (type) {
      case 'success':
        return '✅';
      case 'error':
        return '❌';
      case 'warning':
        return '⚠️';
      case 'info':
        return 'ℹ️';
      default:
        return 'ℹ️';
    }
  };

  return (
    <div 
      className={`${styles.notification} ${styles[type]} ${visible ? styles.visible : ''} ${isLeaving ? styles.leaving : ''}`}
    >
      <div className={styles.icon}>
        {getIcon()}
      </div>
      <div className={styles.content}>
        <div className={styles.title}>{title}</div>
        {message && <div className={styles.message}>{message}</div>}
      </div>
      <button className={styles.closeButton} onClick={handleClose}>
        ×
      </button>
    </div>
  );
}

// 通知管理器
class NotificationManager {
  private notifications: INotificationProps[] = [];
  private listeners: Array<(notifications: INotificationProps[]) => void> = [];

  subscribe(callback: (notifications: INotificationProps[]) => void) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  private notify() {
    this.listeners.forEach(callback => callback([...this.notifications]));
  }

  add(notification: Omit<INotificationProps, 'id' | 'onClose'>) {
    const id = `notification-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newNotification: INotificationProps = {
      ...notification,
      id,
      onClose: this.remove.bind(this),
    };
    
    this.notifications.push(newNotification);
    this.notify();
    
    return id;
  }

  remove = (id: string) => {
    this.notifications = this.notifications.filter(n => n.id !== id);
    this.notify();
  };

  clear() {
    this.notifications = [];
    this.notify();
  }
}

const notificationManager = new NotificationManager();

// 通知容器组件
export function NotificationContainer() {
  const [notifications, setNotifications] = useState<INotificationProps[]>([]);

  useEffect(() => {
    const unsubscribe = notificationManager.subscribe(setNotifications);
    return unsubscribe;
  }, []);

  if (notifications.length === 0) {
    return null;
  }

  return createPortal(
    <div className={styles.container}>
      {notifications.map(notification => (
        <Notification key={notification.id} {...notification} />
      ))}
    </div>,
    document.body
  );
}

// 导出通知API
export const notification = {
  success: (title: string, message?: string, duration?: number) => {
    return notificationManager.add({ type: 'success', title, message, duration });
  },
  
  error: (title: string, message?: string, duration?: number) => {
    return notificationManager.add({ type: 'error', title, message, duration });
  },
  
  warning: (title: string, message?: string, duration?: number) => {
    return notificationManager.add({ type: 'warning', title, message, duration });
  },
  
  info: (title: string, message?: string, duration?: number) => {
    return notificationManager.add({ type: 'info', title, message, duration });
  },
  
  clear: () => {
    notificationManager.clear();
  },
};

export default notification; 