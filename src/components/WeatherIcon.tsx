import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';
import type { WmoInfo } from '../types/weather';

interface WeatherIconProps {
  name: WmoInfo['icon'];
  className?: string;
}

export function WeatherIcon({ name, className = 'h-6 w-6' }: WeatherIconProps) {
  switch (name) {
    case 'sun':
      return <Sun className={`${className} text-amber-300`} />;
    case 'moon':
      return <Moon className={`${className} text-indigo-200`} />;
    case 'cloud-sun':
      return <CloudSun className={`${className} text-amber-200`} />;
    case 'cloud-moon':
      return <CloudMoon className={`${className} text-slate-200`} />;
    case 'cloud':
      return <Cloud className={`${className} text-slate-200`} />;
    case 'cloud-fog':
      return <CloudFog className={`${className} text-slate-300`} />;
    case 'cloud-drizzle':
      return <CloudDrizzle className={`${className} text-sky-300`} />;
    case 'cloud-rain':
      return <CloudRain className={`${className} text-sky-300`} />;
    case 'cloud-snow':
      return <CloudSnow className={`${className} text-cyan-100`} />;
    case 'cloud-lightning':
      return <CloudLightning className={`${className} text-yellow-300`} />;
  }
}
