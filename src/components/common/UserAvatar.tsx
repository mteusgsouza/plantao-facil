import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

interface UserAvatarProps {
  user: { name: string; avatarUrl?: string } | undefined;
  size?: 'sm' | 'default' | 'lg';
  className?: string;
}

export function UserAvatar({ user, size = 'default', className }: UserAvatarProps) {
  return (
    <Avatar size={size} className={className} title={user?.name}>
      {user?.avatarUrl ? <AvatarImage src={user.avatarUrl} alt={user.name} /> : null}
      <AvatarFallback className={cn('font-medium', size === 'sm' && 'text-[10px]')}>{user ? initials(user.name) : '?'}</AvatarFallback>
    </Avatar>
  );
}
