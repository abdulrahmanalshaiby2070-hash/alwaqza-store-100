import React, { useState } from 'react';
import { X, Bell, Package, Sparkles, CheckCheck, BellRing, Trash2, Check, ExternalLink } from 'lucide-react';
import { NotificationItem } from '../../types';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onMarkRead?: (id: string) => void;
  onDeleteNotification?: (id: string) => void;
  onOpenAllNotificationsPage?: () => void;
  onSelectNotification: (item: NotificationItem) => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllRead,
  onMarkRead,
  onDeleteNotification,
  onOpenAllNotificationsPage,
  onSelectNotification,
}) => {
  const [permState, setPermState] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return window.Notification.permission;
    }
    return 'unsupported';
  });

  if (!isOpen) return null;

  const handleEnableBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const res = await window.Notification.requestPermission();
      setPermState(res);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity" />

      <div className="fixed inset-y-0 left-0 max-w-full flex">
        <div
          className="w-screen max-w-full sm:max-w-md bg-white shadow-2xl flex flex-col"
          style={{
            paddingTop: 'env(safe-area-inset-top, 0px)',
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          }}
        >
          {/* Header */}
          <div className="p-4 bg-rose-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-rose-800 rounded-xl shrink-0">
                <Bell className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <h3 className="font-bold text-sm sm:text-base">الإشعارات والتنبيهات</h3>
                <p className="text-[11px] sm:text-xs text-rose-200">تحديثات طلباتك وعروض متجر الوقزة</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-rose-800 text-rose-200 hover:text-white transition-colors cursor-pointer active:scale-95"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Action bar */}
          <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between text-xs text-gray-600 gap-2">
            <span>{notifications.length} إشعار</span>
            <div className="flex items-center gap-3">
              {permState === 'default' && (
                <button
                  type="button"
                  onClick={handleEnableBrowserNotifications}
                  className="text-amber-700 hover:text-amber-900 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  تفعيل التنبيهات
                </button>
              )}
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-rose-800 hover:text-rose-950 font-bold flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                قراءة الكل
              </button>
              {onOpenAllNotificationsPage && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAllNotificationsPage();
                  }}
                  className="text-gray-700 hover:text-gray-950 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  عرض الكل
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {notifications.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <Bell className="w-12 h-12 mx-auto stroke-1 mb-2 text-gray-300" />
                <p className="text-sm">لا توجد إشعارات جديدة حالياً</p>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onSelectNotification(item)}
                  className={`w-full text-right p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    item.read
                      ? 'bg-white border-gray-100 hover:border-gray-200'
                      : 'bg-rose-50/60 border-rose-200 shadow-xs'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        item.type === 'order'
                          ? 'bg-blue-100 text-blue-700'
                          : item.type === 'request'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {item.type === 'order' ? (
                        <Package className="w-4 h-4" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <h4 className="text-xs font-bold text-gray-900 truncate">{item.title}</h4>
                        <span className="text-[10px] text-gray-400 shrink-0">{item.date}</span>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed">{item.message}</p>
                      <div className="flex items-center justify-end gap-2 mt-2 pt-1.5 border-t border-gray-100">
                        {!item.read && onMarkRead && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onMarkRead(item.id);
                            }}
                            className="text-[10px] font-bold text-emerald-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            تمت القراءة
                          </button>
                        )}
                        {onDeleteNotification && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteNotification(item.id);
                            }}
                            className="text-[10px] font-bold text-gray-400 hover:text-rose-700 flex items-center gap-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            حذف
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
