import { RefreshCw, WifiOff } from 'lucide-react';
import { Button } from './ui/button';

export function ErrorState({
  title = 'Não foi possível carregar',
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-band-start/10 text-band-start">
        <WifiOff className="h-6 w-6" />
      </div>
      <h2 className="font-display text-lg font-extrabold">{title}</h2>
      {message && <p className="max-w-sm text-sm text-ink-soft">{message}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" /> Tentar de novo
        </Button>
      )}
    </div>
  );
}
