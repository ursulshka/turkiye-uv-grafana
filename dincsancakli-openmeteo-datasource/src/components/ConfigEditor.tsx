import React, { ChangeEvent } from 'react';
import { DataSourcePluginOptionsEditorProps } from '@grafana/data';
import { Field, Input, SecretInput } from '@grafana/ui';
import { UvDataSourceOptions, UvSecureJsonData, DEFAULT_CACHE_MINUTES } from '../types';
import { DATA_ATTRIBUTION, DATA_ATTRIBUTION_URL, developedBy } from '../shared/authors';

interface Props extends DataSourcePluginOptionsEditorProps<UvDataSourceOptions, UvSecureJsonData> {}

export function ConfigEditor({ options, onOptionsChange }: Props) {
  const { jsonData, secureJsonFields } = options;
  const setJson = (patch: Partial<UvDataSourceOptions>) => onOptionsChange({ ...options, jsonData: { ...jsonData, ...patch } });

  const onCacheChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = Number(event.target.value);
    onOptionsChange({
      ...options,
      jsonData: { ...jsonData, cacheMinutes: Number.isFinite(value) && value >= 0 ? value : DEFAULT_CACHE_MINUTES },
    });
  };

  return (
    <div data-testid="uv-config-editor">
      <p>
        Open-Meteo üzerinden Türkiye genelinde 81 il için saatlik ve günlük UV index tahminini çeker. API anahtarı gerekmez.
      </p>
      <Field
        label="Önbellek süresi (dakika)"
        description="Aynı istek bu süre içinde yeniden gönderilmez. Open-Meteo ücretsiz planı günde 10.000 çağrı ile sınırlı."
      >
        <Input
          type="number"
          min={0}
          width={20}
          value={jsonData.cacheMinutes ?? DEFAULT_CACHE_MINUTES}
          onChange={onCacheChange}
          data-testid="uv-cache-minutes"
        />
      </Field>
      <h4>AI asistan (isteğe bağlı)</h4>
      <p>
        Boş bırakırsanız asistan yalnızca veriden üretilen metinle cevap verir. Doldurursanız OpenAI uyumlu bir sohbet
        API&apos;si kullanılır; her sayı veriyle doğrulanır, uyuşmazsa güvenli metne dönülür. Anahtar Grafana sunucusunda
        şifreli saklanır, tarayıcıya gelmez.
      </p>
      <Field label="API adresi" description="Örn: https://api.groq.com/openai/v1">
        <Input
          width={50}
          value={jsonData.aiBaseUrl ?? ''}
          placeholder="https://.../v1"
          onChange={(e: ChangeEvent<HTMLInputElement>) => setJson({ aiBaseUrl: e.target.value.trim() })}
          data-testid="uv-ai-base-url"
        />
      </Field>
      <Field label="Model adı">
        <Input
          width={50}
          value={jsonData.aiModel ?? ''}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setJson({ aiModel: e.target.value.trim() })}
          data-testid="uv-ai-model"
        />
      </Field>
      <Field label="API anahtarı">
        <SecretInput
          width={50}
          isConfigured={Boolean(secureJsonFields?.aiApiKey)}
          placeholder="sk-..."
          onReset={() =>
            onOptionsChange({
              ...options,
              secureJsonFields: { ...secureJsonFields, aiApiKey: false },
              secureJsonData: { ...options.secureJsonData, aiApiKey: '' },
            })
          }
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            onOptionsChange({ ...options, secureJsonData: { aiApiKey: e.target.value } })
          }
        />
      </Field>
      <p>
        <a href={DATA_ATTRIBUTION_URL} target="_blank" rel="noreferrer">
          {DATA_ATTRIBUTION}
        </a>
      </p>
      <p data-testid="uv-developed-by">{developedBy()}</p>
    </div>
  );
}
