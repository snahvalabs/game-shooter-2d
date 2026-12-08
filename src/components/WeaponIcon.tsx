import { WeaponId } from '../game/types';

interface WeaponIconProps {
  weaponId: WeaponId;
  className?: string;
}

export function WeaponIcon({ weaponId, className = 'w-14 h-6' }: WeaponIconProps) {
  switch (weaponId) {
    case 'rifle':
      return (
        <svg viewBox="0 0 80 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 13H17L21 10H48L51 12H74V14.5H52L50 17H40L38 24H33L34.5 17H24L20 22H15L17 16H4V13Z"
            fill="currentColor"
          />
          <rect x="27" y="6" width="14" height="3" rx="1" fill="currentColor" opacity="0.8" />
          <path d="M40 17L43 25H47L44 17H40Z" fill="currentColor" opacity="0.9" />
        </svg>
      );
    case 'shotgun':
      return (
        <svg viewBox="0 0 80 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 17L17 13H54V15.5H31L29 18H22L17 24H9L12 19H5V17Z"
            fill="currentColor"
          />
          <rect x="28" y="10" width="44" height="3.2" rx="1" fill="currentColor" />
          <rect x="35" y="14.5" width="18" height="3.5" rx="1" fill="currentColor" opacity="0.8" />
        </svg>
      );
    case 'smg':
      return (
        <svg viewBox="0 0 80 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M14 11H52V14.5H68V17H52L49 19H39L37 26H32L34 19H25L22 25H17L19 18H10V13L14 11Z"
            fill="currentColor"
          />
          <rect x="25" y="7" width="12" height="3" rx="1" fill="currentColor" opacity="0.8" />
        </svg>
      );
    case 'sniper':
      return (
        <svg viewBox="0 0 80 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M3 15L15 12H45V15H77V17H46L44 19H31L29 24H24L25.5 19H18L14 23H7L10 18H3V15Z"
            fill="currentColor"
          />
          <rect x="24" y="6" width="22" height="4" rx="1.5" fill="currentColor" opacity="0.85" />
          <rect x="29" y="10" width="2" height="2" fill="currentColor" />
          <rect x="39" y="10" width="2" height="2" fill="currentColor" />
          <path d="M52 17L57 23H54L49 17H52Z" fill="currentColor" opacity="0.8" />
        </svg>
      );
    case 'launcher':
      return (
        <svg viewBox="0 0 80 28" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="9" width="52" height="9" rx="2" fill="currentColor" />
          <path d="M62 10H71L74 13.5L71 17H62V10Z" fill="currentColor" opacity="0.85" />
          <path d="M22 18L20 25H26L28 18H22Z" fill="currentColor" opacity="0.9" />
          <path d="M40 18L39 24H44L45 18H40Z" fill="currentColor" opacity="0.85" />
          <rect x="6" y="10" width="4" height="7" rx="1" fill="currentColor" opacity="0.7" />
        </svg>
      );
  }
}
