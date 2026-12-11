import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * Drawer lateral (padrão "Sheet" do shadcn/ui), em cima do Dialog do Radix:
 * foco preso dentro, Esc fecha, leitor de tela anuncia o título.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col bg-paper shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4 border-b border-line bg-white px-6 py-5">
            <div className="min-w-0">
              <Dialog.Title className="truncate font-display text-xl font-extrabold">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-0.5 truncate text-sm text-ink-soft">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">Detalhes do lead</Dialog.Description>
              )}
            </div>
            <Dialog.Close className="rounded-lg p-2 text-ink-soft hover:bg-ink/5 hover:text-ink" aria-label="Fechar">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
