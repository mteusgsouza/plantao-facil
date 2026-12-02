'use client';

import { CloudDownload, Eraser } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';

/** "Começar do zero" e "Carregar dados de exemplo": controlam os dados do mock (localStorage). */
export function MockDataButtons({ className, ...props }: React.ComponentProps<'div'>) {
  const { resetMock, loadExample } = useMockStore();
  return (
    <div data-slot="mock-data-buttons" className={cn('flex flex-col gap-2', className)} {...props}>
      <Button
        variant="outline"
        onClick={() => {
          resetMock();
          toast.success('Dados apagados: você começa do zero');
        }}
      >
        <Eraser /> Começar do zero
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          loadExample();
          toast.success('Dados de exemplo carregados');
        }}
      >
        <CloudDownload /> Carregar dados de exemplo
      </Button>
    </div>
  );
}
