import React, { useRef, useState } from 'react';
import { GrafanaTheme2 } from '@grafana/data';
import { getDataSourceSrv } from '@grafana/runtime';
import { css } from '@emotion/css';
import { Button, Input, useStyles2 } from '@grafana/ui';
import { ASSISTANT_EXAMPLES, AssistantPlan, AssistantResponse, isAssistantApi, planSummary } from '../assistant';

interface Props {
  /** Soruların gönderileceği veri kaynağının uid'si */
  datasourceUid: string;
  /** Cevap bir plan içerdiğinde haritayı o il ve saate götürmek için çağrılır */
  onPlan?: (plan: AssistantPlan) => void;
}

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'answer'; res: AssistantResponse }
  | { kind: 'failed'; message: string };

const NOT_SUPPORTED =
  'Bu panelin veri kaynağı AI asistanını desteklemiyor. Asistan için panelde "Türkiye UV (Open-Meteo)" veri kaynağını seçin.';

export const AssistantBox: React.FC<Props> = ({ datasourceUid, onPlan }) => {
  const styles = useStyles2(getStyles);
  const [question, setQuestion] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  // Arka arkaya sorulursa yalnızca en son sorunun cevabı gösterilsin
  const lastAsk = useRef(0);

  const ask = async (q: string) => {
    const text = q.trim();
    if (!text) {
      return;
    }
    const id = ++lastAsk.current;
    setState({ kind: 'loading' });
    try {
      const ds = await getDataSourceSrv().get(datasourceUid);
      if (!isAssistantApi(ds)) {
        if (id === lastAsk.current) {
          setState({ kind: 'failed', message: NOT_SUPPORTED });
        }
        return;
      }
      const res = await ds.askAssistant(text);
      if (id !== lastAsk.current) {
        return;
      }
      setState({ kind: 'answer', res });
      if (res.plan && (res.status === 'ok' || res.status === 'no_data')) {
        onPlan?.(res.plan);
      }
    } catch (err) {
      if (id === lastAsk.current) {
        const message = err instanceof Error ? err.message : String(err);
        setState({ kind: 'failed', message: `Asistana ulaşılamadı: ${message}` });
      }
    }
  };

  const loading = state.kind === 'loading';

  return (
    <div className={styles.box} data-testid="uvmap-assistant">
      <form
        className={styles.row}
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.currentTarget.value)}
          placeholder="Ne zaman, nerede dışarıda olacaksın? Örn: Yarın 12-15 arası Antalya'da olacağım"
          aria-label="AI asistanına soru"
          disabled={loading}
        />
        <Button type="submit" disabled={loading || question.trim() === ''} icon={loading ? 'spinner' : undefined}>
          {loading ? 'Soruluyor' : 'Sor'}
        </Button>
      </form>

      {state.kind === 'idle' && (
        <div className={styles.examples}>
          <span className={styles.muted}>Örnekler:</span>
          {ASSISTANT_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              className={styles.example}
              onClick={() => {
                setQuestion(ex);
                ask(ex);
              }}
            >
              {ex}
            </button>
          ))}
        </div>
      )}

      {state.kind === 'failed' && (
        <div className={`${styles.card} ${styles.cardError}`} data-testid="uvmap-assistant-answer">
          {state.message}
        </div>
      )}

      {state.kind === 'answer' && <AnswerCard res={state.res} />}
    </div>
  );
};

const AnswerCard: React.FC<{ res: AssistantResponse }> = ({ res }) => {
  const styles = useStyles2(getStyles);
  const tone = res.status === 'ok' ? styles.cardOk : res.status === 'no_data' ? styles.cardWarning : styles.cardError;
  return (
    <div className={`${styles.card} ${tone}`} data-testid="uvmap-assistant-answer">
      <div className={styles.cardHeader}>
        {res.plan && <strong>📍 {planSummary(res.plan)}</strong>}
        {(res.status === 'ok' || res.status === 'no_data') && (
          <span className={styles.badge} title={res.llmNote}>
            {res.source === 'llm' ? 'AI ile yazıldı · sayılar veriyle doğrulandı' : 'Veriden üretildi'}
          </span>
        )}
      </div>
      <div>{res.answer}</div>
      {res.plan && res.plan.assumptions.length > 0 && (
        <div className={styles.muted}>Varsayım: {res.plan.assumptions.join('; ')}</div>
      )}
      {res.flagged.length > 0 && (
        <div className={styles.flagged} data-testid="uvmap-assistant-flagged">
          {"🛡️ AI'ın yazdığı şu sayılar veriyle uyuşmadı, bu yüzden veriden üretilen güvenli cevap gösterildi: "}
          <strong>{res.flagged.join(', ')}</strong>
        </div>
      )}
      {res.llmNote && res.flagged.length === 0 && <div className={styles.muted}>{res.llmNote}</div>}
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  box: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(0.5)};
    margin: ${theme.spacing(0.5, 0)};
  `,
  row: css`
    display: flex;
    gap: ${theme.spacing(1)};
  `,
  examples: css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${theme.spacing(0.5, 1)};
  `,
  example: css`
    background: none;
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.pill};
    color: ${theme.colors.text.link};
    padding: ${theme.spacing(0, 1)};
    font-size: ${theme.typography.bodySmall.fontSize};
    cursor: pointer;
    &:hover {
      border-color: ${theme.colors.border.strong};
    }
  `,
  card: css`
    padding: ${theme.spacing(0.75, 1)};
    border-left: 4px solid;
    border-radius: ${theme.shape.radius.default};
    background: ${theme.colors.background.secondary};
    line-height: 1.5;
    max-height: 140px;
    overflow-y: auto;
  `,
  cardOk: css`
    border-left-color: ${theme.colors.primary.main};
  `,
  cardWarning: css`
    border-left-color: ${theme.colors.warning.main};
  `,
  cardError: css`
    border-left-color: ${theme.colors.error.main};
  `,
  cardHeader: css`
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: ${theme.spacing(1)};
  `,
  badge: css`
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.pill};
    padding: ${theme.spacing(0, 1)};
    white-space: nowrap;
  `,
  muted: css`
    color: ${theme.colors.text.secondary};
  `,
  flagged: css`
    color: ${theme.colors.warning.text};
  `,
});
