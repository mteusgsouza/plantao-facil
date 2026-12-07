'use client';

import { useState, type ComponentProps } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { GoogleLogo } from '@/components/common/GoogleLogo';
import { buttonVariants } from '@/components/ui/button';
import { signInWithGoogle } from '@/lib/auth/useAuthProfile';
import { cn } from '@/lib/utils';

/**
 * "Entrar com Google": inicia o OAuth no Supabase e volta em `/auth/callback`. Preserva o `?next=` da URL (página
 * que a pessoa tentou abrir antes do login).
 */
export function GoogleButton({ children, className, onClick, ...props }: ComponentProps<'button'>) {
  const [pending, setPending] = useState(false);
  const start: ComponentProps<'button'>['onClick'] = async (e) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    setPending(true);
    const next = new URLSearchParams(window.location.search).get('next');
    const { error } = await signInWithGoogle(next);
    if (error) {
      setPending(false);
      toast.error('Não foi possível abrir o login do Google. Tente de novo.');
    }
  };
  return (
    <button
      data-slot="google-button"
      data-state={pending ? 'pending' : 'idle'}
      type="button"
      disabled={pending}
      aria-busy={pending}
      onClick={start}
      {...props}
      className={cn(
        buttonVariants({ variant: 'outline' }),
        'h-12 w-full gap-3 rounded-xl text-base font-medium shadow-sm',
        className,
      )}
    >
      {pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <GoogleLogo />}
      {children}
    </button>
  );
}
