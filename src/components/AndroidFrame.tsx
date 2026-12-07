import React, { useState, useEffect } from 'react';
import { Wifi, BatteryMedium, Signal, Smartphone, Bell } from 'lucide-react';
import { ThemeConfig } from '../utils/theme';

interface AndroidStatusBarProps {
  theme: ThemeConfig;
  notificationCount?: number;
  onOpenNotificationShade?: () => void;
}

export const AndroidStatusBar: React.FC<AndroidStatusBarProps> = ({
  theme,
  notificationCount = 0,
  onOpenNotificationShade,
}) => {
  const [time, setTime] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
          hour12: false,
        })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 10000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      className={`w-full px-5 pt-2 pb-1 flex items-center justify-between text-xs font-semibold select-none z-30 ${
        theme.bgApp
      } ${theme.textSecondary}`}
    >
      {/* Current Time and Active Notifications */}
      <div className="flex items-center gap-2">
        <span className="font-mono text-[11px] tracking-tight">{time || '10:42'}</span>

        {notificationCount > 0 && (
          <button
            type="button"
            onClick={onOpenNotificationShade}
            className="flex items-center gap-1 text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded-full border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
            title={`${notificationCount} active reminder(s). Tap to view notification drawer.`}
          >
            <Bell className="w-2.5 h-2.5 animate-pulse" />
            <span className="font-mono">{notificationCount}</span>
          </button>
        )}
      </div>

      {/* Android Center Camera Punch hole indicator */}
      <div className="w-3.5 h-3.5 rounded-full bg-neutral-900 border border-neutral-800 shadow-inner" />

      {/* Connectivity & Battery */}
      <div className="flex items-center gap-1.5 text-[11px]">
        <Signal className="w-3 h-3" />
        <Wifi className="w-3 h-3" />
        <div className="flex items-center gap-0.5 font-mono text-[10px]">
          <span>98%</span>
          <BatteryMedium className="w-3.5 h-3.5" />
        </div>
      </div>
    </div>
  );
};

export const AndroidGesturePill: React.FC<{ theme: ThemeConfig }> = ({ theme }) => (
  <div className={`w-full py-1.5 flex justify-center select-none ${theme.bgApp}`}>
    <div className="w-28 h-1 rounded-full bg-neutral-600/50" />
  </div>
);
