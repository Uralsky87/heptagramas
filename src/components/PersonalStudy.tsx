import StudyRoom from './StudyRoom';
import { useLanguage } from '../contexts/useLanguage';
import { useStudyProgress } from '../lib/useStudyProgress';
import MenuHeader from './MenuHeader';
import PageContainer from './layout/PageContainer';

export default function PersonalStudy({ onBack, fromGame = false }: { onBack: () => void; fromGame?: boolean }) {
  const { t, language } = useLanguage();
  const { progress, status, retry } = useStudyProgress();

  return (
    <PageContainer className="menu-page personal-study">
      <MenuHeader title={t('study.title')} mode="study" onBack={onBack} backLabel={fromGame ? t('study.back_to_game') : undefined} />
      <main>
        <p className="study-subtitle">{t('study.subtitle')}</p>
        {progress && <StudyRoom rank={progress.current.id} label={t('study.room.' + progress.current.id)} />}
        {progress ? (
          <section className="study-sheet" aria-labelledby="study-rank">
            <header className="study-inscription">
              <p>{t('study.rank')}</p>
              <h2 id="study-rank">{t('study.ranks.' + progress.current.id)}</h2>
            </header>
            <dl className="study-counts">
              <div><dt>{t('study.distinct')}</dt><dd>{progress.distinctWords.toLocaleString(language)}</dd></div>
              <div><dt>{t('study.total')}</dt><dd>{progress.totalAccepted.toLocaleString(language)}</dd></div>
            </dl>
            <p className="study-next">{progress.next
              ? t(progress.remaining === 1 ? 'study.remaining_one' : 'study.remaining_many', progress.remaining.toLocaleString(language))
              : t('study.maximum')}</p>
          </section>
        ) : status === 'error' ? (
          <div className="study-read-state">
            <p role="alert">{t('study.error')}</p>
            <button type="button" onClick={retry}>{t('common.retry')}</button>
          </div>
        ) : <p className="study-read-state" role="status">{t('common.loading')}</p>}
      </main>
    </PageContainer>
  );
}
