import React from 'react';
import { CustomVariableSupport, DataQueryRequest, DataQueryResponse, QueryEditorProps } from '@grafana/data';
import { DataQuery } from '@grafana/schema';
import { InlineField, Input } from '@grafana/ui';
import { from, map, Observable } from 'rxjs';

import type { DataSource } from './datasource';
import { UvDataSourceOptions, UvQuery } from './types';

/** What the dashboard "Query" variable stores: the text "cities" (or empty) means the 81 provinces. */
export interface UvVariableQuery extends DataQuery {
  query?: string;
}

type EditorProps = QueryEditorProps<DataSource, UvQuery, UvDataSourceOptions, UvVariableQuery>;

/** Small editor for the variable settings page. The only supported query is "cities". */
export function UvVariableEditor({ query, onChange }: EditorProps) {
  const current = (query as UvVariableQuery | undefined)?.query ?? 'cities';
  const [text, setText] = React.useState(current);
  const save = () =>
    (onChange as unknown as (q: UvVariableQuery, definition?: string) => void)(
      { ...(query as UvVariableQuery), refId: query?.refId ?? 'variable', query: text },
      text
    );
  return (
    <InlineField
      label="Sorgu"
      tooltip='"cities" yazın: 81 ilin listesi (görünen ad il adı, değer plaka kodu).'
      labelWidth={14}
    >
      <Input
        width={30}
        value={text}
        placeholder="cities"
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setText(e.currentTarget.value)}
        onBlur={save}
      />
    </InlineField>
  );
}

/**
 * Grafana 13 no longer picks up a bare metricFindQuery for Query variables; the data source has to declare
 * variable support. This one reuses metricFindQuery, so the list logic stays in one place.
 */
export class UvVariableSupport extends CustomVariableSupport<DataSource, UvVariableQuery> {
  editor = UvVariableEditor;

  constructor(private readonly datasource: DataSource) {
    super();
  }

  query(request: DataQueryRequest<UvVariableQuery>): Observable<DataQueryResponse> {
    // the target is an object when saved by the editor and may be a plain string in provisioned JSON
    const target = request.targets[0] as UvVariableQuery | string | undefined;
    return from(this.datasource.metricFindQuery(target ?? '')).pipe(map((data) => ({ data })));
  }
}
