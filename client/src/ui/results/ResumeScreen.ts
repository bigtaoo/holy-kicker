import { Container, type Texture } from 'pixi.js';
import { t } from '../../i18n';
import { chapterName } from '../../i18n/chapterName';
import { menuCover } from '../lobby/lobbyBars';
import { panelKey } from '../widgets/panelKeys';
import { CARD_STROKE } from '../lobby/playCard';
import type { Screen, UiFrame } from '../layout/uiLayout';
import { COLORS } from '../widgets/colors';
import { button, keyCap, playTap } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { panel } from '../widgets/panel';
import { StepReveal } from './stepReveal';

// On launch, when the last chapter run was left unfinished (meta/resume.ts): which run it was,
// and whether to go on with it or give it up. Giving up settles it like the pause panel's
// give-up, so the waves already cleared still pay. On a desktop Enter goes on (the button wears
// the key); giving up has no key, as it cannot be undone.

export interface ResumeActions {
  resume(): void;
  giveUp(): void;
}

export interface ResumeInfo {
  chapter: number;
  hard: boolean;
  wave: number;
  waves: number;
  /** A season trial's run (meta/trialRun.ts): named as the trial, not as its hard chapter or that chapter's stage. */
  trial?: boolean;
  /** A stage's run: named by the stage, and by its yard `n` of `total` (the last is the `hall`) as the HUD counts, not by its waves. */
  stage?: { name: string; n: number; total: number; hall: boolean };
}

/** Which run it was. */
function titleOf({ chapter: n, hard, trial, stage }: ResumeInfo): string {
  if (trial) return t('trial.title');
  if (stage) return t('results.stage', { n: stage.name });
  return t(hard ? 'lobby.hardTitle' : 'lobby.chapterTitle', { n, name: chapterName(n) });
}

/** How far it had come. */
function reachedIn({ hard, wave, waves, trial, stage }: ResumeInfo): string {
  if (stage) return t(stage.hall ? 'run.hall' : 'run.yard', { n: stage.n, total: stage.total });
  return trial ? t('trial.run', { n: wave }) : t(hard ? 'run.hardWave' : 'run.wave', { wave, total: waves });
}

export class ResumeScreen implements Screen {
  readonly view = new Container();
  /** A choice was made; later taps do nothing while it loads. */
  private chosen = false;
  private frame: UiFrame | null = null;
  private backdrop: Texture | null = null;
  /** The card's lines and buttons rising in one after another (stepReveal.ts). */
  private readonly reveal = new StepReveal();

  constructor(
    private readonly run: ResumeInfo,
    private readonly actions: ResumeActions,
    /** The lobby's baked menu courtyard (menuBackdrop) to sit on once it is in; null for the flat background. */
    backdrop: Promise<Texture | null> = Promise.resolve(null),
    /** A desktop: Enter goes on and the button shows it. */
    private readonly keys = false,
  ) {
    void backdrop.then((tex) => {
      this.backdrop = tex;
      if (tex && this.frame && !this.view.destroyed) this.layout(this.frame);
    });
  }

  layout(f: UiFrame): void {
    this.frame = f;
    this.view.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.view.position.set(f.x, f.y);
    this.view.scale.set(f.scale);
    // a tap anywhere off the card shows it all at once
    const back = menuCover(f, this.backdrop);
    back.on('pointertap', () => this.reveal.skip());
    this.view.addChild(back);
    this.reveal.reset();

    const { hard } = this.run;
    const box = new Container();
    box.position.set(f.w / 2, f.h / 2);
    box.addChild(panel(860, 820));
    const lines: [Container, number][] = [
      [fit(label(t('run.unfinished'), 72), 760), -320],
      // hard mode's red wears the outline red always has on the dark card
      [
        fit(label(titleOf(this.run), 56, hard ? COLORS.danger : COLORS.saffron, hard ? CARD_STROKE : {}), 760),
        -200,
      ],
      [fit(label(reachedIn(this.run), 48, COLORS.dim), 760), -120],
      [label(t('run.unfinishedAsk'), 48, COLORS.text, { wordWrap: true, wordWrapWidth: 720, breakWords: true, align: 'center' }), -10],
    ];
    for (const [view, y] of lines) {
      view.y = y;
      box.addChild(view);
    }
    // both ways out are plain to see; going on is the main one
    const resume = button(t('common.continue'), 640, 150, () => this.choose(() => this.actions.resume()));
    resume.y = 140;
    if (this.keys) keyCap(resume, 640, 150, t('common.keyEnter'));
    const giveUp = button(t('run.giveUp'), 640, 120, () => this.choose(() => this.actions.giveUp()), { fill: COLORS.panelLocked });
    giveUp.y = 310;
    box.addChild(resume, giveUp);
    this.view.addChild(box);
    // after the card's own panel, its lines and buttons in order
    box.children.slice(1).forEach((line, i) => this.reveal.rise(line, i + 1));
    this.reveal.show();
  }

  update(dt: number): void {
    this.reveal.update(dt);
  }

  key(code: string, repeat: boolean): void {
    if (!this.keys || this.chosen || panelKey(code, repeat) !== 'ok') return;
    // the first key shows the card whole; only a key on a card already shown resumes
    if (!this.reveal.done) return this.reveal.skip();
    playTap();
    this.choose(() => this.actions.resume());
  }

  destroy(): void {
    this.view.destroy({ children: true });
  }

  private choose(then: () => void): void {
    if (this.chosen) return;
    this.chosen = true;
    then();
  }
}
