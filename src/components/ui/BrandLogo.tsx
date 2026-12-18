import React from 'react';

export const BRAND_LOGO_SRC = '/src/assets/images/kreditapro_logo_1797396108589.jpg';

type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'w-7 h-7 rounded-[9px]',
  sm: 'w-8 h-8 rounded-[10px]',
  md: 'w-11 h-11 rounded-[14px]',
  lg: 'w-16 h-16 rounded-[18px]',
};

interface BrandLogoProps {
  size?: BrandLogoSize;
  alt?: string;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  alt = 'Logo KreditaPro',
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden bg-indigo-900 shrink-0 shadow-sm ring-1 ring-black/10 ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={BRAND_LOGO_SRC}
        alt={alt}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover scale-125"
      />
    </span>
  );
};
