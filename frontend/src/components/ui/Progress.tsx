import * as RadixProgress from '@radix-ui/react-progress';
import { cn } from '@/utils/cn';

interface ProgressProps {
  value: number;
  className?: string;
  indicatorClassName?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizeMap = { sm: 'h-1.5', md: 'h-2.5', lg: 'h-4' };

export function Progress({ value, className, indicatorClassName, size = 'md' }: ProgressProps) {
  return (
    <RadixProgress.Root
      value={value}
      max={100}
      className={cn('relative overflow-hidden rounded-full bg-muted', sizeMap[size], className)}
    >
      <RadixProgress.Indicator
        className={cn(
          'h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-600 transition-all duration-500 ease-out',
          indicatorClassName,
        )}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </RadixProgress.Root>
  );
}
