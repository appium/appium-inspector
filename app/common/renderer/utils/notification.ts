import type {NotificationArgsProps} from 'antd';

export const NOTIFICATION_EVENT = 'notificationEvent';

export type NotificationType = 'success' | 'error' | 'info' | 'warning' | 'open';

export interface NotificationEventDetail {
  type: NotificationType;
  args: NotificationArgsProps;
}

function dispatchNotificationEvent(type: NotificationType, args: NotificationArgsProps) {
  document.dispatchEvent(
    new CustomEvent<NotificationEventDetail>(NOTIFICATION_EVENT, {
      detail: {
        type,
        args,
      },
    }),
  );
}

export const notification = {
  success: (args: NotificationArgsProps) => {
    dispatchNotificationEvent('success', args);
  },
  error: (args: NotificationArgsProps) => {
    dispatchNotificationEvent('error', args);
  },
  info: (args: NotificationArgsProps) => {
    dispatchNotificationEvent('info', args);
  },
  warning: (args: NotificationArgsProps) => {
    dispatchNotificationEvent('warning', args);
  },
  open: (args: NotificationArgsProps) => {
    dispatchNotificationEvent('open', args);
  },
};
