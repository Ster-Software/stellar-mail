// What the panel shows when Mail can't be asked: how to give Stellar access (Automation), or Mail's error.
import { useT } from 'stellar';
import { Button } from 'stellar/ui';

export function Problem({ error, onRetry, onOpenSettings }) {
  const t = useT();
  if (error.kind === 'permission') {
    return (
      <div className="mx-auto flex max-w-[420px] flex-col gap-3 p-4">
        <h3 className="m-0 text-[15px] font-semibold">{t('permission.title')}</h3>
        <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-5 text-muted-foreground">
          <li>{t('permission.step1')}</li>
          <li>{t('permission.step2')}</li>
          <li>{t('permission.step3')}</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button variant="default" icon="Settings" onClick={onOpenSettings}>{t('permission.open')}</Button>
          <Button icon="RotateCw" onClick={onRetry}>{t('retry')}</Button>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto flex max-w-[420px] flex-col gap-3 p-4">
      <h3 className="m-0 text-[15px] font-semibold">{t('failed')}</h3>
      <p className="m-0 text-muted-foreground [overflow-wrap:anywhere]">{error.message}</p>
      <div><Button icon="RotateCw" onClick={onRetry}>{t('retry')}</Button></div>
    </div>
  );
}
