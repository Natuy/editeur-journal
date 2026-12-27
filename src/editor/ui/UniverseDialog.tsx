/** Asked when a universe arrives and this browser holds another version of it (see universe.ts). */
import { useEffect, useRef } from 'preact/hooks';
import { useStore } from '../store';
import type { UniverseQuestion } from '../universe';

function Question({ question }: { question: UniverseQuestion }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const { name, campaign, answer } = question;
  return (
    <dialog
      ref={ref}
      class="dialog"
      aria-labelledby="universe-question"
      onCancel={(e) => {
        e.preventDefault();
        answer(undefined);
      }}
    >
      <h2 id="universe-question">Deux versions de « {name} »</h2>
      <p>
        {campaign
          ? `La campagne « ${campaign} » a son propre univers « ${name} », différent de celui de ce navigateur. La campagne utilise le sien. Le tien a des changements qui ne sont sauvegardés nulle part ailleurs : que veux-tu en faire ?`
          : `Ce navigateur a déjà l'univers « ${name} », et les deux versions sont différentes. Laquelle garder ?`}
      </p>
      <div class="dialog-choices">
        {!campaign && (
          <button type="button" onClick={() => answer('mine')}>
            <b>Garder la mienne</b>
            <small>Celle qui arrive n'est pas importée.</small>
          </button>
        )}
        <button type="button" onClick={() => answer('both')}>
          <b>Garder les deux</b>
          <small>{campaign ? 'La tienne devient un autre univers, sous un autre nom.' : 'Celle qui arrive devient un autre univers, sous un autre nom.'}</small>
        </button>
        <button type="button" onClick={() => answer('theirs')}>
          <b>Remplacer la mienne</b>
          <small>La version de ce navigateur est perdue.</small>
        </button>
      </div>
      <div class="dialog-buttons">
        <button type="button" onClick={() => answer(undefined)}>
          {campaign ? 'Ne pas ouvrir' : 'Annuler'}
        </button>
      </div>
    </dialog>
  );
}

export function UniverseDialog() {
  const question = useStore((s) => s.universeQuestion);
  return question ? <Question key={question.name} question={question} /> : null;
}
