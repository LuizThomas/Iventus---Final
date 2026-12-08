import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  showText?: boolean;
  tone?: 'default' | 'light';
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showSubtitle = false,
  showText = true,
  tone = 'default',
  className = '',
}) => {
  const getDimensions = () => {
    switch (size) {
      case 'sm':
        return 'w-7 h-7';
      case 'md':
        return 'w-9 h-9';
      case 'lg':
        return 'w-16 h-16';
      case 'xl':
        return 'w-24 h-24';
      default:
        return 'w-9 h-9';
    }
  };

  const isLightTone = tone === 'light';

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      <div className="relative flex items-center justify-center shrink-0">
        <img
          src="/logo-iventus.png"
          alt="Logo IFCE Iventus"
          className={`${getDimensions()} object-contain drop-shadow-xs transition-transform`}
          draggable={false}
        />
      </div>

      {showText && (
        <div className="flex flex-col">
          <div className="flex items-center leading-none">
            <span
              className={`font-black tracking-tight ${
                size === 'sm'
                  ? 'text-lg'
                  : size === 'md'
                  ? 'text-2xl'
                  : size === 'lg'
                  ? 'text-3xl'
                  : 'text-4xl'
              }`}
            >
              <span className={isLightTone ? 'text-emerald-300' : 'text-[#16a34a] dark:text-emerald-400'}>
                i
              </span>
              <span className={isLightTone ? 'text-white' : 'text-[#15803d] dark:text-emerald-300'}>
                ventus
              </span>
            </span>
          </div>
          {showSubtitle && (
            <span
              className={`text-xs font-medium mt-1 ${
                isLightTone ? 'text-blue-200/80' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Plataforma de eventos científicos do IFCE
            </span>
          )}
        </div>
      )}
    </div>
  );
};
