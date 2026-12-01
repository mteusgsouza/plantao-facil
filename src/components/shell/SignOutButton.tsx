'use client';

import { useState, type ComponentProps } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { signOut } from '@/lib/auth/useAuthProfile';
import { cn } from '@/lib/utils';

/** "Sair": encerra a sessão do Supabase e volta para `/login`. */
export function SignOutButton({ className, ...props }: Omit<ComponentProps<'button'>, 'onClick' | 'children'>) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const leave = async () => {
    setPending(true);
    const { error } = await signOut();
    if (error) {
      setPending(false);
      toast.error('Não foi possível sair agora. Tente de novo.');
      return;
    }
    router.replace('/login');
    router.refresh();
  };
  return (
    <button
      data-slot="sign-out-button"
      data-state={pending ? 'pending' : 'idle'}
      type="button"
      disabled={pending}
      onClick={leave}
      {...props}
      className={cn(
        'inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:opacity-60',
        className,
      )}
    >
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LogOut className="size-4" aria-hidden />}
      Sair
    </button>
  );
}
