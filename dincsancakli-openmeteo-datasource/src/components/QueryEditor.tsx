import React, { ChangeEvent } from 'react';
import { QueryEditorProps } from '@grafana/data';
import { ComboboxOption, Combobox, InlineField, Input } from '@grafana/ui';
import { DataSource } from '../datasource';
import { UvDataSourceOptions, UvQuery, UvMode, MAX_FORECAST_DAYS, MIN_FORECAST_DAYS } from '../types';
import { resolveCities } from '../shared/cities';
import { developedBy } from '../shared/authors';

type Props = QueryEditorProps<DataSource, UvQuery, UvDataSourceOptions>;

const MODE_OPTIONS: Array<ComboboxOption<UvMode>> = [
  { label: 'Saatlik + günlük', value: 'both', description: 'Harita ve uyarı kartları için önerilir' },
  { label: 'Sadece saatlik', value: 'hourly' },
  { label: 'Sadece günlük maksimum', value: 'daily' },
];

export function QueryEditor({ query, onChange, onRunQuery }: Props) {
  const mode = query.mode ?? 'both';
  const days = query.forecastDays ?? 2;
  const citiesText = query.cities ?? '';
  // names containing a dashboard variable ($city, ${city}, [[city]]) are resolved at query time
  const unknown = resolveCities(citiesText).unknown.filter((u) => !/[$[]/.test(u));

  const update = (patch: Partial<UvQuery>) => {
    onChange({ ...query, ...patch });
    onRunQuery();
  };

  return (
    <div data-testid="uv-query-editor">
      <div className="gf-form-inline">
        <InlineField label="Veri" labelWidth={14} tooltip="Hangi UV verisi döndürülsün?">
          <Combobox<UvMode>
            width={26}
            options={MODE_OPTIONS}
            value={mode}
            onChange={(v) => update({ mode: v.value })}
          />
        </InlineField>
        <InlineField
          label="Tahmin günü"
          labelWidth={14}
          tooltip={`Bugünden başlayarak kaç gün (${MIN_FORECAST_DAYS}-${MAX_FORECAST_DAYS}). 2 = bugün + yarın`}
        >
          <Input
            type="number"
            width={10}
            min={MIN_FORECAST_DAYS}
            max={MAX_FORECAST_DAYS}
            value={days}
            onChange={(e: ChangeEvent<HTMLInputElement>) => update({ forecastDays: Number(e.target.value) })}
          />
        </InlineField>
      </div>
      <InlineField
        label="Şehirler"
        labelWidth={14}
        grow
        invalid={unknown.length > 0}
        error={unknown.length > 0 ? `Tanınmayan: ${unknown.join(', ')}` : undefined}
        tooltip="Virgülle ayrılmış plaka kodu veya şehir adı; pano değişkeni de olur: $city. Boş bırakılırsa 81 ilin tamamı gelir."
      >
        <Input
          placeholder="Boş = 81 il. Örn: 34, Ankara, 7 veya $city"
          value={citiesText}
          onChange={(e: ChangeEvent<HTMLInputElement>) => update({ cities: e.target.value })}
        />
      </InlineField>
      <small data-testid="uv-developed-by">{developedBy()}</small>
    </div>
  );
}
