import {App} from 'antd';
import {useEffect} from 'react';

import {NOTIFICATION_EVENT} from '../utils/notification.js';
import type {NotificationEventDetail} from '../utils/notification.js';

export default function Notification() {
  const {notification} = App.useApp();

  useEffect(() => {
    const handleMessage = (event: Event) => {
      const {args, type} = (event as CustomEvent<NotificationEventDetail>).detail;
      notification[type](args);
    };

    document.addEventListener(NOTIFICATION_EVENT, handleMessage);

    return () => {
      document.removeEventListener(NOTIFICATION_EVENT, handleMessage);
    };
  }, [notification]);

  return null;
}
